import type { CategorySlug } from './categories';

/** Per-masterclass checkout accents (starting values; independent of nav category tokens). */
export const masterclassAccents: Record<Exclude<CategorySlug, 'coaching'>, string> = {
  beginner: '#46C97B',
  intermediate: '#F59E42',
  advanced: '#DF5757',
  fighting: '#A478ED',
};

/** Premium membership accent — Path to Pro yellow. */
export const premiumGold = '#FCD23E';

export function masterclassAccent(slug: CategorySlug) {
  if (slug === 'coaching') return 'var(--category-coaching)';
  return masterclassAccents[slug];
}

export function subscriptionYearlySavings(monthly: number, yearly: number) {
  const yearOfMonths = monthly * 12;
  const amount = Math.max(0, yearOfMonths - yearly);
  const percent = yearOfMonths > 0 ? Math.round((amount / yearOfMonths) * 100) : 0;
  return { amount, percent };
}