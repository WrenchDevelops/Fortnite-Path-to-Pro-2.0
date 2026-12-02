'use client';
import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { currentUser } from '../../../lib/account/client';
import { TrioSettings } from './TrioSettings';

export function BillingSettings({ title }: { title: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [claimMessage, setClaimMessage] = useState('');
  async function openPortal() {
    setBusy(true); setError('');
    try {
      const user = currentUser();
      if (!user) throw new Error('Sign in to manage billing.');
      const response = await fetch('/api/payments/portal', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      const result = await response.json() as { url?: string; message?: string };
      if (!response.ok || !result.url) throw new Error(result.message || 'Billing is unavailable right now.');
      const url = new URL(result.url);
      if (url.protocol !== 'https:' || url.hostname !== 'billing.stripe.com') throw new Error('Billing is unavailable right now.');
      window.location.assign(url.href);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Billing is unavailable right now.'); setBusy(false); }
  }
  async function claim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setClaimMessage('');
    try {
      const user = currentUser();
      if (!user) throw new Error('Sign in to claim a purchase.');
      const response = await fetch('/api/payments/claim', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId }) });
      const data = await response.json() as { message?: string; claimed?: number | boolean; review?: number; truncated?: boolean };
      if (!response.ok) throw new Error(data.message || 'Could not claim this purchase.');
      setClaimMessage(typeof data.claimed === 'number' ? `${data.claimed} purchase${data.claimed === 1 ? '' : 's'} verified.${data.review || data.truncated ? ' Some purchases need review.' : ''}` : 'Purchase verified. Your access is ready.'); setSessionId('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not claim this purchase.'); }
    finally { setBusy(false); }
  }
  return <div className="settings-empty"><h2>{title}</h2><p>Manage your subscriptions and payment methods securely.</p><Button type="button" onClick={openPortal} disabled={busy || process.env.NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true'}>{busy ? 'Opening billing…' : 'Manage billing'}</Button>{title === 'Memberships' && <><form className="settings-surface" onSubmit={claim}><h3>Find past purchases</h3><p>We’ll check purchases associated with your verified account email.</p><details><summary>Enter a Checkout session ID</summary><label htmlFor="claim-session">Checkout session ID</label><input id="claim-session" className="ui-field__input" value={sessionId} onChange={event => setSessionId(event.target.value)} autoComplete="off" /></details><Button type="submit" disabled={busy || process.env.NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true'}>Find purchases</Button>{claimMessage && <p role="status">{claimMessage}</p>}</form><TrioSettings /></>}{error && <p role="alert">{error}</p>}</div>;
}
