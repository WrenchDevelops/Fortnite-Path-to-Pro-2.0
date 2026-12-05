import type { CategorySlug } from './categories';
import type { Lesson } from './masterclasses';
import { siteAsset } from './site-assets';
import { catalogEntry } from './payments/catalog';

export type CourseModule = { id: string; title: string; lessons: Lesson[] };

export type CourseBilling = {
  model: 'subscription' | 'one-time' | 'season';
  monthly: number | null;
  yearly: number | null;
  once: number | null;
  season: number | null;
  advancedSeason: number | null;
  checkoutUrl: string | null;
};

export type CourseOffer = {
  eyebrow: string;
  title: string;
  body: string;
  action: string;
  href: string | null;
};

export type CourseReview = {
  id: string;
  name: string;
  rating: number;
  createdAt: string;
  excerpt: string;
  verified: boolean;
};

export type CoursePage = {
  slug: CategorySlug;
  title: string;
  difficulty: string;
  description: string;
  creator: string;
  trailerId: string;
  publishedAt: string | null;
  updatedAt: string | null;
  modules: CourseModule[];
  billing: CourseBilling;
  offer: CourseOffer | null;
  reviews: CourseReview[];
  videoCount: number;
  resourceCount: number;
  durationLabel: string | null;
};

/** Configured public YouTube trailers. Coaching uses the platform trailer. */
export const masterclassTrailers: Record<CategorySlug, string> = {
  beginner: 'FFMQVj9vyvc',
  intermediate: 'CmUw8WLNEOI',
  advanced: 'gb9d1NmjwJQ',
  fighting: 'ScOMC6-kq-c',
  coaching: 'FFMQVj9vyvc',
};

/**
 * Published Path to Pro list prices.
 * Beginner monthly ($15) and Fighting ($100) also match confirmed payment records.
 * Firestore stores Stripe price ids, not unit amounts.
 */
const listPrices = {
  beginner: { monthly: 15, yearly: 150 },
  intermediate: { monthly: 25, yearly: 250 },
  advanced: { monthly: 50, yearly: 500 },
  fighting: { once: 100 },
} as const;

/** Creator avatars for masterclass attribution (Cloudflare R2). */
export const creatorAvatars: Record<string, string> = {
  Deckzee: siteAsset('/creators/deckzee.png'),
  MariusCow: siteAsset('/creators/mariuscow.png'),
};

export function creatorAvatar(creator: string) {
  const primary = creator.split('&')[0]?.trim() ?? '';
  return creatorAvatars[primary] ?? null;
}

export function creatorMarks(creator: string) {
  return creator.split('&').flatMap(name => {
    const trimmed = name.trim();
    const src = creatorAvatars[trimmed];
    return src ? [{ name: trimmed, src }] : [];
  });
}

export function money(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export function courseDate(iso: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
}

export function relativeDate(iso: string, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const days = Math.round((now - then) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return months === 1 ? '1 month ago' : `${months} months ago`;
  const years = Math.round(months / 12);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

function durationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours <= 0) return `${minutes}m`;
  if (minutes <= 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function summarizeCourse(modules: CourseModule[]) {
  const lessons = modules.flatMap((module) => module.lessons);
  const videos = lessons.filter((lesson) => lesson.type === 'video');
  const known = videos.every((lesson) => typeof lesson.durationSeconds === 'number' && lesson.durationSeconds > 0);
  const total = videos.reduce((sum, lesson) => sum + (lesson.durationSeconds || 0), 0);
  return {
    videoCount: videos.length,
    resourceCount: lessons.filter((lesson) => lesson.type === 'text').length,
    durationLabel: known && total > 0 ? durationLabel(total) : null,
  };
}

export function billingFor(slug: CategorySlug, input: { hasMonthly: boolean; hasYearly: boolean; oneTime: boolean; checkoutUrl: string | null }): CourseBilling {
  if (slug === 'coaching') {
    const season = catalogEntry('coaching:season')?.amount ?? null;
    const advancedSeason = catalogEntry('coaching:advanced-season')?.amount ?? null;
    return {
      model: 'season',
      monthly: null,
      yearly: null,
      once: null,
      season: season == null ? null : season / 100,
      advancedSeason: advancedSeason == null ? null : advancedSeason / 100,
      checkoutUrl: null,
    };
  }
  if (slug === 'fighting' || input.oneTime) {
    return { model: 'one-time', monthly: null, yearly: null, once: listPrices.fighting.once, season: null, advancedSeason: null, checkoutUrl: input.checkoutUrl };
  }
  const prices = listPrices[slug];
  return {
    model: 'subscription',
    monthly: input.hasMonthly && 'monthly' in prices ? prices.monthly : null,
    yearly: input.hasYearly && 'yearly' in prices ? prices.yearly : null,
    once: null,
    season: null,
    advancedSeason: null,
    checkoutUrl: input.checkoutUrl,
  };
}

export function offerFor(_slug: CategorySlug, _billing: CourseBilling): CourseOffer | null {
  return null;
}

export const coachingSeasonCopy = {
  season: 'Basic season includes a weekly VOD review, weekly private calls, and a personalized game plan.',
  'advanced-season': 'Advanced season includes a full VOD breakdown of every tournament, daily private calls, and a personalized plan.',
} as const;

export function coachingPage(): CoursePage {
  const billing = billingFor('coaching', { hasMonthly: false, hasYearly: false, oneTime: false, checkoutUrl: null });
  return {
    slug: 'coaching',
    title: 'Coaching',
    difficulty: 'Coaching',
    description: 'Seasonal coaching with Deckzee. Basic season and Advanced season are separate from the masterclass subscriptions.',
    creator: 'Deckzee',
    trailerId: masterclassTrailers.coaching,
    publishedAt: null,
    updatedAt: null,
    modules: [],
    billing,
    offer: offerFor('coaching', billing),
    reviews: [],
    videoCount: 0,
    resourceCount: 0,
    durationLabel: null,
  };
}
