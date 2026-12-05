'use client';

import { useEffect, useRef, useState } from 'react';
import { loadStripe, type Stripe, type StripeElements, type StripePaymentElement } from '@stripe/stripe-js';
import { CalendarClock, Check, CreditCard, FileText, LoaderCircle, ReceiptText, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { currentUser } from '../../lib/account/client';

type BillingData = {
  customer: { name: string | null; email: string | null; phone: string | null; address: Record<string, string> | null };
  paymentMethods: Array<{ id: string; type: string; isDefault: boolean; card: { brand: string; last4: string; expMonth: number; expYear: number } | null; bank: { bankName: string | null; last4: string | null } | null }>;
  subscriptions: Array<{ id: string; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: number | null; items: Array<{ amount: number | null; currency: string; interval: string | null; productName: string | null }> }>;
  invoices: Array<{ id: string; number: string | null; status: string | null; created: number; total: number; amountPaid: number; currency: string; periodStart: number | null; periodEnd: number | null }>;
};

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '');
const money = (amount: number, currency = 'usd') => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(amount / 100);
const date = (seconds: number | null) => seconds ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(seconds * 1000) : '—';

async function authHeaders() {
  const user = currentUser();
  if (!user) throw new Error('Sign in to manage billing.');
  return { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' };
}

export function NativeBillingPanel() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [invoiceId, setInvoiceId] = useState('');

  async function refresh() {
    setLoading(true); setError('');
    try { const response = await fetch('/api/payments/billing', { headers: await authHeaders(), cache: 'no-store' }); const next = await response.json() as BillingData & { message?: string }; if (!response.ok) throw new Error(next.message); setData(next); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Billing is unavailable right now.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);

  async function action(url: string, options?: RequestInit) {
    setBusy(url); setError('');
    try { const response = await fetch(url, { ...options, headers: { ...(await authHeaders()), ...(options?.headers || {}) } }); const next = await response.json() as BillingData & { message?: string }; if (!response.ok) throw new Error(next.message); setData(next); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Billing could not be updated.'); }
    finally { setBusy(''); }
  }

  async function addPaymentMethod() {
    setBusy('setup'); setError('');
    try { const response = await fetch('/api/payments/billing/setup-intent', { method: 'POST', headers: await authHeaders() }); const result = await response.json() as { clientSecret?: string; message?: string }; if (!response.ok || !result.clientSecret) throw new Error(result.message); setSetupSecret(result.clientSecret); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Payment method setup is unavailable.'); }
    finally { setBusy(''); }
  }

  if (loading && !data) return <section className="native-billing settings-surface" id="native-billing" role="status"><LoaderCircle className="native-billing__spinner" aria-label="Loading billing" /></section>;
  return <section className="native-billing settings-surface" id="native-billing" aria-labelledby="native-billing-title">
    <div className="native-billing__heading"><div><span className="payment-methods-settings__eyebrow"><ShieldCheck size={14} aria-hidden="true" /> Path to Pro billing</span><h2 id="native-billing-title">Billing on your account</h2><p>Payments, subscriptions, payment methods, and receipts are managed here without leaving Fortnite Path to Pro.</p></div><CreditCard size={24} aria-hidden="true" /></div>
    {error && <p className="checkout-error" role="alert">{error}</p>}
    <div className="native-billing__grid">
      <section className="native-billing__section" aria-labelledby="native-subscriptions"><div className="native-billing__section-heading"><div><h3 id="native-subscriptions">Subscriptions</h3><p>Cancel at the end of your current period or resume a scheduled cancellation.</p></div><CalendarClock size={20} aria-hidden="true" /></div>
        {data?.subscriptions.length ? data.subscriptions.map((subscription) => <article className="native-billing__row" key={subscription.id}><div><strong>{subscription.items.map((item) => item.productName || 'Path to Pro membership').join(', ')}</strong><span>{subscription.status} · {subscription.cancelAtPeriodEnd ? `Ends ${date(subscription.currentPeriodEnd)}` : `Renews ${date(subscription.currentPeriodEnd)}`}</span></div><Button size="small" variant="secondary" disabled={busy === `/api/payments/billing/subscription`} onClick={() => void action('/api/payments/billing/subscription', { method: 'POST', body: JSON.stringify({ subscriptionId: subscription.id, action: subscription.cancelAtPeriodEnd ? 'resume' : 'cancel' }) })}>{subscription.cancelAtPeriodEnd ? 'Resume' : 'Cancel at period end'}</Button></article>) : <p className="native-billing__empty">No active subscriptions.</p>}
      </section>
      <section className="native-billing__section" aria-labelledby="native-payment-methods"><div className="native-billing__section-heading"><div><h3 id="native-payment-methods">Payment methods</h3><p>Stripe securely renders payment details; Path to Pro only receives safe payment method metadata.</p></div><CreditCard size={20} aria-hidden="true" /></div>
        {data?.paymentMethods.map((method) => <article className="native-billing__row" key={method.id}><div><strong>{method.card ? `${method.card.brand.toUpperCase()} ending in ${method.card.last4}` : `${method.bank?.bankName || 'Bank account'} ending in ${method.bank?.last4 || '••••'}`}</strong><span>{method.card ? `Expires ${String(method.card.expMonth).padStart(2, '0')}/${String(method.card.expYear).slice(-2)}` : 'Bank payment method'}{method.isDefault ? ' · Default' : ''}</span></div><div className="native-billing__row-actions">{!method.isDefault && <Button size="small" variant="ghost" disabled={!!busy} onClick={() => void action('/api/payments/billing/payment-method', { method: 'POST', body: JSON.stringify({ paymentMethodId: method.id }) })}>Make default</Button>}<Button size="small" variant="ghost" disabled={!!busy} onClick={() => void action('/api/payments/billing/payment-method', { method: 'DELETE', body: JSON.stringify({ paymentMethodId: method.id }) })}><Trash2 size={15} aria-hidden="true" /> Remove</Button>{method.isDefault && <Check size={16} aria-label="Default payment method" />}</div></article>)}
        {setupSecret ? <SetupPaymentMethod clientSecret={setupSecret} onComplete={() => { setSetupSecret(''); void refresh(); }} /> : <Button type="button" variant="secondary" disabled={busy === 'setup'} onClick={() => void addPaymentMethod()}>{busy === 'setup' ? 'Preparing secure form…' : 'Add payment method'}</Button>}
      </section>
    </div>
    <CustomerDetails data={data} onSaved={(next) => setData(next)} />
    <section className="native-billing__section" aria-labelledby="native-invoices"><div className="native-billing__section-heading"><div><h3 id="native-invoices">Purchase history and invoices</h3><p>View invoice details directly in Path to Pro.</p></div><ReceiptText size={20} aria-hidden="true" /></div>
      {data?.invoices.length ? data.invoices.map((invoice) => <article className="native-billing__row" key={invoice.id}><div><strong>{invoice.number || 'Invoice'}</strong><span>{date(invoice.created)} · {invoice.status || 'processed'}</span></div><div className="native-billing__invoice-actions"><strong>{money(invoice.total, invoice.currency)}</strong><Button size="small" variant="ghost" onClick={() => setInvoiceId(invoice.id)}>View details</Button></div></article>) : <p className="native-billing__empty">Your purchase history will appear here after your first payment.</p>}
    </section>
    {invoiceId && <InvoiceDetail invoiceId={invoiceId} onClose={() => setInvoiceId('')} />}
  </section>;
}

function SetupPaymentMethod({ clientSecret, onComplete }: { clientSecret: string; onComplete: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null); const [stripe, setStripe] = useState<Stripe | null>(null); const [elements, setElements] = useState<StripeElements | null>(null); const [element, setElement] = useState<StripePaymentElement | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { let current: StripePaymentElement | null = null; void stripePromise.then((next) => { if (!next || !mountRef.current) throw new Error('Secure payment fields are unavailable.'); const group = next.elements({ clientSecret, appearance: { theme: 'night' } }); current = group.create('payment'); current.mount(mountRef.current); setStripe(next); setElements(group); setElement(current); }).catch((reason) => setError(reason instanceof Error ? reason.message : 'Secure payment fields are unavailable.')); return () => current?.unmount(); }, [clientSecret]);
  async function save() { if (!stripe || !elements || busy) return; setBusy(true); setError(''); const result = await stripe.confirmSetup({ elements, confirmParams: { return_url: `${window.location.origin}/settings/payment-methods` }, redirect: 'if_required' }); if (result.error) setError(result.error.message || 'Payment method could not be saved.'); else { const paymentMethod = result.setupIntent?.payment_method; const paymentMethodId = typeof paymentMethod === 'string' ? paymentMethod : paymentMethod?.id; if (paymentMethodId) await fetch('/api/payments/billing/payment-method', { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ paymentMethodId }) }); onComplete(); } setBusy(false); }
  return <div className="native-billing__setup"><div ref={mountRef} className="native-billing__payment-element" />{error && <p className="checkout-error" role="alert">{error}</p>}<div className="native-billing__setup-actions"><Button type="button" variant="ghost" onClick={onComplete}>Cancel</Button><Button type="button" disabled={!element || busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save payment method'}</Button></div></div>;
}

function CustomerDetails({ data, onSaved }: { data: BillingData | null; onSaved: (data: BillingData) => void }) {
  const customer = data?.customer; const [name, setName] = useState(customer?.name || ''); const [email, setEmail] = useState(customer?.email || ''); const [line1, setLine1] = useState(customer?.address?.line1 || ''); const [city, setCity] = useState(customer?.address?.city || ''); const [postal, setPostal] = useState(customer?.address?.postal_code || ''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => { setName(customer?.name || ''); setEmail(customer?.email || ''); setLine1(customer?.address?.line1 || ''); setCity(customer?.address?.city || ''); setPostal(customer?.address?.postal_code || ''); }, [customer?.name, customer?.email, customer?.address?.line1, customer?.address?.city, customer?.address?.postal_code]);
  async function save() { setBusy(true); setMessage(''); try { const response = await fetch('/api/payments/billing', { method: 'PATCH', headers: await authHeaders(), body: JSON.stringify({ name, email, address: { line1, city, postal_code: postal } }) }); const next = await response.json() as BillingData & { message?: string }; if (!response.ok) throw new Error(next.message); onSaved(next); setMessage('Billing information saved.'); } catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Billing information could not be saved.'); } finally { setBusy(false); } }
  return <section className="native-billing__section" aria-labelledby="native-details"><div className="native-billing__section-heading"><div><h3 id="native-details">Billing information</h3><p>Keep your name, email, and invoice address current.</p></div><FileText size={20} aria-hidden="true" /></div><div className="native-billing__details-form"><label>Name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Address<input value={line1} onChange={(event) => setLine1(event.target.value)} /></label><label>City<input value={city} onChange={(event) => setCity(event.target.value)} /></label><label>Postal code<input value={postal} onChange={(event) => setPostal(event.target.value)} /></label></div><div className="native-billing__setup-actions"><Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save billing information'}</Button>{message && <p role="status">{message}</p>}</div></section>;
}

function InvoiceDetail({ invoiceId, onClose }: { invoiceId: string; onClose: () => void }) {
  const [invoice, setInvoice] = useState<{ number: string | null; status: string | null; total: number; amountPaid: number; currency: string; customer: { name: string | null; email: string | null }; lines: Array<{ description: string | null; amount: number; quantity: number | null }> } | null>(null); const [error, setError] = useState('');
  useEffect(() => { void (async () => { try { const response = await fetch(`/api/payments/billing/invoice/${invoiceId}`, { headers: await authHeaders(), cache: 'no-store' }); const next = await response.json(); if (!response.ok) throw new Error(next.message); setInvoice(next); } catch (reason) { setError(reason instanceof Error ? reason.message : 'Invoice could not be loaded.'); } })(); }, [invoiceId]);
  return <div className="native-billing__invoice" role="dialog" aria-modal="true" aria-labelledby="invoice-title"><div className="native-billing__invoice-heading"><div><span>Path to Pro invoice</span><h3 id="invoice-title">{invoice?.number || 'Invoice details'}</h3></div><Button type="button" variant="ghost" onClick={onClose}>Close</Button></div>{error ? <p className="checkout-error" role="alert">{error}</p> : invoice ? <><p>{invoice.customer.name || invoice.customer.email || 'Account billing'}</p><div className="native-billing__invoice-lines">{invoice.lines.map((line, index) => <div key={`${line.description}-${index}`}><span>{line.description || 'Path to Pro service'} × {line.quantity || 1}</span><strong>{money(line.amount, invoice.currency)}</strong></div>)}</div><div className="native-billing__invoice-total"><span>Total paid</span><strong>{money(invoice.amountPaid || invoice.total, invoice.currency)}</strong></div></> : <p role="status">Loading invoice…</p>}</div>;
}
