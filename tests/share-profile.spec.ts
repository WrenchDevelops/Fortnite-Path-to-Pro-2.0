import { test, expect } from '@playwright/test';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());

test('share dialog preserves focus and explains when a local profile is not signed in', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({ username: 'Wrench', displayName: 'Wrench', region: 'Europe — EU', mainRole: 'IGL', strongSuit: 'Aim' })));
  await page.goto('/@Wrench?preview=1');
  const trigger = page.getByRole('button', { name: 'Share profile' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Share profile' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Public profile link')).toHaveValue('https://path-to-pro-six.vercel.app/@wrench');
  await expect(dialog.getByText('Discord')).toBeVisible();
  await expect(dialog.getByText('Other platforms')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('a signed-in player can copy the public profile link', async ({ page, context }) => {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  test.skip(!key, 'Firebase web configuration is required');
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => { (window as Window & { sharedUrl?: string }).sharedUrl = data.url; } }); });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/api/account', route => route.fulfill({ json: { username: 'Wrench', displayName: 'Wrench', onboardingComplete: true } }));
  await page.route('**/profile/wrench', route => route.fulfill({ status: 200, contentType: 'text/html', body: 'Profile' }));
  await page.goto('/discover');
  await page.evaluate(async key => {
    const request = indexedDB.open('firebaseLocalStorageDb', 1);
    await new Promise<void>((resolve, reject) => { request.onupgradeneeded = () => request.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); });
    const db = request.result; const tx = db.transaction('firebaseLocalStorage', 'readwrite');
    tx.objectStore('firebaseLocalStorage').put({ fbase_key: key, value: { uid: 'test-user', emailVerified: false, isAnonymous: false, providerData: [], stsTokenManager: { accessToken: 'test', refreshToken: 'test', expirationTime: Date.now() + 3600000 } } });
    await new Promise<void>(resolve => { tx.oncomplete = () => resolve(); }); db.close();
    localStorage.setItem('path-to-pro-profile', JSON.stringify({ username: 'Wrench', displayName: 'Wrench' }));
  }, `firebase:authUser:${key}:path-to-pro-web`);
  await page.goto('/@Wrench?preview=1');
  await page.getByRole('button', { name: 'Share profile' }).click();
  const copy = page.getByRole('button', { name: 'Copy link' });
  await expect(copy).toBeEnabled();
  await copy.click();
  await expect(page.getByRole('status')).toContainText('Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://path-to-pro-six.vercel.app/@wrench');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  expect(await page.evaluate(() => (window as Window & { sharedUrl?: string }).sharedUrl)).toBe('https://path-to-pro-six.vercel.app/@wrench');
});

test('invalid public profile handles return a safe not found state', async ({ request }) => {
  const response = await request.get('/profile/not-valid!');
  expect(response.status()).toBe(404);
  const html = await response.text();
  expect(html).toContain('Profile unavailable');
  expect(html).not.toContain('discord:component-embed');
});

test('a real public profile serves Discord, Open Graph and PNG metadata without account identifiers', async ({ request }) => {
  const username = process.env.PROFILE_SHARING_TEST_USERNAME;
  test.skip(!username, 'Set PROFILE_SHARING_TEST_USERNAME to a completed account for the Firestore integration check');
  const response = await request.get(`/@${encodeURIComponent(username!)}`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  const head = html.split('</head>')[0];
  const linked = head.match(/<link[^>]*rel="discord:component-embed"[^>]*href="([^"]+)"/)?.[1];
  expect(linked).toBeTruthy();
  const payload = await request.get(new URL(linked!).pathname);
  expect(payload.status()).toBe(200);
  const json = await payload.text();
  expect(Buffer.byteLength(json)).toBeLessThanOrEqual(3000);
  const embed = JSON.parse(json);
  expect(embed.component.type).toBe(17);
  expect(embed.component.components.map((component: { type: number }) => component.type)).toEqual([9, 14, 1]);
  expect(embed.component.components[2].components[0]).toMatchObject({ type: 2, style: 5, label: 'View Profile' });
  expect(embed.component.components[2].components[0].url).toBe(`https://path-to-pro-six.vercel.app/@${username!.toLowerCase()}`);
  expect(html).toContain('property="og:image:width" content="1200"');
  expect(html).toContain('property="og:image:height" content="630"');
  expect(html).not.toMatch(/\/profiles\/|Birth year|ownerId/i);
  const image = await request.get(`/profile/${encodeURIComponent(username!)}/image`);
  expect(image.status()).toBe(200);
  const png = await image.body();
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);
});

test('public profiles use the product shell and reveal details in a dialog', async ({ page }) => {
  const username = process.env.PROFILE_SHARING_TEST_USERNAME;
  test.skip(!username, 'Set PROFILE_SHARING_TEST_USERNAME to a completed account for the Firestore integration check');
  await page.goto(`/@${encodeURIComponent(username!)}`);
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Personal profile' })).toBeVisible();
  await expect(page.getByText('Birth year')).toHaveCount(0);
  const more = page.getByRole('button', { name: 'More details' });
  await more.click();
  const dialog = page.getByRole('dialog', { name: 'Personal profile' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Birth year')).toHaveCount(0);
  await expect(dialog.getByText('Daily playtime')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(more).toBeFocused();
  await page.getByRole('button', { name: 'Share profile' }).click();
  await expect(page.getByRole('dialog', { name: 'Share profile' }).getByRole('button', { name: 'Copy link' })).toBeEnabled();
});
