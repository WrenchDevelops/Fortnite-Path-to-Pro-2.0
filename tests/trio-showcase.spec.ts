import { expect, test } from '@playwright/test';

test('trio showcase advances by click, not scroll', async ({ page }) => {
  await page.goto('/discover');
  const section = page.locator('.trio-showcase');
  const scroll = page.locator('.discover__scroll');

  await expect(section.getByRole('heading', { name: 'Set up your profile' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Set up profile' })).toHaveAttribute('href', '/settings/about');

  const before = await scroll.evaluate((el) => el.scrollTop);
  await scroll.evaluate((el) => {
    const target = el.querySelector('.trio-showcase') as HTMLElement;
    el.scrollTop = target.offsetTop + Math.min(240, Math.max(80, target.offsetHeight * 0.35));
  });
  await expect(section.getByRole('heading', { name: 'Set up your profile' })).toBeVisible();
  expect(await scroll.evaluate((el) => el.scrollTop)).not.toBe(before);

  await section.locator('.trio-showcase__select[aria-label="Show Find players showcase"]').click();
  await expect(section.getByRole('heading', { name: 'Find players' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Browse players' })).toHaveAttribute('href', '/players');

  await section.getByRole('button', { name: 'Show Build your trio showcase', pressed: false }).last().click();
  await expect(section.getByRole('heading', { name: 'Build your trio' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Open messages' })).toHaveAttribute('href', '/login');

  await section.getByRole('button', { name: 'Show Set up your profile showcase', pressed: false }).last().click();
  await expect(section.getByRole('heading', { name: 'Set up your profile' })).toBeVisible();
});
