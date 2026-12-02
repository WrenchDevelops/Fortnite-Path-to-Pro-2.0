'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Info, Tag } from 'lucide-react';
import { useCheckout } from '../shell/checkout';
import { useCart } from '../shell/use-cart';
import { Button } from '../ui/Button';
import { cartMoney, type CartLine } from '../../lib/cart/store';
import { premiumMembership } from '../../lib/premium-membership';
import { currentUser } from '../../lib/account/client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import '../shell/cart.css';
import './checkout.css';

type Item = {
  line: CartLine;
  billing: 'monthly' | 'yearly' | 'one-time' | 'season' | 'advanced-season';
  listPrice?: number;
  discountAmount?: number;
  discountLabel?: string;
};

type PremiumDiscount = { label: string; amount: number; percent: number } | null;

function itemKindLabel(line: CartLine, billing: Item['billing']) {
  if (line.id === premiumMembership.id) {
    return `Premium · ${billing === 'monthly' ? 'Monthly' : 'Yearly'} membership`;
  }
  if (billing === 'season') return 'Coaching · Basic season';
  if (billing === 'advanced-season') return 'Coaching · Advanced season';
  if (billing === 'one-time') return 'Masterclass · One-time purchase';
  return `Masterclass · ${billing === 'monthly' ? 'Monthly' : 'Yearly'} subscription`;
}

export function CheckoutPage() {
  const cart = useCart();
  const finishCheckout = useCheckout().finish;
  const [items, setItems] = useState<Item[]>([]);
  const [premiumDiscount, setPremiumDiscount] = useState<PremiumDiscount>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [startingPayment, setStartingPayment] = useState(false);
  const [authToken, setAuthToken] = useState('');
  const paymentsEnabled = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === 'true';
  const selection = JSON.stringify(cart.lines.map((line) => ({ slug: line.id, billing: line.billing })));

  useEffect(() => {
    try { return onAuthStateChanged(getAuth(getFirebaseWebApp()), user => { if (!user) setAuthToken(''); else void user.getIdToken().then(setAuthToken).catch(() => setAuthToken('')); }); }
    catch { return undefined; }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/checkout/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
      body: JSON.stringify({ items: JSON.parse(selection) }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        return data;
      })
      .then((data) => {
        setItems(data.items);
        setPremiumDiscount(data.premiumDiscount ?? null);
        setLoading(false);
        finishCheckout();
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Unable to load your order.');
        setLoading(false);
        finishCheckout();
      });
    return () => controller.abort();
  }, [selection, finishCheckout, authToken]);

  const listSubtotal = items.reduce((sum, item) => sum + (item.listPrice ?? item.line.price), 0);
  const subtotal = items.reduce((sum, item) => sum + item.line.price, 0);
  // Illustrative US domestic-card pricing; actual fees depend on the Stripe account and payment method.
  const processingFee = subtotal > 0 ? Math.round(subtotal * 100 * 0.029 + 30) / 100 : 0;
  const hasMasterclass = items.some((item) => item.line.kind === 'masterclass');
  const hasPremiumLine = items.some((item) => item.line.id === premiumMembership.id);

  async function startPayment() {
    if (startingPayment) return;
    setStartingPayment(true);
    setPaymentError('');
    try {
      const user = currentUser();
      if (!user) throw new Error('Sign in to continue to payment.');
      const response = await fetch('/api/payments/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ items: JSON.parse(selection) }) });
      const result = await response.json() as { url?: string; message?: string };
      if (!response.ok || !result.url) throw new Error(result.message || 'Payment is unavailable right now.');
      const destination = new URL(result.url);
      if (destination.protocol !== 'https:' || destination.hostname !== 'checkout.stripe.com') throw new Error('Payment is unavailable right now.');
      window.location.assign(destination.href);
    } catch (reason) {
      setPaymentError(reason instanceof Error ? reason.message : 'Payment is unavailable right now.');
      setStartingPayment(false);
    }
  }

  return (
    <div className="checkout-page app-page-frame">
      <div className="checkout-scroll">
        <div className="checkout-layout">
          <section className="checkout-review" aria-labelledby="review-title">
            <h1 id="review-title">Review order</h1>
            {loading ? (
              <div className="checkout-card checkout-skeleton" aria-label="Loading order">
                <span /><span /><span />
              </div>
            ) : error ? (
              <p role="alert">{error}</p>
            ) : items.length ? (
              <div className="checkout-card">
                {items.map(({ line, billing, listPrice, discountLabel }) => (
                  <article className="checkout-item" key={line.id}>
                    {line.image && <img src={line.image} alt="" width="108" height="72" />}
                    <div className="checkout-item__details">
                      <p className="checkout-muted">{itemKindLabel(line, billing)}</p>
                      <h2>{line.title}</h2>
                      {(billing === 'monthly' || billing === 'yearly') && (
                        <p className="checkout-muted">
                          Renews at {cartMoney(line.id === premiumMembership.id ? line.price : (listPrice ?? line.price))} / {billing === 'monthly' ? 'month' : 'year'}
                        </p>
                      )}
                      {discountLabel && (
                        <p className="checkout-discount-note">{discountLabel}</p>
                      )}
                    </div>
                    <div className="checkout-item__price">
                      {typeof listPrice === 'number' && listPrice > line.price ? (
                        <span className="checkout-price-stack">
                          <s>{cartMoney(listPrice)}</s>
                          <strong>{cartMoney(line.price)}</strong>
                        </span>
                      ) : (
                        <strong>{cartMoney(line.price)}</strong>
                      )}
                      <button
                        className="cart-line__remove"
                        type="button"
                        aria-label={`Remove ${line.title}`}
                        onClick={() => cart.remove(line.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
                {hasMasterclass && (
                  <div className="checkout-premium">
                    <Tag aria-hidden="true" />
                    <span>
                      {premiumDiscount
                        ? `${premiumDiscount.label} saved you ${cartMoney(premiumDiscount.amount)}.`
                        : hasPremiumLine
                          ? premiumMembership.promo.detail
                          : `${premiumMembership.promo.detail} Add Premium for ${premiumMembership.formatMoney(premiumMembership.monthly)}/mo.`}
                    </span>
                    {!hasPremiumLine && (
                      <Button href="/premium" variant="ghost" size="small" trailingIcon={<ArrowRight aria-hidden="true" />}>
                        View Premium
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="checkout-card checkout-empty">
                <p>Your cart is empty.</p>
                <Button href="/">Explore masterclasses</Button>
              </div>
            )}
          </section>

          <aside className="checkout-summary" aria-labelledby="summary-title">
            <h2 id="summary-title">Order summary</h2>
            {loading ? (
              <div className="checkout-skeleton checkout-summary-skeleton" aria-label="Loading summary">
                <span /><span /><span /><span />
              </div>
            ) : (
              <>
                <dl>
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{cartMoney(premiumDiscount ? listSubtotal : subtotal)}</dd>
                  </div>
                  {premiumDiscount && (
                    <div className="checkout-summary-discount">
                      <dt>{premiumDiscount.label}</dt>
                      <dd>−{cartMoney(premiumDiscount.amount)}</dd>
                    </div>
                  )}
                  {!paymentsEnabled && <div>
                    <dt className="checkout-fee-label">
                      Fees{' '}
                      <span className="checkout-fee-info">
                        <button type="button" aria-label="About estimated processing fees" aria-describedby="checkout-fee-explanation">
                          <Info aria-hidden="true" />
                        </button>
                        <span className="checkout-fee-tooltip" id="checkout-fee-explanation" role="tooltip">
                          <strong>Estimated processing fee: {cartMoney(processingFee)}</strong>
                          <span>
                            Estimated using Stripe’s standard US domestic card rate of 2.9% + $0.30 on the subtotal. Actual rates may vary by payment method and account.
                          </span>
                        </span>
                      </span>
                    </dt>
                    <dd>{cartMoney(processingFee)}</dd>
                  </div>}
                  <div className="checkout-total">
                    <dt>Estimated total due today</dt>
                    <dd>{cartMoney(subtotal + (paymentsEnabled ? 0 : processingFee))}</dd>
                  </div>
                </dl>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setCodeError('Discount codes are not available yet.');
                  }}
                >
                  <label htmlFor="discount-code">Discount code</label>
                  <div className="checkout-code">
                    <input
                      id="discount-code"
                      value={code}
                      onChange={(event) => {
                        setCode(event.target.value);
                        setCodeError('');
                      }}
                      placeholder="Enter code..."
                      aria-describedby={codeError ? 'code-error' : undefined}
                    />
                    <Button variant="secondary" type="submit" disabled={!code.trim()}>Apply</Button>
                  </div>
                  {codeError && <p className="checkout-error" id="code-error" role="alert">{codeError}</p>}
                </form>
                <Button className="checkout-pay" size="large" type="button" disabled={!paymentsEnabled || startingPayment || loading || !!error || !items.length} onClick={startPayment}>{startingPayment ? 'Opening payment…' : 'Continue to payment'}</Button>
                {paymentError && <p className="checkout-error" role="alert">{paymentError}</p>}
                <p className="checkout-muted checkout-payment-note">{paymentsEnabled ? 'The final amount is confirmed in Stripe Checkout.' : 'Payment is not connected yet.'}</p>
                <p className="checkout-disclaimer">By using our services you accept our terms and privacy policy.</p>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
