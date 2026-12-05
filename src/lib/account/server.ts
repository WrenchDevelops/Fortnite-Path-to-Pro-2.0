import { MAX_PROFILE_LINKS, profileLink } from '../profile/links';
import 'server-only';

import { DeleteObjectCommand, GetBucketCorsCommand, PutBucketCorsCommand, PutObjectCommand, type CORSRule } from '@aws-sdk/client-s3';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { usernameError, type LocalProfile } from '../profile/local-profile';
import { countryCodes, countryName } from '../profile/country';
import { birthYearError, canonicalRegion, formatPowerRanking, invalidBirthYear, inputs, languages, parsePowerRanking, pingLabels, platforms, playstyles, playtimeLabels, powerRankingChanged, powerRankingCooldownMessage, powerRankingNextAvailableAt, powerRankingUpdatedAtIso, regions, roles, sanitizeOtherLanguages, skills } from '../profile/options';
import { heldOwnerId } from '../profile/username-registry';
import { getR2Storage } from '../r2';
import { playerSearchFields } from '../search/player-index';
import { fortniteTrackerLinkHint, fortniteTrackerUrl, profileBannerPosition } from '../profile/banner';
import { competitiveOnboardingReady, competitiveOnboardingRequirementError } from '../profile/competitive-onboarding';
import { trioFinderReady, trioFinderRequirementError } from '../profile/trio-readiness';
import { publicAvatarUrl, publicBannerUrl } from '../sharing/public-profile';
import { isWebsiteOnboardingComplete } from './onboarding';
import { clearPowerRankingUpdateReminder } from './pr-reminder';

export { isWebsiteOnboardingComplete } from './onboarding';

const maxAvatarBytes = 5 * 1024 * 1024;
const avatarExtensions = ['png', 'jpg', 'webp'] as const;
const bannerExtensions = avatarExtensions;
const readOrigins = ['http://127.0.0.1:5173', 'http://localhost:5173', 'https://fortnitepathtopro.com', 'https://www.fortnitepathtopro.com'];
const ownerIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class AccountError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type StoredAccount = Partial<LocalProfile> & {
  email?: string | null;
  ownerId?: string;
  createdAt?: number;
  updatedAt?: number;
  onboardingComplete?: boolean;
  /** Set only after the player finishes onboarding on the new website. */
  websiteOnboardingComplete?: boolean;
  profileVisibility?: string;
  discoverable?: boolean;
  searchHidden?: boolean;
  searchPublic?: boolean;
  searchName?: string;
  searchTokens?: string[];
};
type AccountResponse = LocalProfile & {
  ownerId: string;
  onboardingComplete: boolean;
  /** Server-only Trio Finder ban (searchHidden). Purchases are unaffected. */
  trioFinderRestricted?: boolean;
};

export async function userFromRequest(request: Request) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  try {
    return await getAuth(getFirebaseAdminApp()).verifyIdToken(token, true);
  } catch (error) {
    if (error instanceof AccountError) throw error;
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code.startsWith('auth/')) return null;
    throw new AccountError('Account storage is not available right now.', 503);
  }
}

export async function readAccount(uid: string): Promise<AccountResponse | null> {
  const snapshot = await users().doc(uid).get();
  const current = await accountWithLegacy(uid, snapshot.data() as StoredAccount | undefined);
  const prepared = (await getFirestore(getFirebaseAdminApp()).collection('playerPrivateProfiles').doc(uid).get()).data() as StoredAccount | undefined;
  const value = current ? { ...prepared, ...current } : prepared;
  if (!value) return null;
  const enforced = await enforceWebsiteOnboardingRule(uid, value);
  const ownerId = typeof enforced.ownerId === 'string' ? enforced.ownerId : '';
  return {
    ...toProfile(enforced),
    ownerId,
    onboardingComplete: isWebsiteOnboardingComplete(enforced),
    trioFinderRestricted: enforced.searchHidden === true,
  };
}

export async function saveAccount(uid: string, email: string | null, input: unknown) {
  const updates = sanitize(input, uid);
  const requestedOwner = input && typeof input === 'object' && 'ownerId' in input && typeof input.ownerId === 'string' ? input.ownerId : '';
  const ref = users().doc(uid);
  const existing = await ref.get();
  const current = await accountWithLegacy(uid, existing.data() as StoredAccount | undefined) || {};
  const ownerId = typeof current.ownerId === 'string' && ownerIdPattern.test(current.ownerId)
    ? current.ownerId
    : ownerIdPattern.test(requestedOwner) ? requestedOwner : crypto.randomUUID();
  if (updates.username && await heldOwnerId(updates.username) !== ownerId) throw new AccountError('That username is taken.', 409);
  if (updates.avatar === '') await removeStoredAvatars(uid);
  if (updates.banner === '') await removeStoredBanners(uid);
  // A prepared Discord picture is a private onboarding hint until the owner completes setup.
  const completingOnboarding = updates.onboardingComplete === true && !isWebsiteOnboardingComplete(current);
  const prepared = completingOnboarding && !current.avatar && !('avatar' in updates)
    ? (await getFirestore(getFirebaseAdminApp()).collection('playerPrivateProfiles').doc(uid).get()).data()
    : undefined;
  const preparedAvatar = publicAvatarUrl(prepared?.avatar, uid);
  // Merge against the latest account inside a transaction so unrelated legacy
  // account and purchase metadata cannot be lost to a concurrent profile save.
  const next = await getFirestore(getFirebaseAdminApp()).runTransaction(async tx => {
    const latest = (await tx.get(ref)).data() as StoredAccount | undefined;
    const fresh = { ...current, ...latest };
    const latestOwner = typeof fresh.ownerId === 'string' && ownerIdPattern.test(fresh.ownerId) ? fresh.ownerId : ownerId;
    if (updates.username && latestOwner !== ownerId) throw new AccountError('Your account changed. Try again.', 409);
    if (isWebsiteOnboardingComplete(fresh) && updates.onboardingComplete === false) {
      throw new AccountError('Onboarding cannot be reopened once it is complete.', 400);
    }
    const value: StoredAccount = {
      ...fresh,
      ...updates,
      ...(preparedAvatar && !fresh.avatar && !isWebsiteOnboardingComplete(fresh) ? { avatar: preparedAvatar } : {}),
      ownerId: latestOwner,
      email: email ?? fresh.email ?? null,
      createdAt: fresh.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    if (updates.onboardingComplete === true) {
      const profileForCompletion = toProfile(value);
      if (!competitiveOnboardingReady(profileForCompletion)) {
        throw new AccountError(competitiveOnboardingRequirementError(profileForCompletion) || 'Complete required profile fields to finish onboarding.', 400);
      }
      value.onboardingComplete = true;
      value.websiteOnboardingComplete = true;
    } else if (isWebsiteOnboardingComplete(fresh)) {
      value.onboardingComplete = true;
      value.websiteOnboardingComplete = true;
    } else {
      // Existing signed-up players remain incomplete until they finish new-site onboarding.
      value.onboardingComplete = false;
      value.websiteOnboardingComplete = false;
    }
    // Admin Trio Finder bans are sticky; clients cannot clear searchHidden through profile saves.
    if (fresh.searchHidden === true) value.searchHidden = true;
    const profile = toProfile(value);
    const ready = trioFinderReady(profile);
    // Discovery is automatic for eligible profiles; clients cannot opt out.
    delete updates.discoverable;
    delete value.discoverable;
    if (value.searchHidden === true && updates.lookingForTrio === true) {
      throw new AccountError('Your Trio Finder access has been permanently restricted.', 403);
    }
    if (!ready && updates.lookingForTrio === true) {
      throw new AccountError(trioFinderRequirementError(profile), 400);
    }
    if (ready && value.searchHidden !== true) {
      value.discoverable = true;
    } else {
      value.discoverable = false;
      if (value.lookingForTrio === true) value.lookingForTrio = false;
    }
    Object.assign(value, playerSearchFields(toProfile(value), {
      onboardingComplete: isWebsiteOnboardingComplete(value),
      profileVisibility: value.profileVisibility,
      discoverable: value.discoverable,
      searchHidden: value.searchHidden === true,
    }));
    const rank = parsePowerRanking(value.powerRanking);
    Object.assign(value, { directorySortHigh: rank === null ? Number.MAX_SAFE_INTEGER : -rank, directorySortLow: rank === null ? Number.MAX_SAFE_INTEGER : rank });
    const write: Record<string, unknown> = { ...value };
    // Clients cannot set the cooldown clock; only accepted PR changes refresh it.
    delete write.powerRankingUpdatedAt;
    if (fresh.powerRankingUpdatedAt !== undefined) write.powerRankingUpdatedAt = fresh.powerRankingUpdatedAt;
    if ('powerRanking' in updates && powerRankingChanged(fresh.powerRanking, value.powerRanking)) {
      const nextAvailable = powerRankingNextAvailableAt(fresh.powerRankingUpdatedAt);
      if (nextAvailable !== null) throw new AccountError(powerRankingCooldownMessage(nextAvailable), 429);
      const nextRank = text(value.powerRanking);
      if (nextRank) {
        const stamped = new Date().toISOString();
        write.powerRankingUpdatedAt = FieldValue.serverTimestamp();
        value.powerRankingUpdatedAt = stamped;
      } else {
        write.powerRankingUpdatedAt = FieldValue.delete();
        delete value.powerRankingUpdatedAt;
      }
    }
    tx.set(ref, write);
    return value;
  });
  if ('powerRanking' in updates && powerRankingChanged(current.powerRanking, next.powerRanking)) {
    await clearPowerRankingUpdateReminder(uid);
  }
  return {
    ...toProfile(next),
    ownerId: next.ownerId || '',
    onboardingComplete: isWebsiteOnboardingComplete(next),
    trioFinderRestricted: next.searchHidden === true,
  };
}

export async function storeAvatar(uid: string, file: File) {
  if (file.size <= 0 || file.size > maxAvatarBytes) throw new AccountError('Choose a PNG, JPG, or WebP image under 5 MB.', 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) throw new AccountError('Choose a PNG, JPG, or WebP image under 5 MB.', 400);
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const { bucket, client, publicUrl } = getR2Storage();
  await ensurePublicRead(client, bucket).catch(() => undefined);
  const key = `profiles/${uid}/avatar.${extension}`;
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: bytes,
    ContentType: type,
    CacheControl: 'public, max-age=86400',
  }));
  await Promise.all(avatarExtensions.filter((item) => item !== extension).map((item) => client.send(new DeleteObjectCommand({
    Bucket: bucket,
    Key: `profiles/${uid}/avatar.${item}`,
  })).catch(() => undefined)));
  const url = `${publicUrl}/${key}?v=${Date.now()}`;
  const ref = users().doc(uid);
  const existing = await ref.get();
  const current = existing.exists ? existing.data() as StoredAccount : {};
  await ref.set({ ...current, avatar: url, email: current.email ?? null, createdAt: current.createdAt || Date.now(), updatedAt: Date.now() });
  return url;
}

export async function storeBanner(uid: string, file: File) {
  if (file.size <= 0 || file.size > maxAvatarBytes) throw new AccountError('Choose a PNG, JPG, or WebP image under 5 MB.', 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) throw new AccountError('Choose a PNG, JPG, or WebP image under 5 MB.', 400);
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const { bucket, client, publicUrl } = getR2Storage();
  await ensurePublicRead(client, bucket).catch(() => undefined);
  const key = `profiles/${uid}/banner.${extension}`;
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: bytes,
    ContentType: type,
    CacheControl: 'public, max-age=86400',
  }));
  await Promise.all(bannerExtensions.filter((item) => item !== extension).map((item) => client.send(new DeleteObjectCommand({
    Bucket: bucket,
    Key: `profiles/${uid}/banner.${item}`,
  })).catch(() => undefined)));
  const url = `${publicUrl}/${key}?v=${Date.now()}`;
  const ref = users().doc(uid);
  const existing = await ref.get();
  const current = existing.exists ? existing.data() as StoredAccount : {};
  await ref.set({ ...current, banner: url, email: current.email ?? null, createdAt: current.createdAt || Date.now(), updatedAt: Date.now() });
  return url;
}

/**
 * Keep account data in the collection covered by the deployed Firestore
 * rules. This function is only called after the request token has been
 * verified, but the Admin SDK is still used so the server can validate and
 * normalize the profile before persisting it.
 */
function users() {
  return getFirestore(getFirebaseAdminApp()).collection('users');
}

// Older accounts may coexist with an empty user record created during sign-in.
// Never replace a current profile with stale legacy data.
// Legacy completion does not satisfy new-website onboarding; profile fields are preserved.
async function accountWithLegacy(uid: string, current?: StoredAccount): Promise<StoredAccount | null> {
  if (current?.username || current?.ownerId || current?.onboardingComplete === true || current?.websiteOnboardingComplete === true) return current;
  const legacy = await getFirestore(getFirebaseAdminApp()).collection('accounts').doc(uid).get();
  const old = legacy.data() as StoredAccount | undefined;
  if (old?.username && old.ownerId) {
    return {
      ...old,
      ...current,
      ownerId: old.ownerId,
      username: old.username,
      onboardingComplete: false,
      websiteOnboardingComplete: false,
    };
  }
  return current || null;
}

/**
 * Persist the Firebase onboarding rule for existing signed-up players:
 * first login to the new website requires onboarding, without clearing
 * profile fields, purchases, or trio memberships.
 */
async function enforceWebsiteOnboardingRule(uid: string, value: StoredAccount): Promise<StoredAccount> {
  if (isWebsiteOnboardingComplete(value)) return value;
  if (value.onboardingComplete !== true && value.websiteOnboardingComplete !== true && value.searchPublic !== true) {
    return { ...value, onboardingComplete: false, websiteOnboardingComplete: false };
  }
  await users().doc(uid).set({
    onboardingComplete: false,
    websiteOnboardingComplete: false,
    searchPublic: false,
    updatedAt: Date.now(),
  }, { merge: true });
  return { ...value, onboardingComplete: false, websiteOnboardingComplete: false, searchPublic: false };
}

async function removeStoredAvatars(uid: string) {
  try {
    const { bucket, client } = getR2Storage();
    await Promise.all(avatarExtensions.map((extension) => client.send(new DeleteObjectCommand({
      Bucket: bucket,
      Key: `profiles/${uid}/avatar.${extension}`,
    })).catch(() => undefined)));
  } catch { /* Picture storage may be unavailable while the account is still updated. */ }
}

async function removeStoredBanners(uid: string) {
  try {
    const { bucket, client } = getR2Storage();
    await Promise.all(bannerExtensions.map((extension) => client.send(new DeleteObjectCommand({
      Bucket: bucket,
      Key: `profiles/${uid}/banner.${extension}`,
    })).catch(() => undefined)));
  } catch { /* Banner storage may be unavailable while the account is still updated. */ }
}

let corsReady = false;
async function ensurePublicRead(client: ReturnType<typeof getR2Storage>['client'], bucket: string) {
  if (corsReady) return;
  let rules: CORSRule[] = [];
  try {
    const current = await client.send(new GetBucketCorsCommand({ Bucket: bucket }));
    rules = current.CORSRules ?? [];
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name !== 'NoSuchCORSConfiguration' && name !== 'NotFound') return;
  }
  const allowed = new Set(rules.flatMap((rule) => rule.AllowedOrigins ?? []));
  if (readOrigins.every((origin) => allowed.has(origin))) {
    corsReady = true;
    return;
  }
  rules.push({ AllowedOrigins: readOrigins, AllowedMethods: ['GET', 'HEAD'], AllowedHeaders: ['*'], MaxAgeSeconds: 3600 });
  await client.send(new PutBucketCorsCommand({ Bucket: bucket, CORSConfiguration: { CORSRules: rules } }));
  corsReady = true;
}

function imageType(bytes: Uint8Array) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

function sanitize(input: unknown, uid: string): Partial<LocalProfile> & { onboardingComplete?: boolean } {
  if (!input || typeof input !== 'object') throw new AccountError('The account details could not be read.', 400);
  const body = input as Record<string, unknown>;
  const updates: Partial<LocalProfile> & { onboardingComplete?: boolean } = {};
  const text = (key: keyof LocalProfile, max: number) => {
    if (!(key in body)) return;
    const value = body[key];
    if (typeof value !== 'string') throw new AccountError('The account details could not be read.', 400);
    updates[key] = value.trim().slice(0, max) as never;
  };
  text('displayName', 40);
  text('about', 500);
  text('competitiveEarnings', 80);
  if ('powerRanking' in body) {
    if (typeof body.powerRanking !== 'string') throw new AccountError('The account details could not be read.', 400);
    const ranking = body.powerRanking.trim().slice(0, 80);
    if (!ranking) {
      updates.powerRanking = '';
    } else {
      const parsed = parsePowerRanking(ranking);
      if (parsed === null) throw new AccountError('Enter a valid power ranking.', 400);
      // Clamp and canonicalize so API writes match the PR field and cannot exceed PR_MAX.
      updates.powerRanking = formatPowerRanking(parsed);
    }
  }
  if ('username' in body) {
    if (typeof body.username !== 'string' || usernameError(body.username)) throw new AccountError(usernameError(String(body.username || '')) || 'Enter a username.', 400);
    updates.username = body.username;
  }
  if ('region' in body) updates.region = choice(typeof body.region === 'string' ? canonicalRegion(body.region) : body.region, regions);
  if ('country' in body) updates.country = choice(body.country, countryCodes());
  if ('mainRole' in body) updates.mainRole = choice(body.mainRole, roles);
  if ('strongSuit' in body) updates.strongSuit = choice(body.strongSuit, skills);
  if ('platform' in body) updates.platform = choice(body.platform, platforms);
  if ('input' in body) updates.input = choice(body.input, inputs);
  if ('playstyle' in body) updates.playstyle = choice(body.playstyle, playstyles);
  if ('ping' in body) updates.ping = choice(body.ping, pingLabels);
  if ('preferredLanguage' in body) updates.preferredLanguage = choice(body.preferredLanguage, languages);
  if ('playtime' in body) updates.playtime = choice(body.playtime, playtimeLabels);
  if ('secondaryRoles' in body) updates.secondaryRoles = selection(body.secondaryRoles, [...roles, 'None'], 'None').slice(0, roles.length);
  if ('otherLanguages' in body) updates.otherLanguages = sanitizeOtherLanguages(body.otherLanguages, typeof updates.preferredLanguage === 'string' ? updates.preferredLanguage : '');
  if ('age' in body) {
    const age = body.age;
    if (age !== '' && (typeof age !== 'string' || invalidBirthYear(age))) throw new AccountError(birthYearError, 400);
    updates.age = age === '' ? '' : String(Number(age));
  }
  if ('lookingForTrio' in body) {
    if (typeof body.lookingForTrio !== 'boolean') throw new AccountError('The account details could not be read.', 400);
    updates.lookingForTrio = body.lookingForTrio;
  }
  if ('trackerUrl' in body) {
    if (typeof body.trackerUrl !== 'string') throw new AccountError('The account details could not be read.', 400);
    if (body.trackerUrl && !fortniteTrackerUrl(body.trackerUrl)) throw new AccountError(fortniteTrackerLinkHint, 400);
    updates.trackerUrl = fortniteTrackerUrl(body.trackerUrl) || '';
  }
  if ('links' in body) {
    if (!Array.isArray(body.links) || body.links.length > MAX_PROFILE_LINKS) throw new AccountError('Add up to four valid website links.', 400);
    const links = body.links.map(profileLink);
    if (links.some(link => !link)) throw new AccountError('Add up to four valid website links.', 400);
    updates.links = links as string[];
  }
  if ('banner' in body) updates.banner = bannerUrl(body.banner, uid);
  if ('bannerPosition' in body) {
    if (typeof body.bannerPosition !== 'string') throw new AccountError('The account details could not be read.', 400);
    updates.bannerPosition = profileBannerPosition(body.bannerPosition);
  }
  if ('avatar' in body) updates.avatar = avatarUrl(body.avatar, uid);
  if ('onboardingComplete' in body) {
    if (typeof body.onboardingComplete !== 'boolean') throw new AccountError('The account details could not be read.', 400);
    updates.onboardingComplete = body.onboardingComplete;
  }
  return updates;
}

function choice(value: unknown, allowed: readonly string[]) {
  if (typeof value !== 'string' || (value !== '' && !allowed.includes(value))) throw new AccountError('The account details could not be read.', 400);
  return value;
}

function selection(value: unknown, allowed: readonly string[], exclusive: string) {
  if (!Array.isArray(value)) throw new AccountError('The account details could not be read.', 400);
  const permitted = new Set<string>(allowed);
  const selected = [...new Set(value.filter((item): item is string => typeof item === 'string' && permitted.has(item)))];
  return selected.includes(exclusive) ? [exclusive] : selected.filter((item) => item !== exclusive);
}

function kept(value: unknown, allowed: readonly string[]) {
  return typeof value === 'string' && (value === '' || allowed.includes(value)) ? value : '';
}

function avatarUrl(value: unknown, uid: string) {
  if (typeof value !== 'string') throw new AccountError('The account details could not be read.', 400);
  if (!value) return '';
  const base = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
  let url: URL;
  let expected: URL;
  try {
    url = new URL(value);
    expected = new URL(base);
  } catch {
    return '';
  }
  if (url.origin !== expected.origin || !url.pathname.startsWith(`/profiles/${uid}/avatar.`)) return '';
  return url.toString();
}

function bannerUrl(value: unknown, uid: string) {
  if (typeof value !== 'string') throw new AccountError('The account details could not be read.', 400);
  if (!value) return '';
  const uploaded = publicBannerUrl(value, uid);
  if (uploaded) return uploaded;
  const legacy = profileLink(value);
  if (legacy) return legacy;
  throw new AccountError('Upload a Fortnite Tracker PR banner image.', 400);
}

function toProfile(value: StoredAccount): LocalProfile {
  return {
    username: text(value.username),
    displayName: text(value.displayName),
    about: text(value.about),
    avatar: text(value.avatar),
    banner: publicBannerUrl(value.banner) || profileLink(value.banner) || '',
    bannerPosition: profileBannerPosition(value.bannerPosition),
    country: countryName(value.country) ? text(value.country) : '',
    region: (regions as readonly string[]).includes(canonicalRegion(value.region)) ? canonicalRegion(value.region) : '',
    mainRole: text(value.mainRole),
    secondaryRoles: Array.isArray(value.secondaryRoles) ? value.secondaryRoles.filter((role): role is string => typeof role === 'string') : [],
    strongSuit: text(value.strongSuit),
    platform: kept(value.platform, platforms),
    input: kept(value.input, inputs),
    playstyle: kept(value.playstyle, playstyles),
    ping: kept(value.ping, pingLabels),
    preferredLanguage: kept(value.preferredLanguage, languages),
    otherLanguages: sanitizeOtherLanguages(value.otherLanguages, kept(value.preferredLanguage, languages)),
    playtime: text(value.playtime),
    age: text(value.age),
    powerRanking: text(value.powerRanking),
    ...(powerRankingUpdatedAtIso(value.powerRankingUpdatedAt) ? { powerRankingUpdatedAt: powerRankingUpdatedAtIso(value.powerRankingUpdatedAt) } : {}),
    competitiveEarnings: text(value.competitiveEarnings),
    trackerUrl: fortniteTrackerUrl(value.trackerUrl) || '',
    links: Array.isArray(value.links) ? value.links.map(profileLink).filter((link): link is string => link !== null).slice(0, MAX_PROFILE_LINKS) : [],
    ...(typeof value.lookingForTrio === 'boolean' ? { lookingForTrio: value.lookingForTrio } : {}),
    discoverable: value.discoverable === true,
  };
}

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}
