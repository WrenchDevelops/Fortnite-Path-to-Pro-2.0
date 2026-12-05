import { canonicalRegion } from './options';
import { canonicalCountry } from './country';

export const PROFILE_KEY = 'path-to-pro-profile';
export const OWNER_KEY = 'path-to-pro-owner';
export type LocalProfile = {
  username: string;
  displayName?: string;
  about?: string;
  avatar?: string;
  banner?: string;
  bannerPosition?: string;
  country?: string;
  region?: string;
  mainRole?: string;
  secondaryRoles?: string[];
  strongSuit?: string;
  platform?: string;
  input?: string;
  playstyle?: string;
  ping?: string;
  preferredLanguage?: string;
  otherLanguages?: string[];
  otherLanguage?: string;
  playtime?: string;
  age?: string;
  powerRanking?: string;
  /** ISO timestamp from the server when power ranking was last changed. Not client-writable. */
  powerRankingUpdatedAt?: string;
  competitiveEarnings?: string;
  trackerUrl?: string;
  links?: string[];
  lookingForTrio?: boolean;
  discoverable?: boolean;
  /** Permanent Trio Finder restriction from admin moderation. Purchases stay intact. */
  trioFinderRestricted?: boolean;
  onboardingComplete?: boolean;
  /** Path to Pro Premium membership — optional until entitlement sync lands. */
  premium?: boolean;
};
const reserved = new Set(['admin', 'administrator', 'support', 'settings', 'account', 'discover', 'search', 'login', 'onboarding', 'api', 'moderator', 'official', 'pathtopro', 'fortnitepathtopro']);
export function usernameError(value: string): string {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(value)) return 'Use 3–20 letters, numbers, or underscores.';
  if (reserved.has(value.toLowerCase())) return 'This username is reserved. Choose another.';
  return '';
}
export function readProfile(): LocalProfile | null {
  try {
    const value = localStorage.getItem(PROFILE_KEY);
    if (!value) return null;
    const data = JSON.parse(value);
    if (!data || typeof data !== 'object') return null;
    if ('region' in data) data.region = canonicalRegion(data.region);
    if ('country' in data) data.country = canonicalCountry(data.country);
    return data;
  } catch { return null; }
}

export function writeOwnerId(id: string) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) localStorage.setItem(OWNER_KEY, id);
}

/** Stable id for the profile that owns a username. A signed-in account replaces it with the id stored in Firebase. */
export function readOwnerId(): string {
  const existing = localStorage.getItem(OWNER_KEY);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(OWNER_KEY, id);
  return id;
}


