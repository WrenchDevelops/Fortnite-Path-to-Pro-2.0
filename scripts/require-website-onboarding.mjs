import env from '@next/env';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

env.loadEnvConfig(process.cwd());
const apply = process.argv.includes('--apply');
// An explicit production implementation requires review and is intentionally absent.
if (apply && (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== 'demo-path-to-pro')) {
  throw new Error('Writes are supported only against the isolated demo-path-to-pro emulators.');
}

const app = initializeApp({ credential: applicationDefault(), projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
const db = getFirestore(app);
const auth = getAuth(app);

/**
 * Existing Auth users must complete new-website onboarding once.
 * This only clears onboarding completion flags and public search visibility.
 * Profile fields, payments, and trio memberships are left untouched.
 */
let token;
let total = 0;
let alreadyPending = 0;
let proposed = 0;
let updated = 0;
let missingPr = 0;
let missingTracker = 0;

do {
  const page = await auth.listUsers(200, token);
  const refs = page.users.flatMap((user) => [db.doc(`users/${user.uid}`), db.doc(`accounts/${user.uid}`)]);
  const snapshots = refs.length ? await db.getAll(...refs) : [];
  let batch = db.batch();
  let batchSize = 0;

  for (let i = 0; i < page.users.length; i++) {
    const userDoc = snapshots[i * 2];
    const legacyDoc = snapshots[i * 2 + 1];
    const current = userDoc.data() || {};
    const legacy = legacyDoc.data() || {};
    const source = { ...legacy, ...current };
    total += 1;

    const hasPr = typeof source.powerRanking === 'string' && source.powerRanking.trim().length > 0;
    const hasTracker = typeof source.trackerUrl === 'string' && /fortnitetracker\.com\/profile\//i.test(source.trackerUrl);
    if (!hasPr) missingPr += 1;
    if (!hasTracker) missingTracker += 1;

    const userNeedsReset = current.websiteOnboardingComplete === true
      || current.onboardingComplete === true
      || current.searchPublic === true;
    const legacyNeedsReset = legacyDoc.exists && (legacy.onboardingComplete === true || legacy.websiteOnboardingComplete === true);

    if (!userNeedsReset && !legacyNeedsReset) {
      alreadyPending += 1;
      continue;
    }

    proposed += 1;
    if (!apply) continue;

    if (userDoc.exists || userNeedsReset) {
      // merge: never overwrite purchases, trios, or profile answers
      batch.set(userDoc.ref, {
        onboardingComplete: false,
        websiteOnboardingComplete: false,
        searchPublic: false,
        updatedAt: Date.now(),
      }, { merge: true });
      batchSize += 1;
    }
    if (legacyNeedsReset) {
      batch.set(legacyDoc.ref, {
        onboardingComplete: false,
        websiteOnboardingComplete: false,
        updatedAt: Date.now(),
      }, { merge: true });
      batchSize += 1;
    }

    if (batchSize >= 400) {
      await batch.commit();
      updated += batchSize;
      batch = db.batch();
      batchSize = 0;
    }
  }

  if (batchSize) {
    await batch.commit();
    updated += batchSize;
  }
  token = page.pageToken;
} while (token);

console.log(JSON.stringify({
  mode: apply ? 'emulator-write' : 'dry-run',
  total,
  alreadyPending,
  proposed,
  updated,
  missingPr,
  missingTracker,
}, null, 2));
