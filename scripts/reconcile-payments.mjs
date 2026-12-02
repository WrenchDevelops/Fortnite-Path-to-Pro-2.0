// Stripe-backed reconciliation report. This script is read-only, including in live mode.
// A report may contain Firebase UIDs and Stripe IDs: store it outside the repository.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import Stripe from 'stripe';
import { writeFile } from 'node:fs/promises';
import { classifyPayment } from './reconcile-logic.mjs';

if (process.argv.includes('--apply')) throw new Error('Applying changes is not supported.');
const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const key = process.env.STRIPE_RECONCILIATION_READ_KEY;
const outputIndex = process.argv.indexOf('--report');
const output = outputIndex < 0 ? null : process.argv[outputIndex + 1];
if (!project || !key || !/^[sr]k_(test|live)_/.test(key)) throw new Error('Set the Firebase project and a restricted Stripe read key.');
if (outputIndex >= 0 && !output) throw new Error('Supply an output path.');
initializeApp({ credential: applicationDefault(), projectId: project });
const db = getFirestore();
const stripe = new Stripe(key);
const snapshot = await db.collectionGroup('payments').get();
const report = [];
const stringId = value => typeof value === 'string' ? value : value?.id;
for (const doc of snapshot.docs) {
  const record = doc.data();
  const userRef = doc.ref.parent.parent;
  const uid = userRef?.parent.id === 'users' ? userRef.id : '';
  let evidence = null;
  if (record.entitlementKind !== 'manual_grant') {
    try {
      if (typeof record.stripeSubscriptionId === 'string' && record.stripeSubscriptionId.startsWith('sub_')) {
        const sub = await stripe.subscriptions.retrieve(record.stripeSubscriptionId);
        const customer = stringId(sub.customer);
        const mapping = customer ? await db.collection('paymentCustomerOwners').doc(customer).get() : null;
        const mappedUid = mapping?.get('uid');
        const metadataUid = sub.metadata?.purchaserUid;
        evidence = { type: 'subscription', status: sub.status, ownerUid: mappedUid || '', metadataUid: metadataUid || null, customerId: customer, stripeId: sub.id };
        if (mappedUid && metadataUid && mappedUid !== metadataUid) evidence.ownerUid = '';
      } else if (typeof record.stripePaymentIntentId === 'string' && record.stripePaymentIntentId.startsWith('pi_')) {
        const intent = await stripe.paymentIntents.retrieve(record.stripePaymentIntentId, { expand: ['latest_charge'] });
        const customer = stringId(intent.customer);
        const mapping = customer ? await db.collection('paymentCustomerOwners').doc(customer).get() : null;
        const mappedUid = mapping?.get('uid');
        const metadataUid = intent.metadata?.purchaserUid;
        const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
        evidence = { type: 'payment', status: intent.status, ownerUid: mappedUid || '', metadataUid: metadataUid || null, customerId: customer, stripeId: intent.id, refunded: charge?.amount_refunded || 0, disputed: Boolean(charge?.disputed) };
        if (!charge || (mappedUid && metadataUid && mappedUid !== metadataUid)) evidence.ownerUid = '';
      } else if (typeof record.stripeSessionId === 'string' && record.stripeSessionId.startsWith('cs_')) {
        const session = await stripe.checkout.sessions.retrieve(record.stripeSessionId);
        const customer = stringId(session.customer);
        const mapping = customer ? await db.collection('paymentCustomerOwners').doc(customer).get() : null;
        const mappedUid = mapping?.get('uid');
        const metadataUid = session.metadata?.purchaserUid;
        const paymentIntent = stringId(session.payment_intent);
        const payment = paymentIntent ? await stripe.paymentIntents.retrieve(paymentIntent, { expand: ['latest_charge'] }) : null;
        const charge = payment && typeof payment.latest_charge === 'object' ? payment.latest_charge : null;
        evidence = { type: 'payment', status: session.payment_status === 'paid' && session.status === 'complete' ? 'succeeded' : 'unpaid', ownerUid: mappedUid || '', metadataUid: metadataUid || null, customerId: customer, stripeId: session.id, refunded: charge?.amount_refunded || 0, disputed: Boolean(charge?.disputed) };
        if (!charge || (mappedUid && metadataUid && mappedUid !== metadataUid)) evidence.ownerUid = '';
      }
    } catch { evidence = { error: true }; }
  }
  report.push({ uid, paymentId: doc.id, ...classifyPayment(record, evidence, uid), evidence });
}
const counts = Object.create(null);
for (const row of report) counts[row.outcome] = (counts[row.outcome] || 0) + 1;
if (output) await writeFile(output, JSON.stringify({ project, generatedAt: new Date().toISOString(), mode: 'read-only', report }, null, 2), { flag: 'wx', mode: 0o600 });
console.log(JSON.stringify({ project, count: report.length, counts, reportWritten: Boolean(output), writes: 0 }, null, 2));
