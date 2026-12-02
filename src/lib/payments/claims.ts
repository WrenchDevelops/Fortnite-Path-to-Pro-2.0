import 'server-only';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { configuredPrice, stripeClient } from './stripe-server';

const objectId = (value: string | { id: string } | null) => typeof value === 'string' ? value : value?.id;
const normalizeEmail = (value: string) => value.trim().toLowerCase();

export async function claimHistoricalPurchases(uid: string, email: string, verified: boolean) {
  if (process.env.STRIPE_CLAIMS_ENABLED !== 'true') throw new Error('Purchase claims are not available yet.');
  if (!verified || !email) throw new Error('Verify your account email before claiming a purchase.');
  const normalized = normalizeEmail(email);
  if (!normalized || normalized.includes('/') || normalized.length > 254) throw new Error('Verify your account email before claiming a purchase.');
  const db = getFirestore(getFirebaseAdminApp());
  const history = await db.collection('unclaimed_purchases').doc(normalized).collection('history').limit(100).get();
  const sessions = [...new Set(history.docs.map(doc => doc.get('stripeSessionId')).filter((value): value is string => typeof value === 'string'))];
  let claimed = 0;
  let review = 0;
  for (const session of sessions) {
    try { await claimCheckout(uid, email, verified, session); claimed++; }
    catch { review++; }
  }
  return { claimed, review, truncated: history.size === 100 };
}

/** Claim only independently verified Stripe evidence, never values in a legacy claim document. */
export async function claimCheckout(uid: string, email: string, verified: boolean, sessionId: unknown) {
  if (process.env.STRIPE_CLAIMS_ENABLED !== 'true') throw new Error('Purchase claims are not available yet.');
  if (!verified || !email) throw new Error('Verify your account email before claiming a purchase.');
  if (typeof sessionId !== 'string' || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) throw new Error('Enter a valid Checkout session ID.');
  const stripe = stripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.livemode !== (process.env.STRIPE_MODE === 'live') || session.status !== 'complete' || session.payment_status !== 'paid' || !session.customer_details?.email || normalizeEmail(session.customer_details.email) !== normalizeEmail(email)) throw new Error('This purchase could not be verified for your account.');
  const customerId = objectId(session.customer);
  if (!customerId) throw new Error('This purchase requires manual review.');
  const lines = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });
  if (lines.has_more || !lines.data.length || lines.data.length > 12) throw new Error('This purchase requires manual review.');
  const items = lines.data.map(line => {
    const priceId = line.price?.id;
    if (!priceId || !line.price || line.quantity !== 1) throw new Error('This purchase requires manual review.');
    let entry;
    try { entry = configuredPrice(priceId, line.price.unit_amount, line.price.currency, line.price.recurring?.interval ?? null); }
    catch { throw new Error('This purchase requires manual review.'); }
    return { key: entry.key, priceId, courseId: entry.courseId, interval: entry.interval };
  });
  const subId = objectId(session.subscription);
  const intentId = objectId(session.payment_intent);
  const subscription = subId ? await stripe.subscriptions.retrieve(subId) : null;
  if (subscription && (objectId(subscription.customer) !== customerId || subscription.items.has_more)) throw new Error('This purchase requires manual review.');
  if (items.some(item => item.interval) && (!subscription || subscription.items.data.some(item => !items.some(entry => entry.priceId === item.price.id)))) throw new Error('This subscription requires manual review.');
  if (items.some(item => !item.interval)) {
    if (!intentId) throw new Error('This purchase requires manual review.');
    const payment = await stripe.paymentIntents.retrieve(intentId, { expand: ['latest_charge'] });
    const charge = typeof payment.latest_charge === 'object' ? payment.latest_charge : null;
    if (!charge || charge.amount_refunded > 0 || charge.disputed) throw new Error('This purchase requires manual review.');
  }
  const db = getFirestore(getFirebaseAdminApp());
  const claim = db.collection('paymentClaimedSessions').doc(session.id);
  const customer = db.collection('paymentCustomers').doc(uid);
  const owner = db.collection('paymentCustomerOwners').doc(customerId);
  await db.runTransaction(async tx => {
    const payments = db.collection('users').doc(uid).collection('payments');
    const paymentRefs = items.map(item => payments.doc(item.interval ? `stripe_${subId}_${item.priceId}` : `stripe_${session.id}_${item.priceId}`));
    const subscriptionRef = subId ? db.collection('paymentSubscriptions').doc(subId) : null;
    const intentRef = intentId ? db.collection('paymentIntents').doc(intentId) : null;
    const refs = [claim, customer, owner, ...paymentRefs, ...(subscriptionRef ? [subscriptionRef] : []), ...(intentRef ? [intentRef] : [])];
    const snapshots = await tx.getAll(...refs);
    const [previous, currentCustomer, currentOwner] = snapshots;
    if (previous.exists && previous.get('uid') !== uid) throw new Error('This purchase could not be verified for your account.');
    if (currentOwner.exists && currentOwner.get('uid') !== uid) throw new Error('This purchase requires manual review.');
    for (const existing of snapshots.slice(3 + paymentRefs.length)) if (existing.exists && existing.get('uid') !== uid) throw new Error('This purchase requires manual review.');
    if (previous.exists) return;
    for (const [index, item] of items.entries()) {
      const stripeItem = subscription?.items.data.find(entry => entry.price.id === item.priceId);
      if (item.interval && !stripeItem) throw new Error('This subscription requires manual review.');
      if (snapshots[3 + index].exists) continue;
      const ref = paymentRefs[index];
      tx.set(ref, { courseId: item.courseId, entitlementKind: item.interval ? 'subscription' : 'one_time', reconciliationStatus: 'confirmed', lifecycleStatus: item.interval && !['active', 'trialing'].includes(subscription!.status) ? 'expired' : 'active', ...(item.interval ? { stripeSubscriptionId: subId, stripeStatus: subscription!.status, accessEndsAt: stripeItem!.current_period_end * 1000 } : { stripePaymentIntentId: intentId }), stripePriceId: item.priceId, source: 'stripe-v2-claim' }, { merge: true });
    }
    tx.create(claim, { uid, customerId, claimedAt: Date.now() });
    if (!currentCustomer.exists) tx.create(customer, { customerId });
    tx.set(owner, { uid }, { merge: true });
    if (subscriptionRef && !snapshots[3 + paymentRefs.length].exists) tx.create(subscriptionRef, { uid, customerId, items: items.filter(item => item.interval) });
    const intentIndex = 3 + paymentRefs.length + (subscriptionRef ? 1 : 0);
    if (intentRef && !snapshots[intentIndex].exists) tx.create(intentRef, { uid, sessionId: session.id, items: items.filter(item => !item.interval) });
  });
  return { claimed: true };
}
