import { money } from './masterclass-catalog';
import { subscriptionYearlySavings } from './masterclass-theme';

const monthly = 10;
const yearly = 96;
const savings = subscriptionYearlySavings(monthly, yearly);

export const PREMIUM_MASTERCLASS_DISCOUNT = 0.1;

export type PremiumBenefit = {
  id: string;
  title: string;
  description: string;
  icon: 'percent' | 'badge' | 'palette' | 'spotlight' | 'sparkles' | 'rocket' | 'chart';
};

const promo = {
  eyebrow: 'Member perk',
  headline: '10% off masterclasses',
  detail: 'Premium automatically applies 10% off masterclasses at checkout.',
} as const;

export const premiumMembership = {
  id: 'premium-membership',
  title: 'Path to Pro Premium',
  monthly,
  yearly,
  savings,
  masterclassDiscountPercent: Math.round(PREMIUM_MASTERCLASS_DISCOUNT * 100),
  benefits: [
    {
      id: 'discount',
      title: '10% off masterclasses',
      description: 'Automatically applied at checkout on every masterclass purchase.',
      icon: 'percent' as const,
    },
    {
      id: 'badge',
      title: 'Premium badge',
      description: 'Shown on your profile, in search results, and across conversations.',
      icon: 'badge' as const,
    },
    {
      id: 'customization',
      title: 'Profile customization',
      description: 'Custom banners, profile accents, avatar borders, and animated backgrounds.',
      icon: 'palette' as const,
    },
    {
      id: 'visibility',
      title: 'Increased visibility',
      description: 'Highlighted placement in trio discovery so the right teammates notice you.',
      icon: 'spotlight' as const,
    },
    {
      id: 'cosmetics',
      title: 'Exclusive cosmetics',
      description: 'Seasonal profile decorations and collectible badges for members.',
      icon: 'sparkles' as const,
    },
    {
      id: 'early-access',
      title: 'Early access',
      description: 'Try upcoming platform features before they roll out to everyone.',
      icon: 'rocket' as const,
    },
    {
      id: 'insights',
      title: 'Advanced profile insights',
      description: 'See profile views and discovery statistics that help you grow your presence.',
      icon: 'chart' as const,
    },
  ],
  assurance:
    'Masterclasses and essential trio-finding stay available without Premium. This membership enhances how you show up — it is never required to progress competitively.',
  formatMoney: money,
  promo,
  /** Alias used by existing checkout promo call sites. */
  christmas: promo,
} as const;

export function applyPremiumMasterclassDiscount(price: number) {
  if (!Number.isFinite(price) || price < 0) return 0;
  return Math.round(price * (1 - PREMIUM_MASTERCLASS_DISCOUNT) * 100) / 100;
}

export function premiumMarketingUrl() {
  const url = process.env.NEXT_PUBLIC_PREMIUM_MARKETING_URL;
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
