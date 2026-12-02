/** Public CDN origin for site media hosted in Cloudflare R2 (`fp2p-content`). */
export const siteAssetOrigin = 'https://assets.fortnitepathtopro.com';

/** Resolve a site asset path against the R2 public CDN. Absolute https URLs pass through. */
export function siteAsset(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${siteAssetOrigin}${normalized}`;
}
