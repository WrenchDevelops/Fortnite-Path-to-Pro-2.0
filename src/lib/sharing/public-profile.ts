import 'server-only';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { usernameError } from '../profile/local-profile';
import { countryName } from '../profile/country';
import { canonicalRegion, regions, roles, skills, platforms, inputs, playstyles, pingLabels, languages, playtimeLabels, powerRankingUpdatedAtIso, sanitizeOtherLanguages } from '../profile/options';
import { fortniteTrackerUrl } from '../profile/banner';
import { profileLink, MAX_PROFILE_LINKS } from '../profile/links';

export type PublicProfile = { username: string; displayName: string; avatar: string; country: string; region: string; mainRole: string; strongSuit: string; secondaryRoles: string[]; platform: string; input: string; playstyle: string; ping: string; preferredLanguage: string; otherLanguages: string[]; playtime: string; powerRanking: string; powerRankingUpdatedAt?: string; competitiveEarnings: string; about: string; banner: string; trackerUrl: string; links: string[]; lookingForTrio?: boolean };

/** Public profile photo URL, or an empty string when the stored value is not this account's avatar. */
export function publicAvatarUrl(value: unknown, accountId: string) {
  if (typeof value !== 'string' || !value || !accountId) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === 'cdn.discordapp.com' && !url.username && !url.password && !url.port && !url.search && !url.hash && /^\/avatars\/\d{5,22}\/(?:a_)?[a-f0-9]{32}\.png$/.test(url.pathname)) return url.href;
    const base = new URL(process.env.R2_PUBLIC_URL || '');
    const extension = url.pathname.split('.').pop();
    if (url.href.length <= 1024 && url.protocol === 'https:' && url.origin === base.origin && url.pathname === `/profiles/${accountId}/avatar.${extension}` && /\.(png|jpg|webp)$/.test(url.pathname)) return url.href;
  } catch { /* An absent or invalid avatar uses the default. */ }
  return '';
}

/** Resolve the same public avatar from either uploaded storage or a migrated Discord profile. */
export function publicAvatarFromData(data: Record<string, unknown>, accountId: string) {
  const uploaded = publicAvatarUrl(data.avatar, accountId);
  if (uploaded) return uploaded;
  const discordId = typeof data.discordId === 'string' ? data.discordId.trim() : '';
  const discordHash = typeof data.discordAvatar === 'string' ? data.discordAvatar.trim() : '';
  if (/^\d{5,22}$/.test(discordId) && /^(?:a_)?[a-f0-9]{32}$/.test(discordHash)) {
    return `https://cdn.discordapp.com/avatars/${discordId}/${discordHash}.png`;
  }
  return '';
}

/** Uploaded Fortnite Tracker PR banner URL, or empty when the value is not a stored banner object. */
export function publicBannerUrl(value: unknown, accountId?: string) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value);
    const base = new URL(process.env.R2_PUBLIC_URL || '');
    const match = /^\/profiles\/([^/]+)\/banner\.(png|jpg|webp)$/.exec(url.pathname);
    if (!match || url.href.length > 1024 || url.protocol !== 'https:' || url.origin !== base.origin) return '';
    if (accountId && match[1] !== accountId) return '';
    return url.href;
  } catch { /* An absent or invalid banner uses the default. */ }
  return '';
}

// Never return account documents to the caller. Only these fields are public.
export async function publicProfile(username: string): Promise<PublicProfile | null> {
  if (usernameError(username)) return null;
  const db = getFirestore(getFirebaseAdminApp());
  const claim = await db.collection('profile_usernames').doc(username.toLowerCase()).get();
  const owner = claim.get('ownerId');
  if (typeof owner !== 'string' || !owner) return null;
  const accounts = await db.collection('users').where('ownerId', '==', owner).limit(2).get();
  if (accounts.size > 1) return null;
  let doc = accounts.docs[0];
  if (!doc) {
    const legacy = await db.collection('accounts').where('ownerId', '==', owner).limit(2).get();
    if (legacy.size !== 1) return null;
    const candidate = legacy.docs[0];
    const current = await db.collection('users').doc(candidate.id).get();
    const value = current.data();
    // An empty sign-in record can coexist with the old profile; a current
    // profile or explicit privacy setting always takes precedence.
    if (value?.username || value?.ownerId || value?.onboardingComplete === true || value?.profileVisibility === 'private') return null;
    doc = candidate;
  }
  const data = doc.data();
  if (data.onboardingComplete !== true || data.websiteOnboardingComplete !== true || data.profileVisibility === 'private' || typeof data.username !== 'string' || data.username.toLowerCase() !== username.toLowerCase()) return null;
  const text = (value: unknown, length: number) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, length) : '';
  const choice = (value: unknown, allowed: readonly string[]) => typeof value === 'string' && allowed.includes(value) ? value : '';
  const choices = (value: unknown, allowed: readonly string[]) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && allowed.includes(item)).slice(0, 10) : [];
  const powerRanking = text(data.powerRanking, 80);
  const powerRankingUpdatedAt = powerRanking ? powerRankingUpdatedAtIso(data.powerRankingUpdatedAt) : '';
  return { username: data.username, displayName: text(data.displayName, 40) || data.username, avatar: publicAvatarFromData(data, doc.id), country: countryName(data.country) ? text(data.country, 2) : '', region: choice(canonicalRegion(data.region), regions), mainRole: choice(data.mainRole, roles), strongSuit: choice(data.strongSuit, skills), secondaryRoles: choices(data.secondaryRoles, roles), platform: choice(data.platform, platforms), input: choice(data.input, inputs), playstyle: choice(data.playstyle, playstyles), ping: choice(data.ping, pingLabels), preferredLanguage: choice(data.preferredLanguage, languages), otherLanguages: sanitizeOtherLanguages(data.otherLanguages, choice(data.preferredLanguage, languages)), playtime: choice(data.playtime, playtimeLabels), powerRanking, ...(powerRankingUpdatedAt ? { powerRankingUpdatedAt } : {}), competitiveEarnings: text(data.competitiveEarnings, 80), about: text(data.about, 500), banner: publicBannerUrl(data.banner, doc.id) || profileLink(data.banner) || '', trackerUrl: fortniteTrackerUrl(data.trackerUrl) || '', links: Array.isArray(data.links) ? data.links.map(profileLink).filter((link): link is string => !!link).slice(0, MAX_PROFILE_LINKS) : [], ...(typeof data.lookingForTrio === 'boolean' ? { lookingForTrio: data.lookingForTrio } : {}) };
}

export const publicOrigin = 'https://path-to-pro-six.vercel.app';
export const profileUrl = (username: string) => `${publicOrigin}/@${encodeURIComponent(username.toLowerCase())}`;
export const profileAssetUrl = (username: string) => `${publicOrigin}/profile/${encodeURIComponent(username.toLowerCase())}`;

export async function readPublicAvatar(url: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4000) });
    const type = response.headers.get('content-type')?.split(';')[0] || '';
    if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(type) || Number(response.headers.get('content-length') || 0) > 5 * 1024 * 1024 || !response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 5 * 1024 * 1024) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return { bytes: Buffer.concat(chunks), type };
  } catch { return null; }
}
