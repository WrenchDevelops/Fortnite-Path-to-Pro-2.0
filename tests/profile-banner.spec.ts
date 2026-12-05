import { test, expect } from '@playwright/test';
import path from 'node:path';

test('profile banner can be uploaded, linked, and restored', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    if (!localStorage.getItem('path-to-pro-profile')) {
      localStorage.setItem('path-to-pro-profile', JSON.stringify({ username: 'Wrench', displayName: 'Wrench' }));
    }
  });
  await page.goto('/settings/about');

  const bannerFile = path.join(process.cwd(), 'public', 'profile-avatar-ring.png');
  await page.locator('.settings-banner input[type="file"]').setInputFiles(bannerFile);
  await page.getByRole('button', { name: 'Use banner' }).click();
  await expect.poll(() => page.evaluate(() => {
    const banner = JSON.parse(localStorage.getItem('path-to-pro-profile')!).banner || '';
    return banner.startsWith('data:image/');
  }), { timeout: 15_000 }).toBe(true);

  await page.goto('/settings/connected-accounts');
  const tracker = page.getByLabel('Fortnite Tracker profile URL');
  await tracker.fill('https://example.com/not-tracker');
  await expect(page.getByText('Enter a Fortnite Tracker link from fortnitetracker.com that includes /profile/.')).toBeVisible({ timeout: 5000 });

  await tracker.fill('https://fortnitetracker.com/profile/kbm/Wrench');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).trackerUrl), { timeout: 10_000 }).toBe('https://fortnitetracker.com/profile/kbm/Wrench');
  await expect(page.getByText('Fortnite Tracker connected.')).toBeVisible({ timeout: 5000 });

  await page.goto('/@wrench?preview=1');
  await expect(page.locator('.profile-hero')).toHaveCSS('background-image', /data:image\//);
  await expect(page.getByRole('link', { name: 'Fortnite Tracker profile (opens in a new tab)' })).toHaveAttribute('href', 'https://fortnitetracker.com/profile/kbm/Wrench');

  await page.goto('/settings/about');
  await page.getByRole('button', { name: 'Restore default' }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).banner || ''), { timeout: 15_000 }).toBe('');
  await page.goto('/@wrench?preview=1');
  await expect(page.locator('.profile-hero')).toHaveCSS('background-image', /assets\.fortnitepathtopro\.com\/banners\/profile-default-banner\.jpg/);
});
