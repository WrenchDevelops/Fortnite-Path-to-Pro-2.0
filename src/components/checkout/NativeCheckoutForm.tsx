'use client';

import { useEffect, useRef, useState } from 'react';
import { loadStripe, type StripeCheckoutLoadActionsSuccess } from '@stripe/stripe-js';
import { Button } from '../ui/Button';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '');
type CheckoutActions = StripeCheckoutLoadActionsSuccess;

export function NativeCheckoutForm({ clientSecret, onComplete }: { clientSecret: string; onComplete: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [actions, setActions] = useState<CheckoutActions | null>(null);
  const [code, setCode] = useState('');
  const [codeMessage, setCodeMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let element: { mount: (target: HTMLElement) => void; unmount: () => void } | null = null;
    let active = true;
    async function initialize() {
      const stripe = await stripePromise;
      if (!stripe || !mountRef.current) throw new Error('Secure payment fields are unavailable.');
      const sdk = stripe.initCheckoutElementsSdk({
        clientSecret,
        elementsOptions: {
          loader: 'auto',
          savedPaymentMethod: { enableSave: 'auto', enableRedisplay: 'auto' },
          appearance: {
            theme: 'night',
            variables: { colorPrimary: '#c8ff35', colorBackground: '#151519', colorText: '#f6f6f7', colorTextSecondary: '#a4a4ad', borderRadius: '8px' },
          },
        },
      });
      element = sdk.createPaymentElement({ layout: { type: 'accordion', defaultCollapsed: false } });
      element.mount(mountRef.current);
      const loaded = await sdk.loadActions();
      if (!active) return;
      if (loaded.type === 'error') throw new Error(loaded.error.message);
      setActions(loaded.actions);
    }
    void initialize().catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Secure payment fields are unavailable.'); });
    return () => { active = false; element?.unmount(); };
  }, [clientSecret]);

  async function applyCode() {
    if (!actions || !code.trim()) return;
    setBusy(true); setCodeMessage('');
    const result = await actions.applyPromotionCode(code.trim());
    if (result.type === 'error') setCodeMessage(result.error.message);
    else { setCodeMessage('Promotion applied.'); setCode(''); }
    setBusy(false);
  }

  async function confirm() {
    if (!actions || busy) return;
    setBusy(true); setError('');
    const validation = await actions.validateElements();
    if (validation.type === 'error') { setError(validation.error.message); setBusy(false); return; }
    const result = await actions.confirm({ returnUrl: `${window.location.origin}/checkout?payment=complete`, redirect: 'if_required' });
    if (result.type === 'error') { setError(result.error.message); setBusy(false); return; }
    onComplete();
    setBusy(false);
  }

  return <div className="native-checkout-form">
    <div className="native-checkout-form__secure"><span aria-hidden="true">●</span><span>Secure payment details powered by Stripe, rendered inside Path to Pro.</span></div>
    <div ref={mountRef} className="native-checkout-form__element" aria-label="Payment details" />
    <div className="native-checkout-form__promotion">
      <label htmlFor="native-promotion-code">Promotion code</label>
      <div><input id="native-promotion-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter code" autoComplete="off" /><Button type="button" variant="secondary" size="small" onClick={() => void applyCode()} disabled={!actions || !code.trim() || busy}>Apply</Button></div>
      {codeMessage && <p role="status">{codeMessage}</p>}
    </div>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    <Button className="checkout-pay" size="large" type="button" onClick={() => void confirm()} disabled={!actions || busy}>{busy ? 'Processing securely…' : 'Pay securely'}</Button>
  </div>;
}
