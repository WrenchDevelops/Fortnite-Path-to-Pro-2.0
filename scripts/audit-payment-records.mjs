// Read-only, aggregate audit. Run with the intended Firebase project's credentials.
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp({ credential: applicationDefault(), projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
const db = getFirestore();
const courseIds = ['bs64jytqsop75zzV5FKr', 'YptLrG7dRXf5As19GEks', 'P2HYKXsPngTDxPyidPzs', 'tO4MriPtFjmoksUbpXdQ'];
const counts = (values) => Object.fromEntries([...values.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map())].sort());
try {
  const [courses, payments, roots] = await Promise.all([
    db.getAll(...courseIds.map((id) => db.doc(`courses/${id}`)), { fieldMask: ['title', 'monthlyPriceId', 'yearlyPriceId', 'priceId', 'stripePriceId', 'isOneTime', 'pricingModel'] }),
    db.collectionGroup('payments').select('courseId', 'productId', 'stableProductId', 'entitlementKind', 'reconciliationStatus', 'lifecycleStatus', 'roomType', 'stripeSubscriptionId').get(),
    db.listCollections(),
  ]);
  const records = payments.docs.map((doc) => doc.data());
  console.log(JSON.stringify({
    courses: courses.map((doc) => ({ id: doc.id, ...doc.data() })),
    payments: { count: records.length, lifecycle: counts(records.map((r) => r.lifecycleStatus || '(missing)')), kind: counts(records.map((r) => r.entitlementKind || '(missing)')), reconciliation: counts(records.map((r) => r.reconciliationStatus || '(missing)')), room: counts(records.map((r) => r.roomType || '(missing)')), withSubscription: records.filter((r) => r.stripeSubscriptionId).length },
    relevantCollections: roots.map((c) => c.id).filter((id) => /trio|room|purchase|payment|stripe/i.test(id)),
  }, null, 2));
} catch (error) {
  console.error('Audit failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
}
