import { siteAsset } from '../site-assets';
import { profileLink } from './links';

/** Default profile banner, served from Cloudflare R2. */
export const defaultProfileBanner = siteAsset('/banners/profile-default-banner.jpg');

/** Resolve a stored banner for display, including local data URLs used before upload. */
export function profileBannerSrc(banner?: string) {
  if (!banner) return defaultProfileBanner;
  if (banner.startsWith('data:image/')) return banner;
  return profileLink(banner) || defaultProfileBanner;
}

const TRACKER_HOSTS = new Set(['fortnitetracker.com', 'www.fortnitetracker.com']);
export const fortniteTrackerLinkHint = 'Enter a Fortnite Tracker link from fortnitetracker.com that includes /profile/.';

function encodeTrackerSegment(value: string) {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

function isProfileSegment(value: string) {
  try {
    return decodeURIComponent(value).toLowerCase() === 'profile';
  } catch {
    return value.toLowerCase() === 'profile';
  }
}

/** Accept https Fortnite Tracker links whose path includes a `/profile/` segment with something after it. */
export function fortniteTrackerUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || !TRACKER_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (url.username || url.password) return null;
    const segments = url.pathname.split('/').filter(Boolean);
    const profileAt = segments.findIndex(isProfileSegment);
    if (profileAt < 0 || profileAt >= segments.length - 1) return null;
    const path = segments.map(encodeTrackerSegment).join('/');
    return `https://fortnitetracker.com/${path}`;
  } catch { /* Invalid tracker links are dropped. */ }
  return null;
}

export function fortniteTrackerError(value: string) {
  if (!value.trim()) return '';
  return fortniteTrackerUrl(value) ? '' : fortniteTrackerLinkHint;
}
