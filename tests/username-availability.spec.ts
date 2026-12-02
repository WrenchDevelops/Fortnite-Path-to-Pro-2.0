import { test, expect } from '@playwright/test';
import nextEnv from '@next/env';
import { advanceOnboarding } from './onboarding-helpers';
nextEnv.loadEnvConfig(process.cwd());

test('checks the name while typing and prevents continuing with a taken name', async ({ page }) => {
  await page.route('**/api/profile-username?*', async route => {
    const name = new URL(route.request().url()).searchParams.get('username');
    await route.fulfill({ json: { available: name?.toLowerCase() !== 'takenname' } });
  });
  await page.goto('/onboarding');
  const name = page.getByLabel('Username');
  await name.fill('TakenName');
  await expect(page.getByRole('status')).toHaveText('This username is already taken.');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
  await name.fill('NewPlayer');
  await expect(page.getByRole('status')).toHaveText('Username available.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Profile picture' })).toBeVisible();
});

test('returns to username when a name is claimed before onboarding finishes', async ({ page }) => {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  test.skip(!key, 'Firebase web configuration is required');
  await page.route('**/api/profile-username*', route => route.request().method() === 'GET' ? route.fulfill({ json: { available: true } }) : route.fulfill({ status: 409, json: { ok: false, reason: 'taken' } }));
  await page.goto('/login');
  await page.evaluate(async storageKey => {
    const request = indexedDB.open('firebaseLocalStorageDb', 1);
    await new Promise<void>((resolve, reject) => { request.onupgradeneeded = () => request.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' }); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); });
    const db = request.result; const tx = db.transaction('firebaseLocalStorage', 'readwrite');
    tx.objectStore('firebaseLocalStorage').put({ fbase_key: storageKey, value: { uid: 'test-user', emailVerified: false, isAnonymous: false, providerData: [], stsTokenManager: { accessToken: 'eyJhbGciOiJub25lIn0.eyJleHAiOjk5OTk5OTk5OTl9.signature', refreshToken: 'test', expirationTime: Date.now() + 3600000 } } });
    await new Promise<void>(resolve => { tx.oncomplete = () => resolve(); }); db.close();
  }, `firebase:authUser:${key}:path-to-pro-web`);
  await page.goto('/onboarding');
  await page.getByLabel('Username').fill('RacingPlayer');
  await page.getByRole('button', { name: 'Continue' }).click();
  await advanceOnboarding(page);
  await expect(page.getByLabel('Username')).toHaveValue('RacingPlayer');
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
});

test('ignores old responses and does not advance when availability is unavailable', async ({ page }) => {
  await page.route('**/api/profile-username?*', async route => {
    const name = new URL(route.request().url()).searchParams.get('username');
    if (name === 'SlowName') await new Promise(resolve => setTimeout(resolve, 800));
    if (name === 'Offline') return route.fulfill({ status: 503, json: { available: false } }).catch(() => {});
    return route.fulfill({ json: { available: name !== 'SlowName' } }).catch(() => {});
  });
  await page.goto('/onboarding');
  const name = page.getByLabel('Username');
  await name.fill('SlowName');
  await expect(page.getByRole('status')).toHaveText('Checking availability…');
  await page.waitForTimeout(400);
  await name.fill('FastName');
  await expect(page.getByRole('status')).toHaveText('Username available.');
  await page.waitForTimeout(800);
  await expect(page.getByRole('status')).toHaveText('Username available.');
  await name.fill('Offline');
  await expect(page.getByRole('status')).toHaveText('Could not check availability. Try again.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
});
