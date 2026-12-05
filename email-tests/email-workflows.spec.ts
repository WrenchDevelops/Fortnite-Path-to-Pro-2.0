import { createServer, type Server } from 'node:http';
import { test, expect } from '@playwright/test';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../src/lib/firebase-admin';
import { renderEmail, sendEmail } from '../src/lib/email/resend';
import { sendStripeEventEmail } from '../src/lib/email/stripe-events';
import { sendCoachingPackagePurchase } from '../src/lib/email/operational-events';
import { sendFinderAcceptedEmail, sendFinderInvitationEmail, sendTrioActionEmail } from '../src/lib/email/trio-events';
import { preferenceToken, syncResendContact, verifyPreferenceToken } from '../src/lib/email/resend';

const email = 'email-customer@example.invalid';
const uid = 'email-workflow-customer';
const inviteeUid = 'email-workflow-invitee';
const db = getFirestore(getFirebaseAdminApp());
const auth = getAuth(getFirebaseAdminApp());
let customerToken = '';
let stripeFixture: Server;

async function createUser(userId: string, userEmail: string, admin = false) {
  await auth.createUser({ uid: userId, email: userEmail, password: 'WorkflowTest123!' });
  if (admin) await auth.setCustomUserClaims(userId, { admin: true });
}

async function signIn(userEmail: string) {
  const response = await fetch('http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: userEmail, password: 'WorkflowTest123!', returnSecureToken: true }) });
  if (!response.ok) throw new Error(`Firebase emulator sign-in failed (${response.status}).`);
  return (await response.json() as { idToken: string }).idToken;
}

async function clearCollection(name: string) {
  const docs = await db.collection(name).get();
  const batch = db.batch();
  docs.docs.forEach(doc => batch.delete(doc.ref));
  if (!docs.empty) await batch.commit();
}

test.beforeAll(async () => {
  await createUser(uid, email);
  await createUser(inviteeUid, 'email-invitee@example.invalid');
  customerToken = await signIn(email);
  await db.collection('users').doc(uid).set({ displayName: 'Test Player' });
  stripeFixture = createServer((request, response) => {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    let payload: unknown;
    if (url.pathname === '/v1/checkout/sessions/cs_email') payload = { id: 'cs_email', object: 'checkout.session', payment_status: 'paid', client_reference_id: 'email_intent', customer_details: { email }, amount_total: 2500, currency: 'usd' };
    else if (url.pathname === '/v1/checkout/sessions/cs_email/line_items') payload = { object: 'list', has_more: false, data: [{ quantity: 1, price: { id: 'price_class' } }, { quantity: 1, price: { id: 'price_premium' } }] };
    else if (url.pathname === '/v1/invoices/in_renewal') payload = { id: 'in_renewal', object: 'invoice', billing_reason: 'subscription_cycle', amount_due: 1000, currency: 'usd', number: 'INV-100', customer_email: email, parent: { subscription_details: { subscription: 'sub_email' } } };
    else if (url.pathname === '/v1/invoices/in_failed') payload = { id: 'in_failed', object: 'invoice', amount_due: 1000, currency: 'usd', number: 'INV-101', customer_email: email, parent: { subscription_details: { subscription: 'sub_email' } } };
    else { response.writeHead(404, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: { message: `Unexpected Stripe fixture request ${url.pathname}` } })); return; }
    response.writeHead(200, { 'content-type': 'application/json' }); response.end(JSON.stringify(payload));
  });
  await new Promise<void>(resolve => stripeFixture.listen(5299, '127.0.0.1', resolve));
});

test.afterAll(async () => {
  await new Promise<void>(resolve => stripeFixture?.close(() => resolve()));
  await auth.deleteUser(uid).catch(() => undefined);
  await auth.deleteUser(inviteeUid).catch(() => undefined);
});

test('branded templates render for each requested workflow type', () => {
  const kinds = ['purchase', 'coaching', 'masterclass', 'premium', 'renewal', 'payment-failed', 'cancellation', 'account-created', 'trio-invitation', 'trio-accepted', 'announcement', 'deployment'] as const;
  for (const kind of kinds) {
    const { html, text } = renderEmail({ title: `${kind} update`, intro: 'Workflow fixture', kind });
    expect(html).toContain('PATH TO');
    expect(html).toContain('#FCD23E');
    expect(html).toContain(`${kind} update`);
    expect(text).toContain('Workflow fixture');
  }
});

test('Stripe purchase, renewal, failed-payment, and cancellation events stay dry-run', async () => {
  await clearCollection('emailDeliveries');
  await db.collection('paymentCheckoutIntents').doc('email_intent').set({ uid, customerId: 'cus_email', entries: [{ key: 'beginner:monthly', courseId: 'class-1' }, { key: 'premium:monthly', courseId: 'premium-membership' }] });
  await db.collection('paymentSubscriptions').doc('sub_email').set({ uid, customerId: 'cus_email' });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Network call blocked in email workflow tests.'); };
  try {
    await sendStripeEventEmail({ id: 'evt_purchase', type: 'checkout.session.completed', data: { object: { id: 'cs_email' } } } as never);
    await sendStripeEventEmail({ id: 'evt_purchase_async', type: 'checkout.session.async_payment_succeeded', data: { object: { id: 'cs_email' } } } as never);
    await sendStripeEventEmail({ id: 'evt_renewal', type: 'invoice.paid', data: { object: { id: 'in_renewal' } } } as never);
    await sendStripeEventEmail({ id: 'evt_renewal_second', type: 'invoice.payment_succeeded', data: { object: { id: 'in_renewal' } } } as never);
    await sendStripeEventEmail({ id: 'evt_failed', type: 'invoice.payment_failed', data: { object: { id: 'in_failed' } } } as never);
    await sendStripeEventEmail({ id: 'evt_cancelled', type: 'customer.subscription.deleted', data: { object: { id: 'sub_email' } } } as never);
    await sendStripeEventEmail({ id: 'evt_cancel_scheduled', type: 'customer.subscription.updated', data: { object: { id: 'sub_email', cancel_at_period_end: true }, previous_attributes: { cancel_at_period_end: false } } } as never);
  } finally { globalThis.fetch = originalFetch; }
  const sent = await db.collection('emailDeliveries').get();
  expect(sent.docs.length).toBe(8);
  expect(sent.docs.every(doc => doc.get('status') === 'dry_run')).toBe(true);
  expect((await db.collection('users').doc(uid).collection('payments').get()).docs).toHaveLength(0);
});

test('account, coaching, both Trio Finder invitation paths, and invitation acceptance are dry-run', async () => {
  await clearCollection('emailDeliveries');
  await db.collection('chatRequests').doc('request_trio_email').set({ kind: 'trio', sender: { uid, email, name: 'Test Player' }, recipient: { uid: inviteeUid, email: 'email-invitee@example.invalid', name: 'Invited Player' } });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Network call blocked in email workflow tests.'); };
  try {
    await sendEmail({ id: `account_created_${uid}`, to: email, uid, subject: 'Welcome to Path to Pro', content: { title: 'Welcome to Path to Pro', intro: 'Your account is ready. Build your player profile, explore Masterclasses, and find your next step.', action: { label: 'Continue setup', url: 'https://fortnitepathtopro.com/onboarding' }, kind: 'account-created' } });
    await sendCoachingPackagePurchase({ eventId: 'booking-1', customerEmail: email, customerName: 'Test Player', packageName: 'One hour coaching', amount: '$50.00', paymentReference: 'pi_test', customerUid: uid });
    await sendTrioActionEmail(uid, { action: 'invite', trioId: 'trio-1', invitedUid: inviteeUid, inviteCreatedAt: 10 });
    await sendTrioActionEmail(uid, { action: 'accept', trioId: 'trio-1', acceptedUid: inviteeUid, memberIds: [uid, inviteeUid], acceptedAt: 11 });
    await sendFinderInvitationEmail(uid, 'request_trio_email');
    await sendFinderAcceptedEmail('request_trio_email');
  } finally { globalThis.fetch = originalFetch; }
  const sent = await db.collection('emailDeliveries').get();
  expect(sent.docs.length).toBeGreaterThanOrEqual(7);
  expect(sent.docs.every(doc => ['dry_run', 'suppressed'].includes(String(doc.get('status'))))).toBe(true);
});

test('preference signatures are bound to the player and contact sync stays disabled in tests', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Network call blocked in email workflow tests.'); };
  try {
    const token = preferenceToken(uid, email);
    expect(verifyPreferenceToken(uid, email, token)).toBe(true);
    expect(verifyPreferenceToken(inviteeUid, email, token)).toBe(false);
    await syncResendContact(email, 'Test Player', { email: true, masterclassLessons: true, productAnnouncements: true });
  } finally { globalThis.fetch = originalFetch; }
});

test('delivery log dedupes, retries, and stores Resend failures without sending mail', async () => {
  await clearCollection('emailDeliveries');
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  process.env.RESEND_EMAILS_ENABLED = 'true';
  process.env.RESEND_TEST_MODE = 'false';
  let failure = true;
  globalThis.fetch = async (input, init) => {
    calls.push(String(new Headers(init?.headers).get('Idempotency-Key')));
    return failure ? new Response(JSON.stringify({ message: 'fixture failure' }), { status: 503 }) : new Response(JSON.stringify({ id: 're_fixture_sent' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    await expect(sendEmail({ id: 'retry_fixture', to: email, subject: 'Retry check', content: { title: 'Retry', intro: 'Fixture', kind: 'purchase' } })).rejects.toThrow('Resend delivery failed');
    failure = false;
    await sendEmail({ id: 'retry_fixture', to: email, subject: 'Retry check', content: { title: 'Retry', intro: 'Fixture', kind: 'purchase' } });
    await sendEmail({ id: 'retry_fixture', to: email, subject: 'Retry check', content: { title: 'Retry', intro: 'Fixture', kind: 'purchase' } });
  } finally {
    globalThis.fetch = originalFetch;
    process.env.RESEND_EMAILS_ENABLED = 'false';
    process.env.RESEND_TEST_MODE = 'true';
  }
  expect(calls).toEqual(['retry_fixture', 'retry_fixture']);
  const delivery = await db.collection('emailDeliveries').where('recipient', '==', email).get();
  expect(delivery.docs).toHaveLength(1);
  expect(delivery.docs[0].get('status')).toBe('delivered');
  expect(delivery.docs[0].get('attempts')).toBe(2);
});
