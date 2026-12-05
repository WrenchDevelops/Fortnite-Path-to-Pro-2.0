import { NextResponse } from 'next/server';
import { getCoursePage } from '../../../../lib/masterclasses-server';
import { masterclasses } from '../../../../lib/masterclasses';
import { coachingPage } from '../../../../lib/masterclass-catalog';
import { lineFromCourse, lineFromPremiumMembership, type CartLine } from '../../../../lib/cart/store';
import { applyPremiumMasterclassDiscount, premiumMembership } from '../../../../lib/premium-membership';
import { userFromRequest } from '../../../../lib/account/server';
import { hasPremiumMembership } from '../../../../lib/payments/stripe-server';
import { catalogEntry } from '../../../../lib/payments/catalog';

export const dynamic = 'force-dynamic';

type QuoteBilling = 'monthly' | 'yearly' | 'one-time' | 'season' | 'advanced-season' | 'one-hour' | 'three-hours' | 'five-hours';

type QuotedItem = {
  line: CartLine;
  billing: QuoteBilling;
  listPrice?: number;
  discountAmount?: number;
  discountLabel?: string;
};

function isQuoteBilling(value: unknown): value is Exclude<QuoteBilling, 'one-time'> {
  return value === 'monthly' || value === 'yearly' || value === 'season' || value === 'advanced-season' || value === 'one-hour' || value === 'three-hours' || value === 'five-hours';
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { slugs?: unknown; items?: unknown } | null;
  const input = Array.isArray(body?.items)
    ? body.items
    : Array.isArray(body?.slugs)
      ? body.slugs.map((slug) => ({ slug }))
      : [];
  if (
    input.length > 12
    || input.some((item) => !item
      || typeof item.slug !== 'string'
      || (item.billing !== undefined && !isQuoteBilling(item.billing)))
  ) {
    return NextResponse.json({ message: 'An item is unavailable. Please remove it and try again.' }, { status: 400 });
  }
  const selections = input as { slug: string; billing?: Exclude<QuoteBilling, 'one-time'> }[];
  if (new Set(selections.map((item) => item.slug)).size !== selections.length) {
    return NextResponse.json({ message: 'An item is unavailable. Please remove it and try again.' }, { status: 400 });
  }

  const items = await Promise.all(selections.map(async (item): Promise<QuotedItem | null> => {
    const requested = item.billing;
    if (item.slug === 'coaching' && (requested === 'one-hour' || requested === 'three-hours' || requested === 'five-hours')) {
      const entry = catalogEntry(`coaching:${requested}`);
      const page = coachingPage();
      const line = lineFromCourse(page, 'season');
      return entry && line ? { line: { ...line, title: requested === 'one-hour' ? '1:1 Coaching · 1 hour' : requested === 'three-hours' ? '1:1 Coaching · 3 hours' : '1:1 Coaching · 5 hours', price: entry.amount / 100, billing: requested }, billing: requested } : null;
    }
    if (item.slug === premiumMembership.id) {
      const plan = requested === 'monthly' ? 'monthly' : 'yearly';
      const line = lineFromPremiumMembership(plan);
      return line ? { line, billing: plan } : null;
    }
    const course = item.slug === 'coaching' ? 'coaching' : masterclasses.find((entry) => entry.slug === item.slug);
    if (!course) return null;
    const page = course === 'coaching' ? coachingPage() : await getCoursePage(course);
    if (requested === 'monthly' || requested === 'yearly') {
      if (
        page.billing.model !== 'subscription'
        || (requested === 'monthly' && page.billing.monthly == null)
        || (requested === 'yearly' && page.billing.yearly == null)
      ) {
        return null;
      }
    }
    if (requested === 'season' || requested === 'advanced-season') {
      if (
        page.billing.model !== 'season'
        || (requested === 'season' && page.billing.season == null)
        || (requested === 'advanced-season' && page.billing.advancedSeason == null)
      ) {
        return null;
      }
    }
    const plan = requested === 'yearly' || requested === 'monthly' || requested === 'season' || requested === 'advanced-season'
      ? requested
      : undefined;
    const line = lineFromCourse(page, plan);
    const billing: QuoteBilling = page.billing.model === 'subscription'
      ? (line?.billing === 'monthly' || line?.billing === 'yearly' ? line.billing : 'yearly')
      : page.billing.model === 'season'
        ? (line?.billing === 'advanced-season' ? 'advanced-season' : 'season')
        : 'one-time';
    return line ? { line, billing } : null;
  }));

  if (items.some((item) => !item?.line)) {
    return NextResponse.json({ message: 'Pricing is unavailable. Please try again later.' }, { status: 409 });
  }

  const quoted = items as QuotedItem[];
  let activePremium = false;
  if (request.headers.has('authorization')) {
    try { const user = await userFromRequest(request); if (user) activePremium = await hasPremiumMembership(user.uid); }
    catch { return NextResponse.json({ message: 'Membership status is unavailable. Please try again.' }, { status: 503 }); }
  }
  const includesPremium = quoted.some((item) => item.line.id === premiumMembership.id);
  const withDiscounts = quoted.map((item) => {
    if (!(includesPremium || activePremium) || item.line.kind !== 'masterclass') return item;
    const listPrice = item.line.price;
    const price = applyPremiumMasterclassDiscount(listPrice);
    const discountAmount = Math.round((listPrice - price) * 100) / 100;
    if (discountAmount <= 0) return item;
    return {
      ...item,
      line: { ...item.line, price },
      listPrice,
      discountAmount,
      discountLabel: `Premium ${premiumMembership.masterclassDiscountPercent}% off`,
    };
  });

  const discountTotal = withDiscounts.reduce((sum, item) => sum + (item.discountAmount ?? 0), 0);

  return NextResponse.json(
    {
      items: withDiscounts,
      premiumDiscount: discountTotal > 0
        ? {
            label: premiumMembership.promo.headline,
            amount: discountTotal,
            percent: premiumMembership.masterclassDiscountPercent,
          }
        : null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
