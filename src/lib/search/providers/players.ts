import 'server-only';

import { FieldPath, getFirestore, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { userFromRequest } from '../../account/server';
import { getFirebaseAdminApp } from '../../firebase-admin';
import { usernameError, type LocalProfile } from '../../profile/local-profile';
import { canonicalRegion, regions, roles, skills } from '../../profile/options';
import { trioFinderReady } from '../../profile/trio-readiness';
import { publicAvatarFromData } from '../../sharing/public-profile';
import { interpretPlayerQuery, playerMatches, type InterpretedPlayerQuery } from '../interpret';
import { playerSearchFields, type PlayerSearchFields } from '../player-index';
import { regionLabel } from '../player-terms';
import type { ProviderResult, SearchHit } from '../types';

const pageCap = 40;
const scanCap = 80;
const fields = ['username', 'displayName', 'avatar', 'region', 'mainRole', 'secondaryRoles', 'strongSuit', 'powerRanking', 'competitiveEarnings', 'trackerUrl', 'lookingForTrio', 'onboardingComplete', 'websiteOnboardingComplete', 'profileVisibility', 'discoverable', 'searchHidden', 'searchPublic', 'searchName', 'searchTokens', 'ownerId', 'blockedUsernames', 'blockedOwnerIds', 'blockedAccounts'] as const;

type Viewer = { ownerId: string; username: string; blockedNames: Set<string>; blockedOwners: Set<string> };
type SourceName = 'users' | 'accounts';
type SideCursor = { kind: 'index' | 'scan'; id: string; name: string };
type Cursor = { users: SideCursor | null; accounts: SideCursor | null; usersDone: boolean; accountsDone: boolean };
type Row = { id: string; data: Record<string, unknown>; fields: PlayerSearchFields; hit: SearchHit };
type SourcePage = { rows: Row[]; more: boolean; resume: SideCursor | null; mode: 'index' | 'scan' };

const sources: SourceName[] = ['users', 'accounts'];
const indexBlockedUntil: Record<SourceName, number> = { users: 0, accounts: 0 };

function text(value: unknown, max = 80) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
}

function choice(value: unknown, allowed: readonly string[]) {
  return typeof value === 'string' && allowed.includes(value) ? value : '';
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function profileFrom(data: Record<string, unknown>): LocalProfile {
  return {
    username: text(data.username, 20),
    displayName: text(data.displayName, 40),
    region: choice(canonicalRegion(data.region), regions),
    mainRole: choice(data.mainRole, roles),
    secondaryRoles: strings(data.secondaryRoles).filter((role) => roles.includes(role as (typeof roles)[number]) || role === 'None'),
    strongSuit: choice(data.strongSuit, skills),
    powerRanking: text(data.powerRanking, 80),
    competitiveEarnings: text(data.competitiveEarnings, 80),
    trackerUrl: text(data.trackerUrl, 200),
    ...(typeof data.lookingForTrio === 'boolean' ? { lookingForTrio: data.lookingForTrio } : {}),
  };
}

function hiddenProfile(data: Record<string, unknown>) {
  return data.onboardingComplete !== true || data.websiteOnboardingComplete !== true || data.profileVisibility === 'private' || data.discoverable !== true || data.searchHidden === true || !trioFinderReady({
    powerRanking: typeof data.powerRanking === 'string' ? data.powerRanking : '',
    trackerUrl: typeof data.trackerUrl === 'string' ? data.trackerUrl : '',
  });
}

function encodeCursor(cursor: Cursor) {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

function sideCursor(value: unknown): SideCursor | null {
  if (!value || typeof value !== 'object') return null;
  const parsed = value as Partial<SideCursor>;
  if ((parsed.kind !== 'index' && parsed.kind !== 'scan') || typeof parsed.id !== 'string' || parsed.id.length > 200) return null;
  return { kind: parsed.kind, id: parsed.id, name: typeof parsed.name === 'string' ? parsed.name.slice(0, 80) : '' };
}

function decodeCursor(value: string): Cursor | null {
  if (!value || value.length > 500) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Partial<Cursor>;
    if (typeof parsed !== 'object' || !parsed) return null;
    return {
      users: sideCursor(parsed.users),
      accounts: sideCursor(parsed.accounts),
      usersDone: parsed.usersDone === true,
      accountsDone: parsed.accountsDone === true,
    };
  } catch {
    return null;
  }
}

function isIndexError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? Number(error.code) : 0;
  const message = error instanceof Error ? error.message : '';
  return code === 9 || /FAILED_PRECONDITION|requires an index/i.test(message);
}

function detailFor(profile: LocalProfile) {
  return [
    regionLabel(profile.region || ''),
    profile.mainRole,
    profile.strongSuit,
    profile.powerRanking ? `PR ${profile.powerRanking}` : '',
    profile.competitiveEarnings,
    profile.lookingForTrio ? 'LFT' : '',
  ].filter(Boolean).join(' · ');
}

function rowFrom(doc: QueryDocumentSnapshot, viewer: Viewer): Row | null {
  const data = doc.data() as Record<string, unknown>;
  if (hiddenProfile(data)) return null;
  const profile = profileFrom(data);
  if (!profile.username || usernameError(profile.username)) return null;
  const username = profile.username.toLowerCase();
  const ownerId = text(data.ownerId, 80);
  if (viewer.blockedNames.has(username) || (ownerId && viewer.blockedOwners.has(ownerId))) return null;
  if (viewer.ownerId && strings(data.blockedOwnerIds).includes(viewer.ownerId)) return null;
  if (viewer.username && strings(data.blockedUsernames).some((name) => name.toLowerCase() === viewer.username)) return null;
  if (viewer.username && strings(data.blockedAccounts).some((name) => name.toLowerCase() === viewer.username)) return null;
  const fields = playerSearchFields(profile, {
    onboardingComplete: true,
    profileVisibility: text(data.profileVisibility, 40),
    discoverable: data.discoverable === true,
    searchHidden: data.searchHidden === true,
  });
  if (!fields.searchPublic) return null;
  const avatar = publicAvatarFromData(data, doc.id);
  return {
    id: doc.id,
    data,
    fields,
    hit: {
      id: `player:${username}`,
      category: 'players',
      title: profile.displayName || profile.username,
      href: `/profile/${encodeURIComponent(profile.username)}`,
      image: avatar ? `/profile/${encodeURIComponent(profile.username)}/avatar` : null,
      images: [],
      detail: detailFor(profile),
      actions: [],
    },
  };
}

function viewerFromData(data: Record<string, unknown> | undefined): Viewer {
  return {
    ownerId: text(data?.ownerId, 80),
    username: text(data?.username, 20).toLowerCase(),
    blockedNames: new Set([...strings(data?.blockedUsernames), ...strings(data?.blockedAccounts)].map((name) => name.toLowerCase())),
    blockedOwners: new Set(strings(data?.blockedOwnerIds)),
  };
}

async function viewerFrom(request: Request): Promise<Viewer> {
  const empty = { ownerId: '', username: '', blockedNames: new Set<string>(), blockedOwners: new Set<string>() };
  try {
    const user = await userFromRequest(request);
    if (!user) return empty;
    const current = await database().collection('users').doc(user.uid).get();
    const currentData = current.data() as Record<string, unknown> | undefined;
    if (currentData?.username || currentData?.ownerId || currentData?.onboardingComplete === true) return viewerFromData(currentData);
    const legacy = await database().collection('accounts').doc(user.uid).get();
    const legacyData = legacy.data() as Record<string, unknown> | undefined;
    return viewerFromData(legacyData ? { ...legacyData, ...currentData } : currentData);
  } catch (error) {
    console.error('Player search could not read block lists', error instanceof Error ? error.message : 'Unknown error');
    return empty;
  }
}

function database() {
  return getFirestore(getFirebaseAdminApp());
}

async function countIndexed(source: SourceName, anchor: string) {
  try {
    let query = database().collection(source).where('searchPublic', '==', true);
    if (anchor) query = query.where('searchTokens', 'array-contains', anchor);
    const snap = await query.count().get();
    return snap.data().count;
  } catch {
    return null;
  }
}

function currentProfile(data: Record<string, unknown> | undefined) {
  return Boolean(data && (data.username || data.ownerId || data.onboardingComplete === true || data.profileVisibility === 'private' || data.discoverable === false || data.searchHidden === true));
}

async function supersededAccount(id: string, cache: Map<string, boolean>) {
  const known = cache.get(id);
  if (known != null) return known;
  try {
    const snap = await database().collection('users').doc(id).get();
    const current = currentProfile(snap.data() as Record<string, unknown> | undefined);
    cache.set(id, current);
    return current;
  } catch {
    cache.set(id, false);
    return false;
  }
}

async function indexedSource(source: SourceName, query: InterpretedPlayerQuery, limit: number, cursor: SideCursor | null, viewer: Viewer, cache: Map<string, boolean>): Promise<SourcePage> {
  const anchor = [...query.tokens].sort((left, right) => right.length - left.length)[0] || '';
  const fetchSize = Math.min(pageCap, Math.max(limit * 4, limit));
  let request = database().collection(source).where('searchPublic', '==', true);
  if (anchor) request = request.where('searchTokens', 'array-contains', anchor);
  request = request.orderBy('searchName').orderBy(FieldPath.documentId());
  if (cursor?.kind === 'index') request = request.startAfter(cursor.name, cursor.id);
  const snap = await request.select(...fields).limit(fetchSize).get();
  const matches: Row[] = [];
  let examined: QueryDocumentSnapshot | null = null;
  for (const doc of snap.docs) {
    examined = doc;
    if (source === 'accounts' && await supersededAccount(doc.id, cache)) continue;
    const row = rowFrom(doc, viewer);
    if (row && playerMatches(row.fields.searchTokens, query)) matches.push(row);
    if (matches.length === limit) break;
  }
  const stoppedEarly = Boolean(examined && examined.id !== snap.docs.at(-1)?.id);
  const more = stoppedEarly || snap.size === fetchSize;
  return { rows: matches, more, mode: 'index', resume: more && examined ? { kind: 'index', id: examined.id, name: text(examined.get('searchName'), 80) } : null };
}

async function scanSource(source: SourceName, query: InterpretedPlayerQuery, limit: number, cursor: SideCursor | null, viewer: Viewer, cache: Map<string, boolean>): Promise<SourcePage> {
  const matches: Row[] = [];
  let reads = 0;
  let lastId = cursor?.kind === 'scan' ? cursor.id : '';
  let more = false;
  while (matches.length < limit && reads < scanCap) {
    let request = database().collection(source).where('onboardingComplete', '==', true).orderBy(FieldPath.documentId());
    if (lastId) request = request.startAfter(lastId);
    const batch = Math.min(40, scanCap - reads);
    const snap = await request.select(...fields).limit(batch).get();
    reads += snap.size;
    if (!snap.size) { more = false; break; }
    let filled = false;
    for (const doc of snap.docs) {
      lastId = doc.id;
      const data = doc.data() as Record<string, unknown>;
      if (source === 'accounts' && await supersededAccount(doc.id, cache)) continue;
      const row = rowFrom(doc, viewer);
      if (row && playerMatches(row.fields.searchTokens, query)) matches.push(row);
      if (matches.length === limit) { filled = true; break; }
    }
    more = filled || snap.size === batch;
    if (filled || snap.size < batch) break;
  }
  return { rows: matches, more, mode: 'scan', resume: more && lastId ? { kind: 'scan', id: lastId, name: '' } : null };
}

function combine(limit: number, pages: Record<SourceName, SourcePage>, incoming: Cursor | null) {
  const ranked = sources.flatMap((source) => pages[source].rows.map((row) => ({ row, source })));
  ranked.sort((left, right) => left.row.fields.searchName.localeCompare(right.row.fields.searchName) || left.row.id.localeCompare(right.row.id));
  const chosen = ranked.slice(0, limit);
  const rest = ranked.slice(limit);
  const next: Cursor = { users: null, accounts: null, usersDone: false, accountsDone: false };
  let more = false;
  for (const source of sources) {
    const included = chosen.filter((item) => item.source === source).map((item) => item.row);
    const leftover = rest.some((item) => item.source === source);
    const page = pages[source];
    const doneKey = source === 'users' ? 'usersDone' : 'accountsDone';
    if (!leftover && !page.more) {
      next[doneKey] = true;
      continue;
    }
    more = true;
    const anchor = included.at(-1);
    next[source] = anchor
      ? { kind: page.mode, id: anchor.id, name: anchor.fields.searchName }
      : page.rows.length === 0 && page.resume
        ? page.resume
        : incoming?.[source] ?? null;
  }
  const seen = new Set<string>();
  const hits = chosen.flatMap((item) => {
    if (seen.has(item.row.hit.id)) return [];
    seen.add(item.row.hit.id);
    return [item.row.hit];
  });
  return { hits, nextCursor: more ? encodeCursor(next) : null };
}

async function sourcePage(source: SourceName, query: InterpretedPlayerQuery, limit: number, cursor: Cursor | null, viewer: Viewer, cache: Map<string, boolean>): Promise<SourcePage> {
  const done = source === 'users' ? cursor?.usersDone : cursor?.accountsDone;
  if (done) return { rows: [], more: false, resume: null, mode: 'index' };
  const side = cursor?.[source] ?? null;
  const scan = side?.kind === 'scan' || Date.now() < indexBlockedUntil[source];
  if (scan) return scanSource(source, query, limit, side, viewer, cache);
  try {
    const page = await indexedSource(source, query, limit, side, viewer, cache);
    if (!cursor && !page.rows.length && !page.more && !await countIndexed(source, '')) {
      return scanSource(source, query, limit, null, viewer, cache);
    }
    return page;
  } catch (error) {
    if (!isIndexError(error)) throw error;
    indexBlockedUntil[source] = Date.now() + 5 * 60 * 1000;
    return scanSource(source, query, limit, side?.kind === 'scan' ? side : null, viewer, cache);
  }
}

async function queryPlayers(request: Request, text: string, limit: number, cursorValue: string): Promise<ProviderResult> {
  const viewer = await viewerFrom(request);
  const interpreted = interpretPlayerQuery(text);
  const cursor = decodeCursor(cursorValue);
  const cache = new Map<string, boolean>();
  const pages = { users: { rows: [], more: false, resume: null, mode: 'index' }, accounts: { rows: [], more: false, resume: null, mode: 'index' } } as Record<SourceName, SourcePage>;
  const failures: unknown[] = [];
  for (const source of sources) {
    try {
      pages[source] = await sourcePage(source, interpreted, limit, cursor, viewer, cache);
    } catch (error) {
      failures.push(error);
      console.error(`Player search failed for ${source}`, error instanceof Error ? error.message : 'Unknown error');
    }
  }
  if (failures.length === sources.length) throw failures[0];
  const page = combine(limit, pages, cursor);
  const total = !cursor && interpreted.tokens.length <= 1 && !page.nextCursor ? page.hits.length : null;
  return { available: true, unavailable: null, error: null, hits: page.hits, total, nextCursor: page.nextCursor };
}

export async function searchPlayers(request: Request, text: string, limit: number, cursor: string): Promise<ProviderResult> {
  try {
    return await queryPlayers(request, text, limit, cursor);
  } catch (error) {
    console.error('Player search failed', error instanceof Error ? error.message : 'Unknown error');
    return { available: true, unavailable: null, error: 'Player search is unavailable right now.', hits: [], total: null, nextCursor: null };
  }
}
