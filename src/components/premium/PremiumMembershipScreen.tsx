'use client';

import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Eye,
  Palette,
  Percent,
  Rocket,
  ShoppingCart,
  Sparkles,
  Spotlight,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { lineFromPremiumMembership, openCart } from '../../lib/cart/store';
import { premiumMembership } from '../../lib/premium-membership';
import { useCart } from '../shell/use-cart';
import { useCheckout } from '../shell/checkout';
import { Button } from '../ui/Button';
import { PremiumBadge } from './PremiumBadge';

type BillingPlan = 'monthly' | 'yearly';

const benefitIcons = {
  percent: Percent,
  badge: BadgeCheck,
  palette: Palette,
  spotlight: Spotlight,
  sparkles: Sparkles,
  rocket: Rocket,
  chart: BarChart3,
} as const;

export function PremiumMembershipScreen() {
  const groupId = useId();
  const cart = useCart();
  const checkout = useCheckout();
  const reduceMotion = useReducedMotion();
  const [plan, setPlan] = useState<BillingPlan>('monthly');
  const line = lineFromPremiumMembership(plan);
  const inCart = cart.has(premiumMembership.id);
  const savings = premiumMembership.savings;

  useEffect(() => {
    if (!line || !inCart) return;
    const stored = cart.lines.find((item) => item.id === premiumMembership.id);
    if (stored && stored.billing !== line.billing) cart.add(line);
  }, [cart, inCart, line]);

  const panelStyle = {
    '--premium-accent': 'var(--color-accent)',
    '--premium-accent-soft': 'color-mix(in srgb, var(--color-accent) 12%, var(--color-panel))',
    '--premium-accent-border': 'color-mix(in srgb, var(--color-accent) 38%, var(--color-border))',
    '--premium-on-accent': 'var(--color-on-accent)',
  } as CSSProperties;

  function purchase() {
    if (!line) return;
    cart.add(line);
    checkout.start({ kind: 'cart' }, [premiumMembership.id]);
  }

  function addToCart() {
    if (!line) return;
    cart.add(line);
    openCart();
  }

  const reveal = reduceMotion
    ? undefined
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } };

  return (
    <article className="premium-page" style={panelStyle}>
      <header className="premium-hero" aria-labelledby="premium-title">
        <div className="premium-hero__glow" aria-hidden="true" />
        <div className="premium-hero__orbit" aria-hidden="true" />
        <p className="premium-hero__eyebrow">Platform membership</p>
        <h1 id="premium-title">Path to Pro Premium</h1>
        <p className="premium-hero__lede">
          Enhance how you show up on the platform — badges, customization, and discovery polish —
          without gating competitive progression.
        </p>
        <p className="premium-hero__price">
          <strong>{premiumMembership.formatMoney(premiumMembership.monthly)}</strong>
          <span>/month</span>
        </p>
        <div className="premium-hero__actions">
          <Button
            size="large"
            className="premium-button premium-button--primary"
            type="button"
            trailingIcon={<ArrowRight aria-hidden="true" />}
            onClick={purchase}
          >
            Get Premium
          </Button>
          <Button size="large" variant="secondary" className="premium-button" href="#premium-plans">
            Compare plans
          </Button>
        </div>
      </header>

      <motion.section
        className="premium-section"
        aria-labelledby="premium-benefits-title"
        {...reveal}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
      >
        <div className="premium-section__intro">
          <h2 id="premium-benefits-title">What Premium adds</h2>
          <p>Desirable extras for presence and polish. Free players keep full access to learning and trio tools.</p>
        </div>
        <ul className="premium-benefits">
          {premiumMembership.benefits.map((benefit, index) => {
            const Icon = benefitIcons[benefit.icon];
            return (
              <motion.li
                key={benefit.id}
                className="premium-benefit"
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.3, delay: 0.08 + index * 0.04 }}
              >
                <span className="premium-benefit__icon" aria-hidden="true">
                  <Icon />
                </span>
                <span>
                  <strong>{benefit.title}</strong>
                  <span>{benefit.description}</span>
                </span>
              </motion.li>
            );
          })}
        </ul>
      </motion.section>

      <section className="premium-section" aria-labelledby="premium-preview-title">
        <div className="premium-section__intro">
          <h2 id="premium-preview-title">Seen across the platform</h2>
          <p>Premium signals stay light and optional — they elevate presence without walling off teammates.</p>
        </div>
        <div className="premium-previews">
          <PreviewCard title="Profiles & search" caption="Badge on identity surfaces">
            <div className="premium-preview-identity">
              <span className="premium-preview-avatar" aria-hidden="true" />
              <span>
                <strong>Nova</strong>
                <PremiumBadge />
              </span>
            </div>
          </PreviewCard>
          <PreviewCard title="Conversations" caption="Recognizable in chat lists">
            <div className="premium-preview-chat">
              <span className="premium-preview-avatar premium-preview-avatar--sm" aria-hidden="true" />
              <span>
                <strong>Nova <PremiumBadge /></strong>
                <small>Looking for IGL · NAE</small>
              </span>
            </div>
          </PreviewCard>
          <PreviewCard title="Trio discovery" caption="Highlighted card treatment">
            <div className="premium-preview-discover player-card--premium-demo">
              <span className="premium-preview-avatar premium-preview-avatar--sm" aria-hidden="true" />
              <span>
                <strong>Nova</strong>
                <small>Support · NAE</small>
              </span>
              <PremiumBadge />
            </div>
          </PreviewCard>
          <PreviewCard title="Customization" caption="Accents, borders, motion">
            <div className="premium-preview-custom" aria-hidden="true">
              <span className="premium-preview-banner" />
              <span className="premium-preview-avatar premium-preview-avatar--bordered" />
              <span className="premium-preview-swatches">
                <i /><i /><i />
              </span>
            </div>
          </PreviewCard>
          <PreviewCard title="Insights" caption="Views & discovery stats">
            <div className="premium-preview-insights">
              <span><Eye aria-hidden="true" /><strong>128</strong><small>Profile views</small></span>
              <span><Spotlight aria-hidden="true" /><strong>34</strong><small>Discovery hits</small></span>
            </div>
          </PreviewCard>
        </div>
      </section>

      <section className="premium-checkout" id="premium-plans" aria-labelledby={`${groupId}-premium-checkout`}>
        <div className="premium-checkout__card">
          <div className="premium-checkout__head">
            <h2 id={`${groupId}-premium-checkout`}>Choose your plan</h2>
            {savings.percent > 0 && (
              <span className="premium-checkout__badge">Save {savings.percent}% yearly</span>
            )}
          </div>
          <div className="premium-checkout__plans" role="radiogroup" aria-labelledby={`${groupId}-premium-checkout`}>
            <label className={plan === 'monthly' ? 'premium-checkout__plan premium-checkout__plan--selected' : 'premium-checkout__plan'}>
              <input
                className="mc-checkout__plan-input"
                type="radio"
                name={groupId}
                value="monthly"
                checked={plan === 'monthly'}
                onChange={() => setPlan('monthly')}
              />
              <span className="premium-checkout__plan-body">
                <span className="premium-checkout__plan-label">Monthly</span>
                <span className="premium-checkout__plan-meta">Billed monthly · cancel anytime</span>
                <strong className="premium-checkout__plan-price">
                  {premiumMembership.formatMoney(premiumMembership.monthly)}
                  <span>/mo</span>
                </strong>
              </span>
            </label>
            <label className={plan === 'yearly' ? 'premium-checkout__plan premium-checkout__plan--selected' : 'premium-checkout__plan'}>
              <input
                className="mc-checkout__plan-input"
                type="radio"
                name={groupId}
                value="yearly"
                checked={plan === 'yearly'}
                onChange={() => setPlan('yearly')}
              />
              <span className="premium-checkout__plan-body">
                <span className="premium-checkout__plan-label">Yearly</span>
                <span className="premium-checkout__plan-meta">
                  Save {premiumMembership.formatMoney(savings.amount)} per year
                </span>
                <strong className="premium-checkout__plan-price">
                  {premiumMembership.formatMoney(premiumMembership.yearly)}
                  <span>/yr</span>
                </strong>
              </span>
            </label>
          </div>
          <p className="premium-checkout__perk">{premiumMembership.promo.detail}</p>
          <PremiumCheckoutActions inCart={inCart} onPurchase={purchase} onAddToCart={addToCart} />
        </div>
      </section>

      <p className="premium-assurance">{premiumMembership.assurance}</p>
    </article>
  );
}

function PreviewCard({ title, caption, children }: { title: string; caption: string; children: ReactNode }) {
  return (
    <article className="premium-preview">
      <h3>{title}</h3>
      <p>{caption}</p>
      <div className="premium-preview__stage">{children}</div>
    </article>
  );
}

function PremiumCheckoutActions({
  inCart,
  onPurchase,
  onAddToCart,
}: {
  inCart: boolean;
  onPurchase: () => void;
  onAddToCart: () => void;
}) {
  return (
    <div className="premium-checkout__actions">
      <Button
        size="medium"
        className="premium-button premium-button--primary"
        type="button"
        trailingIcon={<ArrowRight aria-hidden="true" />}
        onClick={onPurchase}
      >
        Subscribe now
      </Button>
      {inCart ? (
        <Button size="medium" variant="secondary" className="premium-button" type="button" onClick={openCart}>
          In cart
        </Button>
      ) : (
        <Button
          size="medium"
          variant="secondary"
          className="premium-button"
          type="button"
          leadingIcon={<ShoppingCart />}
          onClick={onAddToCart}
        >
          Add to cart
        </Button>
      )}
    </div>
  );
}
