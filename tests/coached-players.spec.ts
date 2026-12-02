import { expect, test } from '@playwright/test';

test('coached players cycle from Higgs and pause on focus', async ({ page }) => {
  await page.goto('/discover');
  const group = page.locator('.discover-coached__group');
  await group.scrollIntoViewIfNeeded();
  const higgs = group.getByRole('link', { name: /Higgs/ });
  const next = group.getByRole('link', { name: /KalGamer/ });
  await expect(higgs).toHaveAttribute('data-active', 'true');
  await expect(next).toHaveAttribute('data-active', 'true', { timeout: 8000 });
  const focused = (page.viewportSize()?.width ?? 1280) < 600 ? next : higgs;
  await focused.focus();
  await expect(focused).toHaveAttribute('data-active', 'true');
  await page.waitForTimeout(4800);
  await expect(focused).toHaveAttribute('data-active', 'true');
});

test('reduced motion keeps Higgs visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/discover');
  const group = page.locator('.discover-coached__group');
  await group.scrollIntoViewIfNeeded();
  const higgs = group.getByRole('link', { name: /Higgs/ });
  await expect(higgs).toHaveAttribute('data-active', 'true');
  await page.waitForTimeout(4800);
  await expect(higgs).toHaveAttribute('data-active', 'true');
});
