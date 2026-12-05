import type { CategorySlug } from '../categories';
import { creatorAvatar, type CoursePage, type CourseReview } from '../masterclass-catalog';
import { premiumMarketingUrl, premiumMembership } from '../premium-membership';
import { masterclassArtwork, masterclassSearchArtwork } from '../search/masterclass-artwork';
import { siteAsset } from '../site-assets';

export type CartKind = 'masterclass' | 'premium';

export type CartRating = { score: number; count: number };

export type CartBilling = 'monthly' | 'yearly' | 'season' | 'advanced-season' | 'one-hour' | 'three-hours' | 'five-hours';

export type CartLine = {
  id: string;
  kind: CartKind;
  title: string;
  seller: string;
  sellerAvatar: string | null;
  image: string | null;
  price: number;
  checkoutUrl: string | null;
  billing?: CartBilling;
  rating: CartRating | null;
};

export type CartGroup = {
  seller: string;
  sellerAvatar: string | null;
  rating: CartRating | null;
  lines: CartLine[];
};

export const CART_KEY = 'path-to-pro-cart';
export const CART_EVENT = 'path-to-pro-cart-change';

export function cartKindLabel(kind: CartKind) {
  return kind === 'premium' ? 'Premium' : 'Masterclass';
}

export function cartMoney(amount: number) {
  return `${amount.toFixed(2)} USD`;
}

export function cartTotal(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + line.price, 0);
}

export function groupCart(lines: CartLine[]): CartGroup[] {
  const groups: CartGroup[] = [];
  for (const line of lines) {
    const existing = groups.find((group) => group.seller === line.seller);
    if (!existing) {
      groups.push({ seller: line.seller, sellerAvatar: line.sellerAvatar, rating: line.rating, lines: [line] });
      continue;
    }
    existing.lines.push(line);
    if (!existing.sellerAvatar && line.sellerAvatar) existing.sellerAvatar = line.sellerAvatar;
    if (line.rating && (!existing.rating || line.rating.count > existing.rating.count)) existing.rating = line.rating;
  }
  return groups;
}

export function sharedCheckoutUrl(lines: CartLine[]) {
  const url = lines[0]?.checkoutUrl;
  if (!url || lines.some((line) => line.checkoutUrl !== url)) return null;
  return url;
}

function ratingFor(reviews: CourseReview[]): CartRating | null {
  if (!reviews.length) return null;
  const score = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  return { score, count: reviews.length };
}

function coverFor(slug: CategorySlug) {
  if (slug === 'coaching') return siteAsset('/creators/deckzee.png');
  return masterclassSearchArtwork[slug] ?? masterclassArtwork[slug] ?? null;
}

export function lineFromCourse(
  course: Pick<CoursePage, 'slug' | 'title' | 'creator' | 'billing' | 'reviews'>,
  plan?: CartBilling,
): CartLine | null {
  const seasonPlan = plan === 'advanced-season' ? 'advanced-season' : 'season';
  const price = course.billing.model === 'one-time'
    ? course.billing.once
    : course.billing.model === 'season'
      ? (seasonPlan === 'advanced-season' ? course.billing.advancedSeason : course.billing.season)
      : plan === 'yearly'
        ? course.billing.yearly
        : plan === 'monthly'
          ? course.billing.monthly
          : course.billing.monthly ?? course.billing.yearly;
  if (price == null || !Number.isFinite(price) || price < 0) return null;
  const premium = course.slug === 'coaching';
  const billingPlan: CartBilling | undefined = course.billing.model === 'subscription'
    ? (plan === 'yearly' || (plan !== 'monthly' && course.billing.monthly == null) ? 'yearly' : 'monthly')
    : course.billing.model === 'season'
      ? seasonPlan
      : undefined;
  return {
    id: course.slug,
    kind: premium ? 'premium' : 'masterclass',
    title: premium ? (plan === 'one-hour' ? '1:1 Coaching · 1 hour' : plan === 'three-hours' ? '1:1 Coaching · 3 hours' : plan === 'five-hours' ? '1:1 Coaching · 5 hours' : billingPlan === 'advanced-season' ? 'Advanced season' : 'Basic season') : course.title,
    seller: course.creator,
    sellerAvatar: creatorAvatar(course.creator),
    image: coverFor(course.slug),
    price,
    checkoutUrl: course.billing.checkoutUrl,
    billing: billingPlan,
    rating: ratingFor(course.reviews),
  };
}

export function lineFromPremiumMembership(plan: 'monthly' | 'yearly'): CartLine | null {
  const price = plan === 'yearly' ? premiumMembership.yearly : premiumMembership.monthly;
  return {
    id: premiumMembership.id,
    kind: 'premium',
    title: premiumMembership.title,
    seller: 'Path to Pro',
    sellerAvatar: null,
    image: siteAsset('/discover/masterclasses.png'),
    price,
    checkoutUrl: premiumMarketingUrl(),
    billing: plan,
    rating: null,
  };
}

function safeText(value: unknown, max: number) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > max) return null;
  return text;
}

function safeImage(value: unknown) {
  if (typeof value !== 'string' || value.length > 300) return null;
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeCheckout(value: unknown) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeRating(value: unknown): CartRating | null {
  if (!value || typeof value !== 'object') return null;
  const rating = value as CartRating;
  if (typeof rating.score !== 'number' || typeof rating.count !== 'number') return null;
  if (!Number.isFinite(rating.score) || rating.score < 0 || rating.score > 5) return null;
  if (!Number.isInteger(rating.count) || rating.count < 1 || rating.count > 100000) return null;
  return { score: rating.score, count: rating.count };
}

function isLine(value: unknown): CartLine | null {
  if (!value || typeof value !== 'object') return null;
  const line = value as CartLine;
  const title = safeText(line.title, 180);
  const seller = safeText(line.seller, 80);
  const id = safeText(line.id, 80);
  if (!id || !title || !seller) return null;
  if (line.kind !== 'masterclass' && line.kind !== 'premium') return null;
  if (typeof line.price !== 'number' || !Number.isFinite(line.price) || line.price < 0) return null;
  return {
    id,
    kind: line.kind,
    title,
    seller,
    sellerAvatar: safeImage(line.sellerAvatar),
    image: safeImage(line.image),
    price: line.price,
    checkoutUrl: safeCheckout(line.checkoutUrl),
    billing: line.billing === 'monthly' || line.billing === 'yearly' || line.billing === 'season' || line.billing === 'advanced-season' || line.billing === 'one-hour' || line.billing === 'three-hours' || line.billing === 'five-hours'
      ? line.billing
      : undefined,
    rating: safeRating(line.rating),
  };
}

export function readCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(isLine).filter((line): line is CartLine => line !== null);
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
  window.dispatchEvent(new Event(CART_EVENT));
}

export function readStoredCart() {
  try {
    return readCart(localStorage.getItem(CART_KEY));
  } catch {
    return [];
  }
}

export function addCartLine(line: CartLine) {
  const current = readStoredCart();
  const next = current.some((item) => item.id === line.id)
    ? current.map((item) => (item.id === line.id ? line : item))
    : [...current, line];
  writeCart(next);
}

export function removeCartLine(id: string) {
  writeCart(readStoredCart().filter((line) => line.id !== id));
}

export function openCart() {
  window.dispatchEvent(new Event('open-cart'));
}
