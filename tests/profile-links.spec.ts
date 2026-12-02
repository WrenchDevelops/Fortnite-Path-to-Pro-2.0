import { test, expect } from '@playwright/test';

test('profile links can be added, limited, removed and shown on the profile', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('path-to-pro-profile')) localStorage.setItem('path-to-pro-profile', JSON.stringify({ username: 'Wrench', displayName: 'Wrench' })); });
  await page.goto('/settings/about');
  const url = page.getByLabel('Website URL');
  await url.fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Add link', exact: true }).click();
  await expect(page.getByText('Enter a valid URL starting with https:// or http://.')).toBeVisible();
  for (const link of ['https://youtube.com/@wrench', 'https://x.com/wrench', 'https://example.com/', 'https://twitch.tv/wrench']) {
    await url.fill(link);
    if (link.includes('youtube.com')) await url.press('Enter');
    else await page.getByRole('button', { name: 'Add link', exact: true }).click();
  }
  await expect(page.getByText('You’ve added all four links.')).toBeVisible();
  await expect(url).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).links?.length)).toBe(4);
  await page.reload();
  await expect(page.getByText('You’ve added all four links.')).toBeVisible();
  await page.getByRole('link', { name: 'View profile' }).click();
  const link = page.getByRole('link', { name: 'youtube.com (opens in a new tab)' });
  await expect(link).toHaveAttribute('href', 'https://youtube.com/@wrench');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.getByRole('link', { name: 'Add link' })).toHaveCount(0);
  await page.goto('/settings/about');
  await page.getByRole('button', { name: 'Remove link 2: x.com' }).click();
  await expect(page.getByLabel('Website URL')).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).links?.length)).toBe(3);
});
