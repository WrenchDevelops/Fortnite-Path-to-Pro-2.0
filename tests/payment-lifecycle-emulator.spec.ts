import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import Stripe from 'stripe';
import { initializeApp as initializeAdmin } from 'firebase-admin/app';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInAnonymously } from 'firebase/auth';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';

test.skip(process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:18089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:19099' || process.env.PAYMENT_TEST_BASE_URL !== 'http://127.0.0.1:5176', 'Requires isolated payment fixture and Firebase emulators');

test('disabled accounts cannot use an already issued ID token', async () => {
  const admin = initializeAdmin({ projectId: 'demo-path-to-pro-payments' }, 'disabled-session-admin');
  const app = initializeApp({ projectId: 'demo-path-to-pro-payments', apiKey: 'demo-key' }, 'disabled-session-client');
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  const user = (await signInAnonymously(auth)).user;
  const token = await user.getIdToken();
  const request = () => fetch('http://127.0.0.1:5176/api/account', { headers: { authorization: `Bearer ${token}` } });
  expect((await request()).status).toBe(404);
  await adminAuth(admin).updateUser(user.uid, { disabled: true });
  expect((await request()).status).toBe(401);
});

test('signed mocked lifecycle is idempotent and preserves independent access', async () => {
  const admin = initializeAdmin({ projectId: 'demo-path-to-pro-payments' }, 'payment-lifecycle-admin');
  const db = adminFirestore(admin);
  const uid = 'payment_lifecycle_user';
  await adminAuth(admin).createUser({ uid });
  const course = 'bs64jytqsop75zzV5FKr';
  const customer = 'cus_fixture';
  const stripe = new Stripe('sk_test_fixture');
  const secret = 'whsec_fixture';
  let price = 'price_monthly';
  let subStatus = 'active';
  let refunded = 0;
  const claimEmail = `claim-${Date.now()}@example.com`;
  let sessionPayment = 'unpaid';
  let server: Server | undefined;
  const subscription = () => ({ id: 'sub_fixture', object: 'subscription', customer, status: subStatus, cancel_at_period_end: false, items: { object: 'list', has_more: false, data: [{ id: 'si_fixture', quantity: 1, current_period_end: Math.floor(Date.now() / 1000) + 3600, price: { id: price, currency: 'usd', unit_amount: price === 'price_monthly' ? 1500 : 15000, recurring: { interval: price === 'price_monthly' ? 'month' : 'year', interval_count: 1 } } }] } });
  server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    let response: unknown;
    if (url.pathname === '/v1/checkout/sessions/cs_test_sub') response = { id: 'cs_test_sub', object: 'checkout.session', customer, payment_status: 'paid', client_reference_id: 'intent_sub', subscription: 'sub_fixture', payment_intent: null };
    else if (url.pathname === '/v1/checkout/sessions/cs_test_sub/line_items') response = { object: 'list', has_more: false, data: [{ quantity: 1, price: { id: 'price_monthly' } }] };
    else if (url.pathname === '/v1/subscriptions/sub_fixture') response = subscription();
    else if (url.pathname === '/v1/checkout/sessions/cs_test_once') response = { id: 'cs_test_once', object: 'checkout.session', customer, payment_status: sessionPayment, client_reference_id: 'intent_once', subscription: null, payment_intent: 'pi_fixture' };
    else if (url.pathname === '/v1/checkout/sessions/cs_test_once/line_items') response = { object: 'list', has_more: false, data: [{ quantity: 1, price: { id: 'price_fighting' } }] };
    else if (url.pathname === '/v1/payment_intents/pi_fixture') response = { id: 'pi_fixture', object: 'payment_intent', latest_charge: { id: 'ch_fixture', object: 'charge', amount: 10000, amount_refunded: refunded } };
    else if (url.pathname === '/v1/charges/ch_fixture') response = { id: 'ch_fixture', object: 'charge', payment_intent: 'pi_fixture', amount: 10000, amount_refunded: refunded };
    else if (url.pathname === '/v1/charges/ch_sub') response = { id: 'ch_sub', object: 'charge', payment_intent: 'pi_sub', amount: 1500, amount_refunded: 1500 };
    else if (url.pathname === '/v1/invoice_payments') response = { object: 'list', has_more: false, data: [{ id: 'inpay_fixture', invoice: 'in_fixture' }] };
    else if (url.pathname === '/v1/invoices/in_fixture') response = { id: 'in_fixture', object: 'invoice', parent: { subscription_details: { subscription: 'sub_fixture' } } };
    else if (url.pathname === '/v1/checkout/sessions/cs_test_claim') response = { id: 'cs_test_claim', object: 'checkout.session', livemode: false, status: 'complete', payment_status: 'paid', customer: 'cus_claim', customer_details: { email: claimEmail }, subscription: null, payment_intent: 'pi_claim' };
    else if (url.pathname === '/v1/checkout/sessions/cs_test_claim/line_items') response = { object: 'list', has_more: false, data: [{ quantity: 1, price: { id: 'price_fighting', currency: 'usd', unit_amount: 10000, recurring: null } }] };
    else if (url.pathname === '/v1/payment_intents/pi_claim') response = { id: 'pi_claim', object: 'payment_intent', latest_charge: { id: 'ch_claim', object: 'charge', amount: 10000, amount_refunded: 0, disputed: false } };
    else { res.writeHead(404, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: `Unexpected fixture path ${url.pathname}` } })); return; }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(response));
  });
  await new Promise<void>(resolve => server!.listen(5299, '127.0.0.1', resolve));
  const eventBase = Math.floor(Date.now() / 1000) - 1000;
  const send = async (type: string, object: object, eventId: string, created: number, path = '/api/stripe/v2/webhook') => {
    const payload = JSON.stringify({ id: eventId, object: 'event', type, created: eventBase + created, livemode: false, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
    return fetch(`http://127.0.0.1:5176${path}`, { method: 'POST', headers: { 'stripe-signature': signature }, body: payload });
  };
  try {
    const reset = db.batch();
    for (const path of ['paymentSyncEvents/evt_sub_checkout', 'paymentSyncEvents/evt_sub_change', 'paymentSyncEvents/evt_sub_cancel', 'paymentSyncEvents/evt_sub_old', 'paymentSyncEvents/evt_failed', 'paymentSyncEvents/evt_renewed', 'paymentSyncEvents/evt_sub_refund', 'paymentSyncEvents/evt_once_pending', 'paymentSyncEvents/evt_once_checkout', 'paymentSyncEvents/evt_partial_refund', 'paymentSyncEvents/evt_full_refund', 'paymentSyncEvents/evt_legacy_sub', 'paymentSyncEvents/evt_legacy_cancel', 'paymentSubscriptions/sub_fixture', 'paymentIntents/pi_fixture', 'paymentReviewQueue/evt_partial_refund', 'paymentReviewQueue/evt_sub_refund', `users/${uid}/payments/stripe_sub_fixture_price_monthly`, `users/${uid}/payments/stripe_sub_fixture_price_yearly`, `users/${uid}/payments/stripe_cs_test_once_price_fighting`, 'users/legacy_subscription_user/payments/legacy_sub']) reset.delete(db.doc(path));
    await reset.commit();
    await db.doc(`users/${uid}/payments/manual`).set({ courseId: course, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' });
    await db.doc('paymentCheckoutIntents/intent_sub').set({ uid, customerId: customer, entries: [{ key: 'beginner:monthly', priceId: 'price_monthly', courseId: course, interval: 'month' }] });
    expect((await send('checkout.session.completed', { id: 'cs_test_sub' }, 'evt_sub_checkout', 10)).status).toBe(200);
    expect((await send('checkout.session.completed', { id: 'cs_test_sub' }, 'evt_sub_checkout', 10)).status).toBe(200);
    let record = await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_monthly`).get();
    expect(record.get('lifecycleStatus')).toBe('active');
    price = 'price_yearly';
    expect((await send('customer.subscription.updated', { id: 'sub_fixture' }, 'evt_sub_change', 20)).status).toBe(200);
    record = await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_monthly`).get();
    expect(record.get('lifecycleStatus')).toBe('expired');
    expect((await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_yearly`).get()).get('lifecycleStatus')).toBe('active');
    expect((await send('charge.refunded', { id: 'ch_sub' }, 'evt_sub_refund', 23)).status).toBe(200);
    expect((await db.doc('paymentReviewQueue/evt_sub_refund').get()).get('subscriptionIds')).toEqual(['sub_fixture']);
    subStatus = 'past_due';
    expect((await send('invoice.payment_failed', { id: 'in_fixture' }, 'evt_failed', 21)).status).toBe(200);
    expect((await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_yearly`).get()).get('lifecycleStatus')).toBe('active');
    subStatus = 'active';
    expect((await send('invoice.paid', { id: 'in_fixture' }, 'evt_renewed', 22)).status).toBe(200);
    expect((await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_yearly`).get()).get('lifecycleStatus')).toBe('active');
    subStatus = 'canceled';
    expect((await send('customer.subscription.deleted', { id: 'sub_fixture' }, 'evt_sub_cancel', 30)).status).toBe(200);
    expect((await send('customer.subscription.updated', { id: 'sub_fixture' }, 'evt_sub_old', 15)).status).toBe(200);
    expect((await db.doc(`users/${uid}/payments/stripe_sub_fixture_price_yearly`).get()).get('lifecycleStatus')).toBe('expired');
    expect((await db.doc(`users/${uid}/payments/manual`).get()).get('entitlementKind')).toBe('one_time');
    subStatus = 'active';
    await db.doc('paymentSubscriptions/sub_fixture').delete();
    await db.doc('users/legacy_subscription_user/payments/legacy_sub').set({
      courseId: course, entitlementKind: 'subscription', lifecycleStatus: 'expired',
      stripeSubscriptionId: 'sub_fixture', stripePriceId: 'price_yearly',
    });
    expect((await send('customer.subscription.updated', { id: 'sub_fixture' }, 'evt_legacy_sub', 31)).status).toBe(200);
    expect((await db.doc('users/legacy_subscription_user/payments/legacy_sub').get()).get('lifecycleStatus')).toBe('active');
    subStatus = 'canceled';
    expect((await send('customer.subscription.deleted', { id: 'sub_fixture' }, 'evt_legacy_cancel', 32, '/api/stripe/webhook')).status).toBe(200);
    expect((await db.doc('users/legacy_subscription_user/payments/legacy_sub').get()).get('lifecycleStatus')).toBe('expired');
    await db.doc('paymentCheckoutIntents/intent_once').set({ uid, customerId: customer, entries: [{ key: 'fighting:one-time', priceId: 'price_fighting', courseId: 'tO4MriPtFjmoksUbpXdQ', interval: null }] });
    expect((await send('checkout.session.completed', { id: 'cs_test_once' }, 'evt_once_pending', 39)).status).toBe(200);
    expect((await db.doc(`users/${uid}/payments/stripe_cs_test_once_price_fighting`).get()).exists).toBe(false);
    sessionPayment = 'paid';
    expect((await send('checkout.session.async_payment_succeeded', { id: 'cs_test_once' }, 'evt_once_checkout', 40)).status).toBe(200);
    refunded = 5000;
    expect((await send('charge.refunded', { id: 'ch_fixture' }, 'evt_partial_refund', 50)).status).toBe(200);
    expect((await db.doc('paymentReviewQueue/evt_partial_refund').get()).get('kind')).toBe('partial_refund');
    refunded = 10000;
    expect((await send('charge.refunded', { id: 'ch_fixture' }, 'evt_full_refund', 60)).status).toBe(200);
    expect((await db.doc('paymentReviewQueue/evt_full_refund').get()).get('status')).toBe('pending');
    expect((await db.doc(`users/${uid}/payments/stripe_cs_test_once_price_fighting`).get()).get('lifecycleStatus')).toBe('active');
    expect((await fetch('http://127.0.0.1:5176/api/stripe/v2/webhook', { method: 'POST', headers: { 'stripe-signature': 'bad' }, body: '{}' })).status).toBe(400);
    const client = initializeApp({ projectId: 'demo-path-to-pro-payments', apiKey: 'demo-key' }, 'payment-claim-client');
    const auth = getAuth(client); connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
    const claimant = (await createUserWithEmailAndPassword(auth, claimEmail, 'fixture-password')).user;
    const attempt = (bearer: string) => fetch('http://127.0.0.1:5176/api/payments/claim', { method: 'POST', headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: 'cs_test_claim' }) });
    expect((await attempt(await claimant.getIdToken())).status).toBe(409);
    await adminAuth(admin).updateUser(claimant.uid, { emailVerified: true });
    await claimant.reload();
    const token = await claimant.getIdToken(true);
    const claim = () => attempt(token);
    await db.doc('paymentClaimedSessions/cs_test_claim').delete();
    await db.doc('paymentCustomerOwners/cus_claim').delete();
    await db.doc('paymentIntents/pi_claim').delete();
    expect((await claim()).status).toBe(200);
    expect((await claim()).status).toBe(200);
    expect((await db.doc(`users/${claimant.uid}/payments/stripe_cs_test_claim_price_fighting`).get()).get('reconciliationStatus')).toBe('confirmed');
    const stranger = (await createUserWithEmailAndPassword(auth, `other-${Date.now()}@example.com`, 'fixture-password')).user;
    await adminAuth(admin).updateUser(stranger.uid, { emailVerified: true });
    await stranger.reload();
    expect((await attempt(await stranger.getIdToken(true))).status).toBe(409);
  } finally { await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve())); }
});

test('Firebase client cannot forge payments, claims, or locked trios', async () => {
  const app = initializeApp({ projectId: 'demo-path-to-pro-payments', apiKey: 'demo-key' }, 'payments-security-client');
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  const user = (await signInAnonymously(auth)).user;
  const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 18089);
  for (const path of [`users/${user.uid}/payments/forged`, 'unclaimed_purchases/forged@example.com', 'lockedTrios/forged', `trioMemberships/${user.uid}`, 'paymentClaimedSessions/forged']) {
    await expect(setDoc(doc(db, path), { uid: user.uid })).rejects.toMatchObject({ code: 'permission-denied' });
    if (!path.startsWith('users/')) await expect(getDoc(doc(db, path))).rejects.toMatchObject({ code: 'permission-denied' });
  }
});

test('three consenting players share access only while their trio stays locked', async () => {
  const admin = initializeAdmin({ projectId: 'demo-path-to-pro-payments' }, 'payment-trio-admin');
  const db = adminFirestore(admin);
  const users = await Promise.all([0, 1, 2].map(async index => {
    const app = initializeApp({ projectId: 'demo-path-to-pro-payments', apiKey: 'demo-key' }, `payment-trio-${index}`);
    const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
    return (await signInAnonymously(auth)).user;
  }));
  const courseId = 'bs64jytqsop75zzV5FKr';
  await db.doc(`courses/${courseId}`).set({ isPublic: true, sections: [{ lessons: [{ id: 'trio-paid', title: 'Private', type: 'text', isVisible: true, textBody: 'shared lesson' }] }] });
  await db.doc(`users/${users[0].uid}/payments/personal`).set({ courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' });
  const request = async (index: number, body: object) => fetch('http://127.0.0.1:5176/api/payments/trio', { method: 'POST', headers: { authorization: `Bearer ${await users[index].getIdToken()}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const lesson = async (index: number) => fetch('http://127.0.0.1:5176/api/masterclasses/beginner/lessons/trio-paid', { headers: { authorization: `Bearer ${await users[index].getIdToken()}` } });
  expect((await lesson(1)).status).toBe(403);
  const created = await request(0, { action: 'create' });
  expect(created.status).toBe(200);
  const { trioId } = await created.json() as { trioId: string };
  for (const index of [1, 2]) {
    expect((await request(0, { action: 'invite', trioId, memberId: users[index].uid })).status).toBe(200);
    expect((await request(index, { action: 'accept', trioId })).status).toBe(200);
  }
  expect((await lesson(1)).status).toBe(403);
  expect((await request(0, { action: 'lock', trioId })).status).toBe(200);
  expect((await lesson(1)).status).toBe(403);
  expect((await request(1, { action: 'confirm', trioId })).status).toBe(200);
  expect((await request(0, { action: 'confirm', trioId })).status).toBe(200);
  expect((await lesson(1)).status).toBe(403);
  expect((await request(2, { action: 'confirm', trioId })).status).toBe(200);
  expect((await lesson(1)).status).toBe(200);
  expect((await lesson(2)).status).toBe(200);
  expect((await request(1, { action: 'leave', trioId })).status).toBe(200);
  expect((await lesson(1)).status).toBe(403);
  expect((await lesson(2)).status).toBe(403);
  expect((await lesson(0)).status).toBe(200);
});
