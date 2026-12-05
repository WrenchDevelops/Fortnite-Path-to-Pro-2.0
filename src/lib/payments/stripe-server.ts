import 'server-only';
import Stripe from 'stripe';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { accessForCourse, hasCourseAccess, type PaymentRecord } from '../masterclass-access';
import { catalogEntry, resolveSelections } from './catalog';

export function stripeClient() {
  const fixtureMode = process.env.STRIPE_MODE === 'test'
    && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:18089'
    && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:19099'
    && Number.isInteger(Number(process.env.STRIPE_TEST_FIXTURE_PORT));
  const key = fixtureMode ? `sk_test_${'a'.repeat(24)}` : (process.env.STRIPE_SECRET_KEY || '');
  const mode = process.env.STRIPE_MODE;
  if (process.env.STRIPE_PAYMENTS_ENABLED !== 'true' || !key || !['test', 'live'].includes(mode || '') || !new RegExp(`^[sr]k_${mode}_`).test(key)) throw new Error('Payments are not configured.');
  // Isolated local integration tests can use a loopback Stripe fixture only when
  // both Firebase emulators and test-mode keys are explicitly configured.
  const fixturePort = Number(process.env.STRIPE_TEST_FIXTURE_PORT);
  if (mode === 'test' && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:18089' && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:19099' && Number.isInteger(fixturePort) && fixturePort > 1024 && fixturePort < 65536) return new Stripe(key, { host: '127.0.0.1', port: fixturePort, protocol: 'http' });
  return new Stripe(key);
}
function siteOrigin() {
  const value = process.env.PAYMENTS_ORIGIN || '';
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== 'https:' && !(process.env.STRIPE_MODE === 'test' && ['localhost', '127.0.0.1'].includes(url.hostname) && url.protocol === 'http:'))) throw new Error('Invalid payments origin.');
  return url.origin;
}

export function priceMap(): Record<string, string> {
  const value: unknown = JSON.parse(process.env.STRIPE_PRICE_MAP || '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid price configuration.');
  return value as Record<string, string>;
}

/** Map historic prices explicitly; a past amount must be supplied, never guessed. */
export function configuredPrice(priceId: string, amount: number | null, currency: string, interval: string | null) {
  const keys = Object.entries(priceMap()).filter(([, id]) => id === priceId).map(([key]) => key);
  const legacy: unknown = JSON.parse(process.env.STRIPE_LEGACY_PRICE_MAP || '{}');
  if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) throw new Error('Invalid historic pricing configuration.');
  const historical = (legacy as Record<string, { key?: unknown; amount?: unknown }>)[priceId];
  if (keys.length + (historical ? 1 : 0) !== 1) throw new Error('Price is not uniquely configured.');
  const key = historical?.key ?? keys[0];
  const entry = typeof key === 'string' ? catalogEntry(key) : null;
  const expected = historical ? historical.amount : entry?.amount;
  if (!entry || typeof expected !== 'number' || !Number.isSafeInteger(expected) || expected < 0 || amount !== expected || currency !== 'usd' || interval !== entry.interval) throw new Error('Price does not match the configured offer.');
  return entry;
}

export async function customerForUser(uid: string, email?: string) {
  const stripe = stripeClient();
  const db = getFirestore(getFirebaseAdminApp());
  const ref = db.collection('paymentCustomers').doc(uid);
  const current = await ref.get();
  const existing = current.get('customerId');
  if (typeof existing === 'string' && existing.startsWith('cus_')) return existing;
  const customer = await stripe.customers.create({ ...(email ? { email } : {}), metadata: { firebaseUid: uid } }, { idempotencyKey: `path-to-pro-customer-${uid}` });
  await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (snapshot.exists && snapshot.get('customerId') !== customer.id) throw new Error('Customer mapping conflict.');
    tx.set(ref, { customerId: customer.id }, { merge: true });
    tx.set(db.collection('paymentCustomerOwners').doc(customer.id), { uid }, { merge: true });
  });
  return customer.id;
}

export async function existingCustomerForUser(uid: string) {
  const db = getFirestore(getFirebaseAdminApp());
  const customer = (await db.collection('paymentCustomers').doc(uid).get()).get('customerId');
  return typeof customer === 'string' && customer.startsWith('cus_') ? customer : null;
}

export async function hasPremiumMembership(uid: string) {
  const payments = await getFirestore(getFirebaseAdminApp()).collection('users').doc(uid).collection('payments').get();
  return hasCourseAccess(accessForCourse('premium-membership', payments.docs.map(doc => {
    const record = doc.data() as PaymentRecord & { expiresAt?: unknown; accessEndsAt?: unknown };
    const millis = (value: unknown) => {
      if (value == null) return null;
      const parsed = typeof value === 'number' ? (value < 10_000_000_000 ? value * 1000 : value) : typeof value === 'string' ? Date.parse(value) : value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function' ? value.toMillis() : NaN;
      return Number.isFinite(parsed) ? parsed : 0;
    };
    return { ...record, expiresAt: millis(record.expiresAt), accessEndsAt: millis(record.accessEndsAt) } as PaymentRecord;
  })));
}

export async function createCheckout(uid: string, email: string | undefined, input: unknown) {
  const entries = resolveSelections(input);
  const stripe = stripeClient();
  const origin = siteOrigin();
  const mapping = priceMap();
  const db = getFirestore(getFirebaseAdminApp());
  const resolved = await Promise.all(entries.map(async entry => {
    const id = mapping[entry.key];
    if (typeof id !== 'string' || !/^price_[A-Za-z0-9]+$/.test(id)) throw new Error('Pricing is not configured for this item.');
    const price = await stripe.prices.retrieve(id, { expand: ['product'] });
    if (!price.active || typeof price.product === 'string' || price.product.deleted || !price.product.active || price.currency !== 'usd' || price.unit_amount !== entry.amount || (price.recurring?.interval ?? null) !== entry.interval || (price.recurring && (price.recurring.interval_count !== 1 || price.recurring.usage_type !== 'licensed'))) throw new Error('The configured price does not match the published offer.');
    return { entry, price, productId: price.product.id };
  }));
  if (new Set(resolved.map(x => x.price.id)).size !== resolved.length) throw new Error('Price configuration is ambiguous.');
  const premium = await hasPremiumMembership(uid);
  const buyingPremium = entries.some(entry => entry.courseId === 'premium-membership');
  if (premium && buyingPremium) throw new Error('You already have Premium.');
  // This discount applies to the first invoice only. It cannot be activated
  // by a client-provided amount or a free-form coupon code.
  const discountable = resolved.filter(x => x.entry.discountable);
  let coupon: string | undefined;
  if ((premium || buyingPremium) && discountable.length) {
    coupon = process.env.STRIPE_PREMIUM_COUPON_ID;
    if (!coupon) throw new Error('Premium discount is not configured.');
    const details = await stripe.coupons.retrieve(coupon);
    const applicable = details.applies_to?.products ?? [];
    if (!details.valid || details.percent_off !== 10 || details.duration !== 'forever' || discountable.some(x => !applicable.includes(x.productId)) || resolved.some(x => !x.entry.discountable && applicable.includes(x.productId))) throw new Error('Premium discount configuration is invalid.');
  }
  const customer = await customerForUser(uid, email);
  const intentRef = db.collection('paymentCheckoutIntents').doc();
  await intentRef.create({ uid, customerId: customer, entries: resolved.map(x => ({ key: x.entry.key, priceId: x.price.id, courseId: x.entry.courseId, interval: x.entry.interval })), createdAt: Date.now(), status: 'created' });
  const session = await stripe.checkout.sessions.create({
    mode: entries.some(entry => entry.interval) ? 'subscription' : 'payment',
    ui_mode: 'elements',
    customer,
    line_items: resolved.map(x => ({ price: x.price.id, quantity: 1 })),
    ...(coupon ? { discounts: [{ coupon }] } : {}),
    ...(!coupon ? { allow_promotion_codes: true } : {}),
    client_reference_id: intentRef.id,
    metadata: { checkoutIntentId: intentRef.id },
    return_url: `${origin}/checkout?payment=complete`,
    integration_identifier: `path-to-pro-${crypto.randomUUID().replace(/[^a-z]/g, '').slice(0, 8).padEnd(8, 'a')}`,
  }, { idempotencyKey: `checkout-${intentRef.id}` });
  if (!session.client_secret) throw new Error('Checkout is unavailable.');
  await intentRef.set({ sessionId: session.id }, { merge: true });
  return session.client_secret;
}
