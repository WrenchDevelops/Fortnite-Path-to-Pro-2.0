import { expect, test } from '@playwright/test';

test('the classroom opens a real course and keeps lesson navigation in the frame', async ({ page }, testInfo) => {
  await page.goto('/learn/advanced');
  await expect(page).toHaveURL(/\/learn\/advanced\/[A-Za-z0-9_-]+/, { timeout: 20_000 });
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  await expect(page.getByRole('heading', { name: 'This lesson is locked' })).toBeVisible();
  const rail = page.getByRole('navigation', { name: 'Course content' });

  if (testInfo.project.name === 'mobile-chromium') {
    await expect(rail).toHaveCount(0);
    await page.getByRole('button', { name: 'Show course content' }).click();
    await expect(rail).toBeVisible();
    await expect(rail.getByRole('progressbar', { name: 'Course progress' })).toBeVisible();
    await page.getByRole('button', { name: 'Close course content' }).click();
    await expect(rail).toHaveCount(0);
    return;
  }

  await expect(rail).toBeVisible();
  await expect(rail.getByRole('progressbar', { name: 'Course progress' })).toBeVisible();
  const current = (await title.textContent()) || '';
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  await expect(title).not.toHaveText(current);
  await expect(page).toHaveURL(/\/learn\/advanced\/[A-Za-z0-9_-]+/);
  await page.getByRole('button', { name: 'Hide course content' }).click();
  await expect(rail).toHaveCount(0);
  await page.getByRole('button', { name: 'Show course content' }).click();
  await expect(rail).toBeVisible();
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  const drawer = await page.locator('.app-cart').boundingBox();
  const frame = await page.locator('.app-page-frame').boundingBox();
  expect(drawer && frame && frame.x >= drawer.x + drawer.width - 1).toBeTruthy();
});
