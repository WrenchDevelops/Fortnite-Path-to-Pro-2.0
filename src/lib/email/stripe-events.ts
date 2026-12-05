import 'server-only';
import type Stripe from 'stripe';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { stripeClient } from '../payments/stripe-server';
import { emailFrom, sendEmail } from './resend';

const money = (cents: number | null, currency = 'usd') => typeof cents === 'number' ? new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100) : 'See receipt';

export async function sendStripeEventEmail(event: Stripe.Event) {
  const db = getFirestore(getFirebaseAdminApp());
  const stripe = stripeClient();
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const stub = event.data.object as Stripe.Checkout.Session;
    const session = await stripe.checkout.sessions.retrieve(stub.id);
    const intentId = session.client_reference_id;
    if (!intentId || !['paid', 'no_payment_required'].includes(session.payment_status || '')) return;
    const intent = await db.collection('paymentCheckoutIntents').doc(intentId).get();
    const data = intent.data();
    if (!data || typeof data.uid !== 'string' || !Array.isArray(data.entries)) return;
    const [auth, user] = await Promise.all([import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(data.uid)), db.collection('users').doc(data.uid).get()]);
    const recipient = emailFrom(session.customer_details?.email || auth.email);
    if (!recipient) return;
    const entries = data.entries as Array<{ key?: string; courseId?: string }>;
    const productNames = entries.map(item => typeof item.key === 'string' ? item.key.replace(/[:_-]/g, ' ') : 'Path to Pro product').join(', ');
    const details = { Product: productNames, Total: money(session.amount_total, session.currency || 'usd'), 'Order reference': session.id };
    const content = { title: 'Your purchase is confirmed', intro: `Thanks for choosing Path to Pro, ${String(user.get('displayName') || 'player')}. Your purchase is ready in your account.`, details, action: { label: 'Open your account', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/settings/billing` }, kind: 'purchase' as const };
    await sendEmail({ id: `stripe_checkout_${session.id}_customer`, to: recipient, uid: data.uid, subject: 'Your Path to Pro purchase is confirmed', content });
    const admin = emailFrom(process.env.DECKZEE_EMAIL);
    if (admin) await sendEmail({ id: `stripe_checkout_${session.id}_deckzee`, to: admin, subject: 'New Path to Pro purchase', content: { ...content, title: 'A product was purchased', intro: `Customer: ${auth.displayName || user.get('displayName') || recipient} (${recipient})`, details: { ...details, Customer: recipient } } });
    for (const entry of entries) {
      if (entry.courseId === 'premium-membership') await sendEmail({ id: `stripe_checkout_${session.id}_premium`, to: recipient, uid: data.uid, subject: 'Path to Pro Premium is active', content: { title: 'Premium is active', intro: 'Your Premium membership is ready to use.', details, kind: 'premium' } });
      else if (entry.courseId) await sendEmail({ id: `stripe_checkout_${session.id}_class_${entry.courseId}`, to: recipient, uid: data.uid, subject: 'Your Masterclass access is ready', content: { title: 'Masterclass access granted', intro: 'Your purchased learning content is ready in Path to Pro.', details: { Masterclass: productNames }, action: { label: 'Start learning', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/masterclasses` }, kind: 'masterclass' } });
    }
    return;
  }
  if (event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded' || event.type === 'invoice.payment_failed') {
    const invoice = await stripe.invoices.retrieve((event.data.object as Stripe.Invoice).id);
    if (event.type !== 'invoice.payment_failed' && invoice.billing_reason !== 'subscription_cycle') return;
    const subscriptionId = typeof invoice.parent?.subscription_details?.subscription === 'string' ? invoice.parent.subscription_details.subscription : invoice.parent?.subscription_details?.subscription?.id;
    if (!subscriptionId) return;
    const owner = await db.collection('paymentSubscriptions').doc(subscriptionId).get();
    const legacy = owner.exists ? null : await db.collectionGroup('payments').where('stripeSubscriptionId', '==', subscriptionId).limit(1).get();
    const uid = owner.get('uid') || legacy?.docs[0]?.ref.parent.parent?.id;
    if (typeof uid !== 'string') return;
    const [auth, user] = await Promise.all([import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid)), db.collection('users').doc(uid).get()]);
    const to = emailFrom(invoice.customer_email || auth.email);
    if (!to) return;
    const failed = event.type === 'invoice.payment_failed';
    const content = { title: failed ? 'Payment needs attention' : 'Your membership renewed', intro: failed ? 'We could not process your latest membership payment. Update your payment method to keep access.' : `Thanks, ${String(user.get('displayName') || 'player')}. Your Path to Pro membership has renewed.`, details: { Amount: money(invoice.amount_due, invoice.currency), Invoice: invoice.number || invoice.id }, action: { label: failed ? 'Update payment method' : 'View billing', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/settings/billing` }, kind: failed ? 'payment-failed' as const : 'renewal' as const };
    await sendEmail({ id: failed ? `stripe_${event.id}_customer` : `stripe_invoice_${invoice.id}_renewal`, to, uid, subject: failed ? 'Action needed for your Path to Pro membership' : 'Your Path to Pro membership renewed', content });
    return;
  }
  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription;
    const owner = await db.collection('paymentSubscriptions').doc(sub.id).get();
    const uid = owner.get('uid');
    if (typeof uid !== 'string') return;
    const auth = await import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid));
    const to = emailFrom(auth.email);
    if (to) await sendEmail({ id: `stripe_${event.id}_customer`, to, uid, subject: 'Your Path to Pro subscription ended', content: { title: 'Subscription canceled', intro: 'Your subscription has ended. You can review your billing options at any time.', kind: 'cancellation' } });
  }
  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription;
    const previous = (event.data as unknown as { previous_attributes?: Record<string, unknown> }).previous_attributes || {};
    if (sub.cancel_at_period_end !== true || previous.cancel_at_period_end === true) return;
    const owner = await db.collection('paymentSubscriptions').doc(sub.id).get();
    const uid = owner.get('uid');
    if (typeof uid !== 'string') return;
    const auth = await import('firebase-admin/auth').then(({ getAuth }) => getAuth(getFirebaseAdminApp()).getUser(uid));
    const to = emailFrom(auth.email);
    if (to) await sendEmail({ id: `stripe_${event.id}_customer`, to, uid, subject: 'Your Path to Pro membership is set to cancel', content: { title: 'Cancellation scheduled', intro: 'Your membership will remain active until the end of the current billing period.', kind: 'cancellation' } });
  }
}
