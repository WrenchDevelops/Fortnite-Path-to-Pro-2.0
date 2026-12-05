import 'server-only';
import { coachingPackages, catalogEntry } from '../../payments/catalog';
import { siteAsset } from '../../site-assets';
import type { ProviderResult } from '../types';

const ignoredTerms = new Set(['how', 'do', 'my', 'the', 'an', 'to', 'for', 'with', 'can', 'me', 'under']);
const money = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount / 100);

/** Package search shares Stripe's purchasable offer catalog. */
export async function searchCoaching(text: string, limit = 20): Promise<ProviderResult> {
  const terms = (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(term => term.length > 1 && !ignoredTerms.has(term) && !/^\d+$/.test(term));
  const maxPrice = /under\s*\$?\s*(\d+)/i.exec(text)?.[1];
  const candidates = coachingPackages.flatMap((offer) => {
    const entry = catalogEntry(offer.key);
    if (!entry) return [];
    const content = `${offer.title} ${offer.duration} ${offer.description} improve improving gameplay skill fighting strategy practice ${offer.benefits.join(' ')} ${offer.terms.join(' ')} ${money(entry.amount)}`.toLowerCase();
    const matches = !text.trim() || (terms.length > 0 && terms.some((term) => content.includes(term)));
    if (!matches || (maxPrice && entry.amount >= Number(maxPrice) * 100)) return [];
    return [{ id: offer.key, category: 'coaching' as const, title: offer.title, href: `/coaching#${encodeURIComponent(offer.key)}`, image: siteAsset('/creators/deckzee.png'), images: [], detail: `${money(entry.amount)} · ${offer.duration} · ${offer.description}`, actions: [] }];
  });
  return { available: true, unavailable: null, error: null, hits: candidates.slice(0, limit), total: candidates.length, nextCursor: null, noun: { singular: 'coaching package', plural: 'coaching packages' } };
}
