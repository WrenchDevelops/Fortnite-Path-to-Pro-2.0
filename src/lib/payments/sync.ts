import 'server-only';
import type Stripe from 'stripe';
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { configuredPrice, stripeClient } from './stripe-server';

type Item = { key: string; priceId: string; courseId: string; interval: string | null };
type Update = { ref: DocumentReference; value: Record<string, unknown> };
const id = (value: string | { id: string } | null | undefined) => typeof value === 'string' ? value : value?.id;

async function subscriptionForPayment(stripe: ReturnType<typeof stripeClient>, paymentIntent: string) {
  const payments = await stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: paymentIntent }, limit: 100 });
  if (payments.has_more) throw new Error('Invoice payment mapping requires review.');
  const subscriptions = new Set<string>();
  for (const payment of payments.data) {
    const invoiceId = id(payment.invoice);
    if (!invoiceId) continue;
    const invoice = await stripe.invoices.retrieve(invoiceId);
    const subscription = id(invoice.parent?.subscription_details?.subscription);
    if (subscription) subscriptions.add(subscription);
  }
  return [...subscriptions];
}

export function subscriptionAccess(status: string, gracePeriodEndsAt: number | null = null, now = Date.now()): 'active' | 'expired' {
  return status === 'active' || status === 'trialing' || (status === 'past_due' && !!gracePeriodEndsAt && gracePeriodEndsAt > now) ? 'active' : 'expired';
}

async function persist(event: Stripe.Event, updates: Update[]) {
  const db = getFirestore(getFirebaseAdminApp());
  const marker = db.collection('paymentSyncEvents').doc(event.id);
  await db.runTransaction(async tx => {
    const refs = [marker, ...updates.map(update => update.ref)];
    const snapshots = await tx.getAll(...refs);
    if (snapshots[0].exists) return;
    updates.forEach((update, i) => {
      const previous = snapshots[i + 1].get('stripeEventCreated');
      if (typeof previous === 'number' && previous > event.created) return;
      tx.set(update.ref, { ...update.value, stripeEventCreated: event.created, stripeEventId: event.id }, { merge: true });
    });
    tx.create(marker, { type: event.type, created: event.created, processedAt: Date.now() });
  });
}

function subscriptionUpdates(uid: string, subscription: Stripe.Subscription, items: Item[], gracePeriodEndsAt?: number | null): Update[] {
  const db = getFirestore(getFirebaseAdminApp());
  if (subscription.items.has_more) throw new Error('Subscription has too many items.');
  const activeItems = subscription.items.data.map(stripeItem => {
    const entry = configuredPrice(stripeItem.price.id, stripeItem.price.unit_amount, stripeItem.price.currency, stripeItem.price.recurring?.interval ?? null);
    if (!entry.interval || stripeItem.quantity !== 1 || stripeItem.price.recurring?.interval_count !== 1) throw new Error('Subscription price is not recognized.');
    return { entry, stripeItem };
  });
  const currentPrices = new Set(activeItems.map(item => item.stripeItem.price.id));
  const removed = items.filter(item => item.interval && !currentPrices.has(item.priceId)).map(item => ({
    ref: db.collection('users').doc(uid).collection('payments').doc(`stripe_${subscription.id}_${item.priceId}`),
    value: { lifecycleStatus: 'expired', stripeStatus: 'item_removed' },
  }));
  return [...removed, ...activeItems.map(({ entry, stripeItem }) => {
    return {
      ref: db.collection('users').doc(uid).collection('payments').doc(`stripe_${subscription.id}_${stripeItem.price.id}`),
      value: {
        courseId: entry.courseId,
        entitlementKind: 'subscription',
        reconciliationStatus: 'confirmed',
        lifecycleStatus: subscriptionAccess(subscription.status, gracePeriodEndsAt),
        stripeStatus: subscription.status,
        stripeSubscriptionId: subscription.id,
        stripePriceId: stripeItem.price.id,
        accessEndsAt: stripeItem.current_period_end * 1000,
        ...(gracePeriodEndsAt === undefined ? {} : { gracePeriodEndsAt }),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        source: 'stripe-v2',
      },
    };
  })];
}

function currentSubscriptionItems(subscription: Stripe.Subscription): Item[] {
  return subscription.items.data.map(stripeItem => {
    const entry = configuredPrice(stripeItem.price.id, stripeItem.price.unit_amount, stripeItem.price.currency, stripeItem.price.recurring?.interval ?? null);
    if (!entry.interval) throw new Error('Subscription price is not recognized.');
    return { key: entry.key, priceId: stripeItem.price.id, courseId: entry.courseId, interval: entry.interval };
  });
}

/**
 * Older website records predate paymentSubscriptions. Keep their existing
 * documents synchronized directly by their persisted Stripe subscription ID,
 * including when a subscription is shared across more than one user record.
 */
async function legacySubscriptionUpdates(
  db: ReturnType<typeof getFirestore>,
  subscription: Stripe.Subscription,
  gracePeriodEndsAt?: number | null,
): Promise<Update[]> {
  const active = subscription.items.data.map(stripeItem => {
    const entry = configuredPrice(stripeItem.price.id, stripeItem.price.unit_amount, stripeItem.price.currency, stripeItem.price.recurring?.interval ?? null);
    if (!entry.interval || stripeItem.quantity !== 1 || stripeItem.price.recurring?.interval_count !== 1) throw new Error('Subscription price is not recognized.');
    return { entry, stripeItem };
  });
  const snapshot = await db.collectionGroup('payments').where('stripeSubscriptionId', '==', subscription.id).get();
  return snapshot.docs.flatMap(doc => {
    const user = doc.ref.parent.parent;
    const data = doc.data();
    if (user?.parent?.id !== 'users' || data.entitlementKind === 'manual_grant' || data.entitlementKind === 'one_time') return [];
    const priceId = typeof data.stripePriceId === 'string' ? data.stripePriceId : '';
    const candidates = active.filter(item => priceId ? item.stripeItem.price.id === priceId : item.entry.courseId === data.courseId);
    const current = candidates.length === 1 ? candidates[0] : null;
    if (priceId && !current) {
      return [{ ref: doc.ref, value: { lifecycleStatus: 'expired', stripeStatus: 'item_removed', source: data.source || 'legacy-stripe-v2' } }];
    }
    if (!current) throw new Error('A legacy subscription entitlement could not be matched to its current Stripe item.');
    if (typeof data.courseId === 'string' && data.courseId !== current.entry.courseId) throw new Error('A legacy subscription entitlement does not match its Stripe price.');
    return [{
      ref: doc.ref,
      value: {
        courseId: current.entry.courseId,
        entitlementKind: 'subscription',
        lifecycleStatus: subscriptionAccess(subscription.status, gracePeriodEndsAt),
        stripeStatus: subscription.status,
        stripePriceId: current.stripeItem.price.id,
        accessEndsAt: current.stripeItem.current_period_end * 1000,
        ...(gracePeriodEndsAt === undefined ? {} : { gracePeriodEndsAt }),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        source: data.source || 'legacy-stripe-v2',
      },
    }];
  });
}

export async function syncStripeEvent(event: Stripe.Event) {
  const stripe = stripeClient();
  const db = getFirestore(getFirebaseAdminApp());
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const object = event.data.object as Stripe.Checkout.Session;
    const session = await stripe.checkout.sessions.retrieve(object.id);
    if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') return persist(event, []);
    const intentId = session.client_reference_id;
    if (!intentId || !/^[A-Za-z0-9_-]{1,100}$/.test(intentId)) return persist(event, []);
    const intent = await db.collection('paymentCheckoutIntents').doc(intentId).get();
    const data = intent.data();
    if (!data || typeof data.uid !== 'string' || data.customerId !== id(session.customer) || (data.sessionId && data.sessionId !== session.id) || !Array.isArray(data.entries)) throw new Error('Checkout ownership could not be verified.');
    const items = data.entries as Item[];
    const lines = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });
    if (lines.has_more || lines.data.length !== items.length || lines.data.some(line => line.quantity !== 1 || !items.some(item => item.priceId === line.price?.id))) throw new Error('Checkout items do not match the authorized order.');
    const updates: Update[] = [];
    const subId = id(session.subscription);
    if (subId) {
      const subscription = await stripe.subscriptions.retrieve(subId);
      if (id(subscription.customer) !== data.customerId) throw new Error('Subscription customer mismatch.');
      updates.push(...subscriptionUpdates(data.uid, subscription, items));
      updates.push({ ref: db.collection('paymentSubscriptions').doc(subId), value: { uid: data.uid, customerId: data.customerId, items: currentSubscriptionItems(subscription) } });
    }
    const once = items.filter(item => !item.interval);
    if (once.length) {
      const paymentIntent = id(session.payment_intent);
      // Subscription-mode one-time lines are paid through the first invoice, which
      // needs a separate invoice allocation before they can safely be granted.
      if (!paymentIntent) throw new Error('Cannot yet allocate mixed subscription and one-time payments.');
      const payment = await stripe.paymentIntents.retrieve(paymentIntent, { expand: ['latest_charge'] });
      const charge = typeof payment.latest_charge === 'object' ? payment.latest_charge : null;
      const fullyRefunded = !!charge && charge.amount_refunded >= charge.amount;
      for (const item of once) updates.push({ ref: db.collection('users').doc(data.uid).collection('payments').doc(`stripe_${session.id}_${item.priceId}`), value: { courseId: item.courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed', lifecycleStatus: fullyRefunded ? 'revoked' : 'active', refunded: fullyRefunded, stripePriceId: item.priceId, stripePaymentIntentId: paymentIntent, source: 'stripe-v2' } });
      updates.push({ ref: db.collection('paymentIntents').doc(paymentIntent), value: { uid: data.uid, sessionId: session.id, items: once } });
    }
    updates.push({ ref: intent.ref, value: { status: 'paid', sessionId: session.id } });
    return persist(event, updates);
  }
  if (event.type.startsWith('customer.subscription.') || event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded' || event.type === 'invoice.payment_failed') {
    const subscriptionId = event.type.startsWith('customer.subscription.')
      ? (event.data.object as Stripe.Subscription).id
      : id((await stripe.invoices.retrieve((event.data.object as Stripe.Invoice).id)).parent?.subscription_details?.subscription);
    if (!subscriptionId) return persist(event, []);
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const owner = await db.collection('paymentSubscriptions').doc(subscriptionId).get();
    const data = owner.data();
    if (data && id(subscription.customer) !== data.customerId) throw new Error('Subscription customer mismatch.');
    const graceDays = Number(process.env.STRIPE_PAYMENT_FAILURE_GRACE_PERIOD_DAYS || '3');
    const gracePeriodEndsAt = event.type === 'invoice.payment_failed' && Number.isFinite(graceDays) && graceDays >= 0
      ? event.created * 1000 + graceDays * 86_400_000
      : event.type === 'invoice.paid' || event.type === 'invoice.payment_succeeded' ? null : undefined;
    const updates: Update[] = [...await legacySubscriptionUpdates(db, subscription, gracePeriodEndsAt)];
    if (data && typeof data.uid === 'string' && Array.isArray(data.items)) {
      updates.push(...subscriptionUpdates(data.uid, subscription, data.items as Item[], gracePeriodEndsAt));
      updates.push({ ref: owner.ref, value: { items: currentSubscriptionItems(subscription) } });
    }
    const unique = [...new Map(updates.map(update => [update.ref.path, update])).values()];
    return persist(event, unique);
  }
  if (event.type === 'charge.refunded') {
    const object = event.data.object as Stripe.Charge;
    const charge = await stripe.charges.retrieve(object.id);
    const paymentIntent = id(charge.payment_intent);
    if (!paymentIntent) return persist(event, []);
    const owner = await db.collection('paymentIntents').doc(paymentIntent).get();
    const data = owner.data();
    if (!data || typeof data.uid !== 'string' || typeof data.sessionId !== 'string' || !Array.isArray(data.items)) {
      const subscriptions = await subscriptionForPayment(stripe, paymentIntent);
      return persist(event, [{ ref: db.collection('paymentReviewQueue').doc(event.id), value: { kind: subscriptions.length ? 'subscription_refund' : 'unmatched_refund', status: 'pending', paymentIntentId: paymentIntent, subscriptionIds: subscriptions, refundedAmount: charge.amount_refunded, chargeAmount: charge.amount } }]);
    }
    // Partial refunds cannot be allocated to individual lines without an explicit policy.
    const paymentRefs = (data.items as Item[]).map(item => `users/${data.uid}/payments/stripe_${data.sessionId}_${item.priceId}`);
    return persist(event, [{ ref: db.collection('paymentReviewQueue').doc(event.id), value: { kind: charge.amount_refunded < charge.amount ? 'partial_refund' : 'full_refund', status: 'pending', uid: data.uid, paymentIntentId: paymentIntent, paymentRefs, refundedAmount: charge.amount_refunded, chargeAmount: charge.amount } }]);
  }
  if (event.type === 'charge.dispute.created' || event.type === 'radar.early_fraud_warning.created') {
    const object = event.data.object as Stripe.Charge | Stripe.Radar.EarlyFraudWarning;
    const paymentIntent = 'payment_intent' in object ? id(object.payment_intent) : null;
    const owner = paymentIntent ? await db.collection('paymentIntents').doc(paymentIntent).get() : null;
    const data = owner?.data();
    const paymentRefs = data && typeof data.uid === 'string' && typeof data.sessionId === 'string' && Array.isArray(data.items)
      ? (data.items as Item[]).map(item => `users/${data.uid}/payments/stripe_${data.sessionId}_${item.priceId}`)
      : [];
    return persist(event, [{ ref: db.collection('paymentReviewQueue').doc(event.id), value: { kind: event.type, status: 'pending', stripeObjectId: event.data.object.id, paymentIntentId: paymentIntent, uid: data?.uid || null, paymentRefs } }]);
  }
  return persist(event, []);
}

export async function approvePaymentReview(eventId: string, actorUid: string) {
  if (process.env.STRIPE_MANUAL_REVIEW_ENABLED !== 'true') throw new Error('Manual payment review is disabled.');
  const db = getFirestore(getFirebaseAdminApp());
  const reviewRef = db.collection('paymentReviewQueue').doc(eventId);
  const review = await reviewRef.get();
  if (!review.exists) throw new Error('Payment review was not found.');
  if (review.get('status') === 'approved') return { approved: true, alreadyApproved: true };
  const refs: string[] = Array.isArray(review.get('paymentRefs')) ? (review.get('paymentRefs') as unknown[]).filter((value): value is string => typeof value === 'string') : [];
  const batch = db.batch();
  refs.forEach(path => batch.set(db.doc(path), { lifecycleStatus: 'revoked', refunded: true, reviewApprovedAt: Date.now(), reviewApprovedBy: actorUid }, { merge: true }));
  batch.set(reviewRef, { status: 'approved', approvedAt: Date.now(), approvedBy: actorUid, entitlementSync: refs.length ? 'revoked' : 'no-linked-entitlement' }, { merge: true });
  await batch.commit();
  return { approved: true, entitlementSync: refs.length ? 'revoked' : 'no-linked-entitlement' };
}
