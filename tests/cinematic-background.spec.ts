import { expect, test } from '@playwright/test';

test('discovery uses a static atmosphere and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/discover');
  await expect(page.getByRole('heading', {name: 'Your path to pro starts here.'})).toBeVisible();
  await expect(page.locator('.discover__atmosphere')).toBeVisible();
  await expect(page.locator('.discover-trailer__icon')).toHaveCSS('transition-duration', '0s, 0s');
  await expect(page.locator('.trio-showcase__card--active .trio-demo__graph-line')).toHaveCSS('animation-name', 'none');
});
