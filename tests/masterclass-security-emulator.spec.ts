import { test, expect } from '@playwright/test';
import { initializeApp as initializeAdmin } from 'firebase-admin/app';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';

test.skip(process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099', 'Requires isolated Firebase emulators');

test('raw paid courses, captions, and search index are inaccessible to clients', async () => {
  const admin = initializeAdmin({ projectId: 'demo-path-to-pro' }, 'security-test');
  const database = adminFirestore(admin);
  await Promise.all([
    database.doc('courses/security-test').set({ isPublic: true, sections: [{ lessons: [{ textBody: 'private lesson', videoUrl: 'private video' }] }] }),
    database.doc('videoCaptions/security-test').set({ polishedSegments: [{ text: 'private transcript' }] }),
    database.doc('masterclassSearchSegments/security-test').set({ content: 'private search text' }),
  ]);
  const app = initializeApp({ projectId: 'demo-path-to-pro', apiKey: 'demo-key' }, 'security-client');
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8089);
  for (const path of ['courses/security-test', 'videoCaptions/security-test', 'masterclassSearchSegments/security-test']) {
    await expect(getDoc(doc(db, path))).rejects.toMatchObject({ code: 'permission-denied' });
  }
  const signed = await signInAnonymously(auth);
  for (const path of ['courses/security-test', 'videoCaptions/security-test', 'masterclassSearchSegments/security-test']) {
    await expect(getDoc(doc(db, path))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(setDoc(doc(db, path), { forged: true })).rejects.toMatchObject({ code: 'permission-denied' });
  }
  await expect(setDoc(doc(db, `users/${signed.user.uid}/payments/forged`), {
    courseId: 'bs64jytqsop75zzV5FKr',
    entitlementKind: 'one_time',
    reconciliationStatus: 'confirmed',
  })).rejects.toMatchObject({ code: 'permission-denied' });
  // Profile documents are server-owned so clients cannot bypass PR cooldown or Trio Finder gates.
  await expect(setDoc(doc(db, `users/${signed.user.uid}`), {
    powerRanking: '99,000',
    powerRankingUpdatedAt: null,
    trackerUrl: 'https://evil.example/profile/kbm/forged',
    discoverable: true,
    searchPublic: true,
    searchHidden: false,
    onboardingComplete: true,
  })).rejects.toMatchObject({ code: 'permission-denied' });
  await expect(setDoc(doc(db, `users/${signed.user.uid}/course_progress/security-test`), {
    courseId: 'security-test',
    lastLessonId: 'preview',
  })).resolves.toBeUndefined();
});

test('lesson delivery applies purchases, subscriptions, trio access and revocation', async () => {
  const { getApps } = await import('firebase-admin/app');
  const admin = getApps().find(app => app.name === 'security-test') || initializeAdmin({ projectId: 'demo-path-to-pro' }, 'security-test');
  const database = adminFirestore(admin);
  const courseId = 'bs64jytqsop75zzV5FKr';
  await database.doc(`courses/${courseId}`).set({ isPublic: true, title: 'Test course', description: 'Public course description', sections: [{ title: 'Curriculum', lessons: [{ id: 'paid', title: 'Paid lesson', type: 'text', isVisible: true, textBody: 'private lesson', captionVideoId: 'security-test' }, { id: 'preview', title: 'Free preview', type: 'text', isVisible: true, isFreePreview: true, textBody: 'public preview' }] }] });
  await database.doc('videoCaptions/security-test').set({ captionStatus: 'ready', polishedSegments: [{ start: 10, end: 15, text: 'private transcript' }] });
  const app = initializeApp({ projectId: 'demo-path-to-pro', apiKey: 'demo-key' }, 'delivery-client');
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const signed = await signInAnonymously(auth);
  const token = await signed.user.getIdToken();
  const base = 'http://127.0.0.1:5176/api/masterclasses/beginner/lessons';
  const get = (id: string, authenticated = true) => fetch(`${base}/${id}`, { headers: authenticated ? { authorization: `Bearer ${token}` } : {} });
  expect((await get('paid', false)).status).toBe(401);
  const denied = await get('paid');
  expect(denied.status).toBe(403);
  expect(await denied.text()).not.toContain('private lesson');
  const catalog = await (await fetch('http://127.0.0.1:5176/beginner')).text();
  expect(catalog).toContain('Public course description');
  expect(catalog).toContain('Paid lesson');
  expect(catalog).not.toContain('private lesson');
  expect((await get('preview', false)).status).toBe(200);
  const payment = database.doc(`users/${signed.user.uid}/payments/security-test`);
  for (const entitlement of [
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' },
    { courseId, lifecycleStatus: 'active', stripeSubscriptionId: 'subscription' },
    { courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed', roomType: 'trio' },
  ]) {
    await payment.set(entitlement);
    const response = await get('paid');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.body).toBe('private lesson');
    expect(body.transcript.cues[0].text).toBe('private transcript');
  }
  await payment.set({ courseId, lifecycleStatus: 'revoked', stripeSubscriptionId: 'subscription' });
  expect((await get('paid')).status).toBe(403);
});
