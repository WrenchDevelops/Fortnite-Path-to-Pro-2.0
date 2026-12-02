// Read-only inventory for reconciliation. Never writes, claims accounts, or revokes access.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (process.argv.includes('--apply')) throw new Error('This tool only supports dry runs.');
if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) throw new Error('Set the target Firebase project explicitly.');
initializeApp({ credential: applicationDefault(), projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
const db = getFirestore();
const snap = await db.collectionGroup('payments').select('entitlementKind', 'reconciliationStatus', 'lifecycleStatus', 'stripeSubscriptionId', 'stripePaymentIntentId', 'stripeCheckoutSessionId', 'roomType').get();
const summary = { total: snap.size, manualGrants: 0, legacyUnconfirmed: 0, subscriptionCandidates: 0, oneTimeCandidates: 0, otherReview: 0 };
for (const doc of snap.docs) {
  const record = doc.data();
  if (record.entitlementKind === 'manual_grant') summary.manualGrants++;
  if (!record.reconciliationStatus) summary.legacyUnconfirmed++;
  if (record.stripeSubscriptionId) summary.subscriptionCandidates++;
  else if (record.stripePaymentIntentId || record.stripeCheckoutSessionId) summary.oneTimeCandidates++;
  else summary.otherReview++;
}
console.log(JSON.stringify({ project: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, mode: 'read-only', summary, note: 'Candidates are not verified against Stripe. No access should be changed based on this report.' }, null, 2));
