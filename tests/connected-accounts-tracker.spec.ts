import { test, expect } from '@playwright/test';

test('Fortnite Tracker URL validates then autosaves on Connected accounts', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('path-to-pro-profile')) {
      localStorage.setItem('path-to-pro-profile', JSON.stringify({ username: 'Wrench', displayName: 'Wrench' }));
    }
  });
  await page.goto('/settings/connected-accounts');

  const tracker = page.getByLabel('Fortnite Tracker profile URL');
  await expect(tracker).toBeVisible();
  await tracker.fill('https://example.com/not-tracker');
  await expect(page.getByText('Enter a Fortnite Tracker link from fortnitetracker.com that includes /profile/.')).toBeVisible({ timeout: 5000 });

  await tracker.fill('https://www.fortnitetracker.com/profile/kbm/Wrench?utm=test');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).trackerUrl), { timeout: 10_000 }).toBe('https://fortnitetracker.com/profile/kbm/Wrench');
  await expect(page.getByText('Connected').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Disconnect' })).toBeVisible();
  await expect(tracker).toHaveValue('https://fortnitetracker.com/profile/kbm/Wrench');

  await page.goto('/@wrench?preview=1');
  await expect(page.getByRole('link', { name: 'Fortnite Tracker profile (opens in a new tab)' })).toHaveAttribute('href', 'https://fortnitetracker.com/profile/kbm/Wrench');
});
