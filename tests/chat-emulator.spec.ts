import { test, expect } from '@playwright/test';
import { initializeApp as initializeAdmin, getApps as adminApps } from 'firebase-admin/app';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp as initializeClient } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { addDoc, collection, connectFirestoreEmulator, getDocs, getFirestore } from 'firebase/firestore';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';

const base = process.env.CHAT_EMULATOR_BASE_URL || '';
const enabled = base === 'http://127.0.0.1:5176' && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8089' && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099';
test.skip(!enabled, 'Requires the isolated demo Firebase emulators and test server');

async function seedPlayers(prefix: string) {
  const admin = adminApps().find(app => app.name === 'chat-test') || initializeAdmin({ projectId: 'demo-path-to-pro' }, 'chat-test');
  const db = adminFirestore(admin), suffix = Date.now().toString().slice(-7);
  const people = [] as { username: string; uid: string; email: string; token: string }[];
  for (const letter of ['A', 'B', 'C']) {
    const username = `${prefix}${letter}${suffix}`, email = `${username.toLowerCase()}@example.test`;
    const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'Testpass123!', returnSecureToken: true }) });
    expect(response.ok).toBeTruthy();
    const user = await response.json() as { localId: string; idToken: string };
    const ownerId = randomUUID();
    await db.collection('users').doc(user.localId).set({ username, displayName: username, ownerId, onboardingComplete: true, websiteOnboardingComplete: true, region: 'Europe — EU', mainRole: 'IGL', strongSuit: 'Aim' });
    await db.collection('profile_usernames').doc(username.toLowerCase()).set({ username, ownerId });
    await db.collection('profile_username_owners').doc(ownerId).set({ username, revision: 1 });
    people.push({ username, uid: user.localId, email, token: user.idToken });
  }
  return { people, suffix };
}

test('two authenticated players request, accept, message and block with database permissions enforced', async ({ browser }) => {
  test.setTimeout(120000);
  const { people, suffix } = await seedPlayers('Player');
  const [a, b, outsider] = people;
  const api = async (who: typeof a, action: string, data: Record<string, unknown> = {}) => fetch(`${base}/api/chat`, { method: 'POST', headers: { Authorization: `Bearer ${who.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
  const contexts = await Promise.all([browser.newContext({ viewport: { width: 1440, height: 900 } }), browser.newContext({ viewport: { width: 390, height: 844 } })]);
  try {
    const [sender, recipient] = await Promise.all(contexts.map(context => context.newPage()));
    for (const [page, user] of [[sender, a], [recipient, b]] as const) {
      await page.goto(`${base}/login`);
      await page.getByLabel('Email Address').fill(user.email);
      await page.getByLabel('Password', { exact: true }).fill('Testpass123!');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.waitForURL('**/discover');
    }
    await sender.goto(`${base}/@${b.username.toLowerCase()}`);
    await sender.getByRole('button', { name: 'Request to chat' }).click();
    await expect(sender.getByText('Request pending')).toBeVisible();
    const statusResponse = await fetch(`${base}/api/chat?username=${b.username}`, { headers: { Authorization: `Bearer ${a.token}` } });
    const status = await statusResponse.json() as { requestId: string };
    expect((await api(a, 'request', { username: b.username })).status).toBe(409);
    expect((await api(a, 'send', { id: status.requestId, text: 'blocked before acceptance' })).status).toBe(403);
    expect((await api(outsider, 'accept', { id: status.requestId })).status).toBe(404);
    await recipient.getByRole('button', { name: /^Chat/ }).click();
    await recipient.getByRole('tab', { name: /Requests/ }).click();
    await expect(recipient.getByText('Wants to start a conversation with you.')).toBeVisible();
    await expect(recipient.getByRole('link', { name: 'View profile' })).toHaveAttribute('href', `/@${a.username.toLowerCase()}`);
    if (process.env.CHAT_CAPTURE === 'true') {
      await mkdir('Screenshots/Chat Inbox', { recursive: true });
      for (const [width, height] of [[390, 844], [1440, 900], [1920, 1080]]) {
        await recipient.setViewportSize({ width, height });
        await recipient.screenshot({ path: `Screenshots/Chat Inbox/requests-${width}.png`, animations: 'disabled' });
      }
      await recipient.getByRole('tab', { name: /Notifications/ }).click();
      await expect(recipient.getByText(/sent you a chat request/)).toBeVisible();
      await recipient.screenshot({ path: 'Screenshots/Chat Inbox/notifications-1920.png', animations: 'disabled' });
      await recipient.getByRole('tab', { name: /Requests/ }).click();
      await recipient.setViewportSize({ width: 390, height: 844 });
    }
    await recipient.getByRole('button', { name: 'Accept request' }).click();
    await expect(recipient.getByLabel('Write a message')).toBeVisible();
    await expect(sender.getByRole('button', { name: 'Open conversation' })).toBeVisible();
    await sender.getByRole('button', { name: 'Open conversation' }).click();
    await sender.getByLabel('Write a message').fill('Hello from the emulator');
    await sender.getByRole('button', { name: 'Send message' }).click();
    await expect(recipient.getByText('Hello from the emulator')).toBeVisible();
    await expect(sender.getByText(/Read/)).toBeVisible();
    if (process.env.CHAT_CAPTURE === 'true') {
      for (const [width, height] of [[390, 844], [1440, 900], [1920, 1080]]) {
        await recipient.setViewportSize({ width, height });
        await recipient.screenshot({ path: `Screenshots/Chat Inbox/conversation-${width}.png`, animations: 'disabled' });
      }
      await recipient.setViewportSize({ width: 390, height: 844 });
    }
    const client = initializeClient({ apiKey: 'demo-key', projectId: 'demo-path-to-pro' }, `outsider-${suffix}`);
    const auth = getAuth(client); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    await signInWithEmailAndPassword(auth, outsider.email, 'Testpass123!');
    const firestore = getFirestore(client); connectFirestoreEmulator(firestore, '127.0.0.1', 8089);
    await expect(getDocs(collection(firestore, 'conversations', status.requestId, 'messages'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(addDoc(collection(firestore, 'conversations', status.requestId, 'messages'), { text: 'forged' })).rejects.toMatchObject({ code: 'permission-denied' });
    const clientA = initializeClient({ apiKey: 'demo-key', projectId: 'demo-path-to-pro' }, `member-${suffix}`);
    const authA = getAuth(clientA); connectAuthEmulator(authA, 'http://127.0.0.1:9099', { disableWarnings: true });
    await signInWithEmailAndPassword(authA, a.email, 'Testpass123!');
    const firestoreA = getFirestore(clientA); connectFirestoreEmulator(firestoreA, '127.0.0.1', 8089);
    await expect(addDoc(collection(firestoreA, 'conversations', status.requestId, 'messages'), { text: 'forged' })).rejects.toMatchObject({ code: 'permission-denied' });
    // A read receipt for an older message must not clear a newer unread message.
    await recipient.getByRole('tab', { name: /Requests/ }).click();
    const first = await (await api(a, 'send', { id: status.requestId, text: 'Earlier unread' })).json() as { result: { id: string } };
    const second = await (await api(a, 'send', { id: status.requestId, text: 'Later unread' })).json() as { result: { id: string } };
    expect(second.result.id).toBeTruthy();
    const adminDb = adminFirestore(adminApps().find(app => app.name === 'chat-test')!);
    const msg = await adminDb.collection('conversations').doc(status.requestId).collection('messages').doc(first.result.id).get();
    expect((await api(b, 'read', { id: status.requestId, messageId: first.result.id, sequence: msg.get('sequence') })).status).toBe(200);
    expect((await adminDb.collection('communicationInboxes').doc(b.uid).collection('conversations').doc(status.requestId).get()).get('unread')).toBe(1);
    for (let index = 0; index < 27; index++) {
      expect((await api(a, 'send', { id: status.requestId, text: `History ${index}` })).status).toBe(200);
    }
    expect((await api(a, 'send', { id: status.requestId, text: 'Rate limited' })).status).toBe(429);
    await adminDb.collection('chatRateLimits').doc(`${a.uid}_messages`).set({ start: 0, count: 0 });
    expect((await api(a, 'send', { id: status.requestId, text: 'Latest history message' })).status).toBe(200);
    expect((await api(a, 'report', { id: status.requestId, reason: 'Test report in emulator', category: 'spam' })).status).toBe(200);
    expect((await api(a, 'report', { id: status.requestId, reason: 'Claimed PR does not match tracker', category: 'inaccurate_pr' })).status).toBe(400);
    expect((await api(a, 'report', { id: status.requestId, reason: 'Claimed PR does not match tracker', category: 'inaccurate_pr', evidenceUrl: 'https://fortnitetracker.com/profile/kbm/example-player' })).status).toBe(200);
    await recipient.getByRole('tab', { name: /Messages/ }).click();
    await recipient.getByRole('button', { name: new RegExp(a.username) }).click();
    await recipient.getByRole('button', { name: 'Load older messages' }).click();
    await expect(recipient.getByText('Hello from the emulator')).toBeAttached();
    await recipient.getByRole('button', { name: 'Block player' }).click();
    await recipient.getByRole('dialog').getByRole('button', { name: 'Block player' }).click();
    await expect(recipient.getByRole('dialog')).toBeHidden();
    expect((await api(a, 'send', { id: status.requestId, text: 'blocked' })).status).toBe(403);
    expect((await api(a, 'request', { username: b.username })).status).toBe(403);
  } finally { await Promise.all(contexts.map(context => context.close())); }
});

test('request conflicts, cancellation and decline are atomic', async () => {
  const { people: [a, b, c] } = await seedPlayers('Lifecycle');
  const api = async (who: typeof a, action: string, data: Record<string, unknown> = {}) => fetch(`${base}/api/chat`, { method: 'POST', headers: { Authorization: `Bearer ${who.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
  expect((await api(a, 'request', { username: a.username })).status).toBe(400);
  const attempts = await Promise.all([api(a, 'request', { username: b.username }), api(a, 'request', { username: b.username })]);
  expect(attempts.map(response => response.status).sort()).toEqual([200, 409]);
  const accepted = await attempts.find(response => response.status === 200)!.json() as { result: { id: string } };
  expect((await api(b, 'cancel', { id: accepted.result.id })).status).toBe(404);
  expect((await api(a, 'cancel', { id: accepted.result.id })).status).toBe(200);
  expect((await api(a, 'cancel', { id: accepted.result.id })).status).toBe(409);
  const second = await (await api(a, 'request', { username: c.username })).json() as { result: { id: string } };
  expect((await api(c, 'decline', { id: second.result.id })).status).toBe(200);
  expect((await api(c, 'accept', { id: second.result.id })).status).toBe(409);
});
