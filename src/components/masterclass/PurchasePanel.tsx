'use client';

import { ShoppingCart } from 'lucide-react';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { lineFromCourse, openCart, type CartBilling } from '../../lib/cart/store';
import { hasCourseAccess } from '../../lib/masterclass-access';
import { coachingSeasonCopy, money, type CoursePage } from '../../lib/masterclass-catalog';
import { masterclassAccent, subscriptionYearlySavings } from '../../lib/masterclass-theme';
import { useCart } from '../shell/use-cart';
import { useCheckout } from '../shell/checkout';
import { Button } from '../ui/Button';
import { useCourseAccess } from './MasterclassSession';
import { coachingPackages, catalogEntry } from '../../lib/payments/catalog';

type BillingPlan = Extract<CartBilling, 'monthly' | 'yearly'>;
type SeasonPlan = Extract<CartBilling, 'season' | 'advanced-season'>;
type OneOnOnePlan = Extract<CartBilling, 'one-hour' | 'three-hours' | 'five-hours'>;

const accessCopy = {
  owned: 'You own this masterclass.',
  subscribed: 'Your subscription is active.',
  trio: 'You have access through your trio.',
  expired: 'Your subscription has expired.',
} as const;

function planPrice(billing: CoursePage['billing'], plan: BillingPlan | SeasonPlan) {
  if (billing.model === 'one-time') return billing.once;
  if (billing.model === 'season') return plan === 'advanced-season' ? billing.advancedSeason : billing.season;
  return plan === 'yearly' ? billing.yearly : billing.monthly;
}

export function PurchasePanel({ course }: { course: CoursePage }) {
  const billing = course.billing;
  const access = useCourseAccess();
  const cart = useCart();
  const checkout = useCheckout();
  const groupId = useId();
  const hasBothPlans = billing.model === 'subscription' && billing.monthly != null && billing.yearly != null;
  const hasSeasonPlans = billing.model === 'season' && billing.season != null && billing.advancedSeason != null;
  const defaultPlan: BillingPlan = billing.monthly != null ? 'monthly' : 'yearly';
  const [plan, setPlan] = useState<BillingPlan>(defaultPlan);
  const [seasonPlan, setSeasonPlan] = useState<SeasonPlan>('season');
  const [oneOnOnePlan, setOneOnOnePlan] = useState<OneOnOnePlan>('one-hour');
  const [coachingTab, setCoachingTab] = useState<'one-on-one' | 'seasonal'>('seasonal');
  const selectedPlan: CartBilling | undefined = billing.model === 'subscription'
    ? plan
    : billing.model === 'season'
      ? seasonPlan
      : undefined;
  const oneOnOneOffer = coachingPackages.find((offer) => offer.key === `coaching:${oneOnOnePlan}`)!;
  const line = course.slug === 'coaching' && coachingTab === 'one-on-one'
    ? (() => { const base = lineFromCourse(course, 'season'); const entry = catalogEntry(oneOnOneOffer.key); return base && entry ? { ...base, title: oneOnOneOffer.title, price: entry.amount / 100, billing: oneOnOnePlan } : null; })()
    : lineFromCourse(course, selectedPlan);
  const inCart = line ? cart.has(line.id) : false;
  const open = hasCourseAccess(access.state === 'loading' ? 'none' : access.state);
  const canAdd = (access.state === 'none' || access.state === 'expired') && line != null;
  const accent = masterclassAccent(course.slug);
  const checkoutStyle = { '--mc-accent': accent, '--mc-accent-soft': `color-mix(in srgb, ${accent} 14%, var(--color-panel))`, '--mc-accent-border': `color-mix(in srgb, ${accent} 38%, var(--color-border))` } as CSSProperties;
  const yearlySavings = hasBothPlans ? subscriptionYearlySavings(billing.monthly!, billing.yearly!) : null;
  const selectedPrice = course.slug === 'coaching' && coachingTab === 'one-on-one' ? (catalogEntry(oneOnOneOffer.key)?.amount ?? 0) / 100 : planPrice(billing, billing.model === 'season' ? seasonPlan : plan);
  const primary = billing.model === 'subscription' ? 'Subscribe now' : 'Buy now';
  const explanation = billing.model === 'one-time'
    ? 'One-time payment for lifetime access to this course.'
    : billing.model === 'season'
      ? coachingSeasonCopy[seasonPlan]
      : 'Full access to every lesson, update, and resource in this masterclass.';
  const note = access.state === 'loading'
    ? 'Checking your access…'
    : access.state === 'expired'
      ? accessCopy.expired
      : open
        ? accessCopy[access.state as 'owned' | 'subscribed' | 'trio']
        : inCart
          ? 'In your cart.'
          : null;

  useEffect(() => {
    if (course.slug !== 'coaching') return;
    let hash = window.location.hash;
    try { hash = decodeURIComponent(hash); } catch { /* Keep the raw fragment if it is malformed. */ }
    setCoachingTab(hash.includes('season') ? 'seasonal' : hash ? 'one-on-one' : 'seasonal');
    if (hash.includes('one-hour')) setOneOnOnePlan('one-hour');
    if (hash.includes('three-hours')) setOneOnOnePlan('three-hours');
    if (hash.includes('five-hours')) setOneOnOnePlan('five-hours');
    if (hash.includes('advanced-season')) setSeasonPlan('advanced-season');
    if (hash.endsWith(':season')) setSeasonPlan('season');
  }, [course.slug]);

  useEffect(() => {
    if (!line || !inCart) return;
    const stored = cart.lines.find((item) => item.id === course.slug);
    if (stored && (stored.billing !== line.billing || stored.price !== line.price || stored.title !== line.title)) cart.add(line);
  }, [cart, course.slug, inCart, line]);

  function subscribe() {
    if (!line) return;
    cart.add(line);
      checkout.start({ kind: 'course', slug: course.slug }, [course.slug]);
  }

  function addToCart() {
    if (!line) return;
    cart.add(line);
    openCart();
  }

  if (open) {
    return (
      <section className="mc-checkout mc-checkout--owned" style={checkoutStyle} aria-labelledby="masterclass-price">
        <p className="mc-checkout__status">{note}</p>
        <Button href={`/learn/${course.slug}`} size="medium" className="mc-button mc-button--accent">Continue learning</Button>
      </section>
    );
  }

  const actions = (
    <div className="mc-checkout__actions">
      <Button size="medium" className="mc-button mc-button--accent" type="button" disabled={!canAdd} onClick={subscribe}>{primary}</Button>
      {inCart
        ? <Button size="medium" variant="secondary" className="mc-button" type="button" onClick={openCart}>In cart</Button>
        : <Button size="medium" variant="secondary" className="mc-button" type="button" disabled={!canAdd} leadingIcon={<ShoppingCart />} onClick={addToCart}>Add to cart</Button>}
    </div>
  );

  return (
    <section className="mc-checkout" style={checkoutStyle} aria-labelledby={`${groupId}-title`}>
        <div className="mc-checkout__form">
          {course.slug === 'coaching' && <div className="mc-checkout__plans" role="group" aria-label="Coaching type">
            <button type="button" aria-pressed={coachingTab === 'one-on-one'} onClick={() => setCoachingTab('one-on-one')}>1:1 Coaching</button>
            <button type="button" aria-pressed={coachingTab === 'seasonal'} onClick={() => setCoachingTab('seasonal')}>Seasonal Coaching</button>
          </div>}
          {course.slug === 'coaching' && coachingTab === 'one-on-one' ? <>
            <div className="mc-checkout__head"><h2 className="mc-checkout__title">Choose your session</h2></div>
            <div className="mc-checkout__plans" role="radiogroup" aria-label="1:1 coaching duration">
              {(['one-hour', 'three-hours', 'five-hours'] as const).map((key) => { const offer = coachingPackages.find((item) => item.key === `coaching:${key}`)!; const amount = (catalogEntry(offer.key)?.amount ?? 0) / 100; return <PlanOption key={key} id={offer.key} name={groupId} plan={key} selected={oneOnOnePlan === key} onSelect={() => setOneOnOnePlan(key)} label={offer.duration} meta="Personal coaching" price={amount} unit="" />; })}
            </div>
            <p className="mc-checkout__copy">Focused gameplay feedback and VOD review with Deckzee.</p>
            {actions}
          </> : null}
          {(course.slug !== 'coaching' || coachingTab === 'seasonal') && (billing.model === 'subscription' && (hasBothPlans || billing.monthly != null || billing.yearly != null) ? (
            <>
              <CheckoutPlanHeader
                id={`${groupId}-title`}
                savingsPercent={yearlySavings?.percent ?? 0}
                showSavings={Boolean(yearlySavings && yearlySavings.percent > 0)}
              />
              {hasBothPlans ? (
                <div className="mc-checkout__plans" role="radiogroup" aria-labelledby={`${groupId}-title`}>
                  <PlanOption
                    name={groupId}
                    plan="monthly"
                    selected={plan === 'monthly'}
                    onSelect={() => setPlan('monthly')}
                    label="Monthly"
                    meta="Billed monthly"
                    price={billing.monthly!}
                    unit="/mo"
                  />
                  <PlanOption
                    name={groupId}
                    plan="yearly"
                    selected={plan === 'yearly'}
                    onSelect={() => setPlan('yearly')}
                    label="Yearly"
                    meta={yearlySavings && yearlySavings.amount > 0 ? `Save ${money(yearlySavings.amount)} per year` : 'Billed yearly'}
                    price={billing.yearly!}
                    unit="/yr"
                  />
                </div>
              ) : (
                <div className="mc-checkout__single">
                  <p className="mc-checkout__single-price" id="masterclass-price">
                    <span>{money(selectedPrice ?? 0)}</span>
                    <span className="mc-checkout__single-unit">{billing.monthly != null ? '/mo' : '/yr'}</span>
                  </p>
                </div>
              )}
              <p className="mc-checkout__copy">{explanation}</p>
              {actions}
            </>
          ) : hasSeasonPlans ? (
            <>
              <div className="mc-checkout__head">
                <h2 className="mc-checkout__title" id={`${groupId}-title`}>Choose your season</h2>
                {seasonPlan === 'advanced-season' && <span className="mc-checkout__badge">Most popular</span>}
              </div>
              <div className="mc-checkout__plans" role="radiogroup" aria-labelledby={`${groupId}-title`}>
                <PlanOption
                  name={groupId}
                  plan="season"
                  selected={seasonPlan === 'season'}
                  onSelect={() => setSeasonPlan('season')}
                  id="coaching:season"
                  label="Basic Seasonal Coaching"
                  meta="Weekly coaching"
                  price={billing.season!}
                  unit="/season"
                />
                <PlanOption
                  name={groupId}
                  plan="advanced-season"
                  selected={seasonPlan === 'advanced-season'}
                  onSelect={() => setSeasonPlan('advanced-season')}
                  id="coaching:advanced-season"
                  label="Advanced Seasonal Coaching"
                  meta="Daily coaching"
                  price={billing.advancedSeason!}
                  unit="/season"
                />
              </div>
              <p className="mc-checkout__copy" id="masterclass-price">{explanation}</p>
              {actions}
            </>
          ) : (
            <>
              <h2 className="mc-checkout__title" id={`${groupId}-title`}>
                {billing.model === 'one-time' ? 'One-time purchase' : 'Season access'}
              </h2>
              <p className="mc-checkout__single-price" id="masterclass-price">
                <span>{selectedPrice != null ? money(selectedPrice) : 'Price unavailable'}</span>
                {billing.model === 'one-time' && <span className="mc-checkout__single-unit"> once</span>}
                {billing.model === 'season' && <span className="mc-checkout__single-unit">/season</span>}
              </p>
              <p className="mc-checkout__copy">{explanation}</p>
              {actions}
            </>
          ))}
          {note && <p className="mc-checkout__note">{note}</p>}
        </div>
      </section>
  );
}

function CheckoutPlanHeader({ id, savingsPercent, showSavings }: { id: string; savingsPercent: number; showSavings: boolean }) {
  return (
    <div className="mc-checkout__head">
      <h2 className="mc-checkout__title" id={id}>Choose your plan</h2>
      {showSavings && <span className="mc-checkout__badge">Save {savingsPercent}% yearly</span>}
    </div>
  );
}

function PlanOption({
  id, name, plan, selected, onSelect, label, meta, price, unit,
}: {
  id?: string;
  name: string;
  plan: BillingPlan | SeasonPlan | OneOnOnePlan;
  selected: boolean;
  onSelect: () => void;
  label: string;
  meta: string;
  price: number;
  unit: string;
}) {
  return (
    <label id={id} className={selected ? 'mc-checkout__plan mc-checkout__plan--selected' : 'mc-checkout__plan'}>
      <input className="mc-checkout__plan-input" type="radio" name={name} value={plan} checked={selected} onChange={onSelect} />
      <span className="mc-checkout__plan-body">
        <span className="mc-checkout__plan-top">
          <span className="mc-checkout__plan-label">{label}</span>
          <span className="mc-checkout__plan-meta">{meta}</span>
        </span>
        <strong className="mc-checkout__plan-price">
          {money(price)}
          <span>{unit}</span>
        </strong>
      </span>
    </label>
  );
}
