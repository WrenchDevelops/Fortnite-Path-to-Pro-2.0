import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as clientApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';

test.skip(process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099', 'Requires isolated Firebase emulators and server on 5176');

test('semantic index sync, retrieval, entitlement and transcript privacy', async () => {
  test.setTimeout(90000);
  const db = getFirestore(initializeApp({ projectId: 'demo-path-to-pro' }, 'semantic-test'));
  const courseId = 'bs64jytqsop75zzV5FKr';
  const course = db.doc(`courses/${courseId}`);
  const caption = db.doc('videoCaptions/semantic-test');
  await course.set({ isPublic: true, title: 'Beginner', description: 'Competitive Fortnite training', sections: [{ title: 'Tournament strategy', lessons: [{ id: 'position', title: 'Late circles', isVisible: true, type: 'video', captionVideoId: 'semantic-test' }] }] });
  await caption.set({ captionStatus: 'ready', polishedSegments: [{ start: 37, end: 45, text: 'Plan your rotations and choose a strong position in the final zone.' }] });
  const run = () => execFileSync(process.execPath, ['scripts/sync-search-index.mjs'], { encoding: 'utf8', env: { ...process.env, NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-path-to-pro' } });
  expect(run()).toContain('updated');
  expect(run()).toContain('0 updated');
  const endpoint = 'http://127.0.0.1:5176/api/search?category=masterclass&q=' + encodeURIComponent('How should I move to safety at the end of a match?');
  const locked = await (await fetch(endpoint)).json();
  const hit = locked.groups[0].hits.find((item: { id: string }) => item.id === 'masterclass:beginner:position');
  expect(hit.href).toBe('/beginner');
  expect(hit.detail).toContain('Purchase to unlock');
  expect(JSON.stringify(locked)).not.toContain('Plan your rotations');
  const typo = await (await fetch('http://127.0.0.1:5176/api/search?category=masterclass&q=rotatons')).json();
  expect(typo.groups[0].hits.some((item: { id: string }) => item.id === 'masterclass:beginner:position')).toBe(true);
  const auth = getAuth(clientApp({ projectId: 'demo-path-to-pro', apiKey: 'demo-key' }, 'semantic-client'));
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const user = (await signInAnonymously(auth)).user;
  await db.doc(`users/${user.uid}/payments/semantic`).set({ courseId, entitlementKind: 'one_time', reconciliationStatus: 'confirmed' });
  const token = await user.getIdToken();
  const owned = await (await fetch(endpoint, { headers: { authorization: `Bearer ${token}` } })).json();
  const ownedHit = owned.groups[0].hits.find((item: { id: string }) => item.id === 'masterclass:beginner:position');
  expect(ownedHit.href).toBe('/learn/beginner/position?t=37');
  await db.doc(`users/${user.uid}/payments/semantic`).set({ courseId, lifecycleStatus: 'revoked', stripeSubscriptionId: 'sub' });
  const revoked = await (await fetch(endpoint, { headers: { authorization: `Bearer ${token}` } })).json();
  expect(revoked.groups[0].hits.find((item: { id: string }) => item.id === 'masterclass:beginner:position').href).toBe('/beginner');
  await caption.set({ captionStatus: 'ready', polishedSegments: [{ start: 42, end: 50, text: 'Plan your rotations and choose a strong position in the final zone.' }] });
  expect(run()).toContain('0 updated');
  const changed = await db.collection('masterclassSearchSegments').where('kind', '==', 'transcript').get();
  expect(changed.docs[0].get('timestamp')).toBe(42);
  await course.update({ isPublic: false });
  expect(run()).toContain('removed');
  expect((await db.collection('masterclassSearchSegments').get()).empty).toBe(true);
});

