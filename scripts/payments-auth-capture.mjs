import { chromium } from '@playwright/test';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { mkdir } from 'node:fs/promises';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:18089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:19099') throw new Error('This capture only runs with the isolated payment emulators.');
const admin = initializeApp({ projectId: 'demo-path-to-pro-payments' });
const user = await getAuth(admin).createUser({ email: `capture-${Date.now()}@example.com`, password: 'fixture-password' });
await getFirestore(admin).doc(`users/${user.uid}`).set({ email: user.email, username: 'CapturePlayer', displayName: 'Capture Player', onboardingComplete: true, websiteOnboardingComplete: true, ownerId: crypto.randomUUID() });
await mkdir('Screenshots/Payment Authenticated', { recursive: true });
const browser = await chromium.launch();
for (const [width, height] of [[1920, 1080], [1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('http://127.0.0.1:5176/login');
  await page.getByLabel('Email Address').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.waitForURL(url => !url.pathname.startsWith('/login'), { timeout: 30000 });
  const line = { id: 'beginner', kind: 'masterclass', title: 'Beginner masterclass', seller: 'Deckzee', sellerAvatar: null, image: '/creators/deckzee.png', price: 15, checkoutUrl: null, billing: 'monthly', rating: null };
  await page.evaluate(item => localStorage.setItem('path-to-pro-cart', JSON.stringify([item])), line);
  await page.route('**/api/checkout/quote', route => route.fulfill({ json: { items: [{ line, billing: 'monthly' }] } }));
  for (const [path, title, namePrefix] of [['/settings/memberships', 'Locked trios', 'memberships'], ['/checkout', 'Review order', 'checkout']]) {
    await page.goto(`http://127.0.0.1:5176${path}`);
    await page.getByRole('heading', { name: title }).waitFor();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `Screenshots/Payment Authenticated/${namePrefix}-${width}.png` });
    for (const name of ['Cart', 'Chat', 'Notifications']) {
    const button = page.getByRole('button', { name: new RegExp(`^${name}(,|$)`, 'i') }).first();
    if (!await button.isVisible()) { console.log(`${width} ${name}: unavailable`); continue; }
    await button.click();
    await page.waitForTimeout(800);
    if (namePrefix === 'memberships' && (await page.locator('.settings-nav').isVisible() || await page.locator('.settings-mobile').isVisible())) throw new Error(`${width} ${name}: settings navigation remained visible`);
    await page.screenshot({ path: `Screenshots/Payment Authenticated/${namePrefix}-${width}-${name.toLowerCase()}.png` });
    console.log(`${namePrefix} ${width} ${name}: opened`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    }
    console.log(`${namePrefix} ${width}: overflow=${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
  }
  await page.close();
}
await browser.close();
