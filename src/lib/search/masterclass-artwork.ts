import type { MasterclassSlug } from '../masterclasses';

/** Full-size covers for discover tiles and listings. */
export const masterclassArtwork: Partial<Record<MasterclassSlug, string>> = {
  beginner: '/masterclasses/beginner.png',
  intermediate: '/masterclasses/intermediate.png',
  advanced: '/masterclasses/advanced.png',
  fighting: '/discover/fighting.png',
};

/** Lightweight 16:9 WebP thumbs for search overlays. */
export const masterclassSearchArtwork: Partial<Record<MasterclassSlug, string>> = {
  beginner: '/masterclasses/search/beginner.webp',
  intermediate: '/masterclasses/search/intermediate.webp',
  advanced: '/masterclasses/search/advanced.webp',
  fighting: '/masterclasses/search/fighting.webp',
};

export const masterclassSearchArtworkUrls = Object.values(masterclassSearchArtwork).filter(Boolean) as string[];

export function masterclassArtworkForSearch(slug: MasterclassSlug) {
  return masterclassSearchArtwork[slug] ?? masterclassArtwork[slug] ?? null;
}

export const masterclassArtworkUrls = Object.values(masterclassArtwork).filter(Boolean) as string[];

export function masterclassSlugFromHitId(id: string) {
  const slug = id.split(':')[1];
  return slug && slug in masterclassArtwork ? (slug as MasterclassSlug) : null;
}

export function masterclassAccent(slug: MasterclassSlug | null) {
  if (!slug) return null;
  const tones: Record<MasterclassSlug, string> = {
    beginner: 'var(--category-beginner)',
    intermediate: 'var(--category-intermediate)',
    advanced: 'var(--category-advanced)',
    fighting: 'var(--category-fighting)',
  };
  return tones[slug] ?? null;
}

export function preloadMasterclassArtwork() {
  if (typeof window === 'undefined') return;
  for (const src of masterclassSearchArtworkUrls) {
    if (document.querySelector(`link[rel="preload"][as="image"][href="${src}"]`)) continue;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.type = 'image/webp';
    link.href = src;
    document.head.appendChild(link);
    const image = new window.Image();
    image.decoding = 'async';
    image.src = src;
  }
}

export function preloadSearchHitImages(hits: { image: string | null; images: string[] }[]) {
  if (typeof window === 'undefined') return;
  const seen = new Set<string>();
  for (const hit of hits) {
    for (const src of [hit.image, ...hit.images]) {
      if (!src || seen.has(src)) continue;
      seen.add(src);
      const image = new window.Image();
      image.decoding = 'async';
      image.src = src;
    }
  }
}