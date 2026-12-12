/** Public origin for site media hosted in Cloudflare R2 (`fp2p-content`). */
export const siteAssetOrigin =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  'https://pub-12e63c93dbd64b34bd295ff3bf7b338d.r2.dev';

/** Resolve a site asset path against the R2 public CDN. Absolute https URLs pass through. */
export function siteAsset(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const version = normalized === '/discover/seasonal-coaching-background.png' ? '?v=20261212' : '';
  return `${siteAssetOrigin}${normalized}${version}`;
}
