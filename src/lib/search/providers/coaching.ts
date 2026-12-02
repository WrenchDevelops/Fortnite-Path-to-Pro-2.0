import 'server-only';
import { coachingPage } from '../../masterclass-catalog';
import { siteAsset } from '../../site-assets';
import type { ProviderResult } from '../types';

/** Search the public coaching offer using its existing catalog metadata. */
export async function searchCoaching(text: string): Promise<ProviderResult> {
  const course = coachingPage();
  const terms = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  const content = `${course.title} ${course.creator} ${course.description} basic season advanced season`.toLowerCase();
  const matches = terms.length > 0 && terms.every(term => content.includes(term));
  const hits: ProviderResult['hits'] = matches ? [{ id: 'coaching:offer', category: 'coaching', title: course.title, href: '/coaching', image: siteAsset('/creators/deckzee.png'), images: [], detail: `${course.creator} · ${course.description}`, actions: [] }] : [];
  return { available: matches, unavailable: matches ? null : 'No matching coaching services.', error: null, hits, total: hits.length, nextCursor: null };
}
