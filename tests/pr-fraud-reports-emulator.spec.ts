import { test, expect } from '@playwright/test';
import { initializeApp as initAdmin, getApps } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';

test.skip(
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089',
  'Requires isolated emulators',
);

test('administrators can confirm PR fraud and permanently restrict Trio Finder without touching payments', async () => {
  const app = getApps().find((item) => item.name === 'pr-fraud-tests') || initAdmin({ projectId: 'demo-path-to-pro' }, 'pr-fraud-tests');
  const auth = adminAuth(app);
  const db = getFirestore(app);
  const web = initializeApp({ apiKey: 'demo-key', projectId: 'demo-path-to-pro' }, `pr-fraud-client-${Date.now()}`);
  const client = getAuth(web);
  connectAuthEmulator(client, 'http://127.0.0.1:9099', { disableWarnings: true });
  const me = (await signInAnonymously(client)).user;
  const userToken = await me.getIdToken();
  const base = 'http://127.0.0.1:5176/api/admin/reports';

  expect((await fetch(base)).status).toBe(401);
  expect((await fetch(base, { headers: { authorization: `Bearer ${userToken}` } })).status).toBe(403);

  await auth.setCustomUserClaims(me.uid, { admin: true });
  const token = await me.getIdToken(true);
  const prefix = `prf${Date.now().toString().slice(-7)}`;
  const offenderUid = `${prefix}-offender`;
  const reporterUid = `${prefix}-reporter`;
  const reportId = `${prefix}-report`;

  await auth.createUser({ uid: offenderUid });
  await db.doc(`users/${offenderUid}`).set({
    username: `${prefix}_bad`,
    displayName: 'Bad PR',
    powerRanking: '50,000',
    trackerUrl: 'https://fortnitetracker.com/profile/kbm/BadPR',
    onboardingComplete: true,
    discoverable: true,
    lookingForTrio: true,
    profileVisibility: 'public',
    searchPublic: true,
    searchTokens: ['badpr'],
  });
  await db.doc(`users/${offenderUid}/payments/beginner`).set({
    productKey: 'beginner',
    status: 'paid',
    source: 'test',
  });
  await db.doc(`chatReports/${reportId}`).set({
    reporterId: reporterUid,
    reportedId: offenderUid,
    conversationId: 'a'.repeat(64),
    category: 'inaccurate_pr',
    reason: 'Tracker shows far lower PR than the profile claims.',
    evidenceKeys: [],
    evidenceUrl: 'https://fortnitetracker.com/profile/kbm/BadPR',
    status: 'open',
    createdAt: Date.now(),
  });

  const listed = await fetch(`${base}?status=open&category=inaccurate_pr`, { headers: { authorization: `Bearer ${token}` } });
  expect(listed.status).toBe(200);
  const body = await listed.json();
  expect(body.reports.some((report: { id: string }) => report.id === reportId)).toBe(true);

  const restricted = await fetch(base, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ id: reportId, action: 'restrict' }),
  });
  expect(restricted.status).toBe(200);

  const offender = await db.doc(`users/${offenderUid}`).get();
  expect(offender.get('searchHidden')).toBe(true);
  expect(offender.get('discoverable')).toBe(false);
  expect(offender.get('lookingForTrio')).toBe(false);
  expect(offender.get('searchPublic')).toBe(false);
  expect(offender.get('searchHiddenReason')).toBe('pr_fraud');

  const payment = await db.doc(`users/${offenderUid}/payments/beginner`).get();
  expect(payment.exists).toBe(true);
  expect(payment.get('status')).toBe('paid');

  const report = await db.doc(`chatReports/${reportId}`).get();
  expect(report.get('status')).toBe('resolved');
  expect(report.get('resolution')).toBe('trio_finder_restricted');
});
