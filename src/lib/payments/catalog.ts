export type Selection = { slug: string; billing?: string };
export type CatalogEntry = { key: string; courseId: string; amount: number; interval: 'month' | 'year' | null; discountable: boolean };
export type CoachingPackage = { key: string; title: string; duration: string; description: string; benefits: string[]; terms: string[] };
export const coachingPackages: CoachingPackage[] = [
  { key: 'coaching:one-hour', title: '1:1 Coaching · 1 hour', duration: '1 hour', description: 'Focused personal coaching for the part of your game you want to improve.', benefits: ['Personal coaching with Deckzee', 'Targeted gameplay feedback'], terms: ['fighting', 'personal coaching', 'one on one'] },
  { key: 'coaching:three-hours', title: '1:1 Coaching · 3 hours', duration: '3 hours', description: 'Three hours of personal coaching to work through your gameplay and decisions.', benefits: ['Personal coaching with Deckzee', 'Gameplay feedback and VOD review'], terms: ['fighting', 'personal coaching', 'vod reviews'] },
  { key: 'coaching:five-hours', title: '1:1 Coaching · 5 hours', duration: '5 hours', description: 'Five hours of personal coaching for sustained practice and improvement.', benefits: ['Personal coaching with Deckzee', 'Gameplay feedback and VOD review'], terms: ['fighting', 'personal coaching', 'vod reviews', 'tournament preparation'] },
  { key: 'coaching:season', title: 'Basic Seasonal Coaching', duration: '2 months', description: 'Weekly guidance to improve your game throughout the season.', benefits: ['Weekly VOD review', 'Weekly private calls', 'Personalized game plan'], terms: ['fighting', 'vod reviews', 'tournament preparation', 'season'] },
  { key: 'coaching:advanced-season', title: 'Advanced Seasonal Coaching', duration: '2 months', description: 'Frequent direct coaching and tournament reviews throughout the season.', benefits: ['Full VOD breakdown of every tournament', 'Daily private calls', 'Personalized plan'], terms: ['fighting', 'vod reviews', 'tournament preparation', 'season'] },
];

// Values are the existing published USD prices; Stripe must agree before checkout.
const catalog: Record<string, CatalogEntry> = {
  'beginner:monthly': { key: 'beginner:monthly', courseId: 'bs64jytqsop75zzV5FKr', amount: 1500, interval: 'month', discountable: true },
  'beginner:yearly': { key: 'beginner:yearly', courseId: 'bs64jytqsop75zzV5FKr', amount: 15000, interval: 'year', discountable: true },
  'intermediate:monthly': { key: 'intermediate:monthly', courseId: 'YptLrG7dRXf5As19GEks', amount: 2500, interval: 'month', discountable: true },
  'intermediate:yearly': { key: 'intermediate:yearly', courseId: 'YptLrG7dRXf5As19GEks', amount: 25000, interval: 'year', discountable: true },
  'advanced:monthly': { key: 'advanced:monthly', courseId: 'P2HYKXsPngTDxPyidPzs', amount: 5000, interval: 'month', discountable: true },
  'advanced:yearly': { key: 'advanced:yearly', courseId: 'P2HYKXsPngTDxPyidPzs', amount: 50000, interval: 'year', discountable: true },
  'fighting:one-time': { key: 'fighting:one-time', courseId: 'tO4MriPtFjmoksUbpXdQ', amount: 10000, interval: null, discountable: true },
  'coaching:one-hour': { key: 'coaching:one-hour', courseId: 'coaching-one-hour', amount: 15000, interval: null, discountable: false },
  'coaching:three-hours': { key: 'coaching:three-hours', courseId: 'coaching-three-hours', amount: 40000, interval: null, discountable: false },
  'coaching:five-hours': { key: 'coaching:five-hours', courseId: 'coaching-five-hours', amount: 60000, interval: null, discountable: false },
  'coaching:season': { key: 'coaching:season', courseId: 'coaching-basic', amount: 50000, interval: null, discountable: false },
  'coaching:advanced-season': { key: 'coaching:advanced-season', courseId: 'coaching-advanced', amount: 250000, interval: null, discountable: false },
  'premium-membership:monthly': { key: 'premium-membership:monthly', courseId: 'premium-membership', amount: 1000, interval: 'month', discountable: false },
  'premium-membership:yearly': { key: 'premium-membership:yearly', courseId: 'premium-membership', amount: 9600, interval: 'year', discountable: false },
};

export function resolveSelections(input: unknown): CatalogEntry[] {
  if (!Array.isArray(input) || !input.length || input.length > 12) throw new Error('Select at least one available item.');
  const seen = new Set<string>();
  const entries = input.map((raw): CatalogEntry => {
    if (!raw || typeof raw !== 'object' || typeof raw.slug !== 'string' || (raw.billing !== undefined && typeof raw.billing !== 'string')) throw new Error('Invalid item selection.');
    if (seen.has(raw.slug)) throw new Error('Duplicate items are not supported.');
    seen.add(raw.slug);
    const billing = raw.slug === 'fighting' && !raw.billing ? 'one-time' : raw.billing;
    const entry = catalog[`${raw.slug}:${billing}`];
    if (!entry) throw new Error('An item or billing option is unavailable.');
    return entry;
  });
  const intervals = new Set(entries.map(entry => entry.interval).filter(Boolean));
  if (intervals.size > 1) throw new Error('Monthly and yearly subscriptions must be checked out separately.');
  if (intervals.size && entries.some(entry => !entry.interval)) throw new Error('One-time purchases and subscriptions must be checked out separately.');
  return entries;
}

export function catalogEntry(key: string) { return catalog[key] ?? null; }
