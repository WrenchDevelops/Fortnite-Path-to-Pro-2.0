import { test, expect } from '@playwright/test';
import { advanceOnboarding } from './onboarding-helpers';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/profile-username?*', route => route.fulfill({ json: { available: true } }));
});

test('year wheel advances one year per wheel gesture and supports mouse dragging', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Mouse and wheel behavior is tested on desktop.');
  await page.goto('/onboarding');
  await page.getByLabel('Username').fill('WheelPlayer');
  await page.getByRole('button', { name: 'Continue' }).click();
  await advanceOnboarding(page, 'What year were you born?');
  await expect(page.getByRole('heading', { name: 'What year were you born?' })).toBeVisible();
  const wheel = page.getByRole('listbox', { name: 'Birth year' });
  await expect(wheel).toBeVisible();
  // Wait out the step transition so the wheel is not mid-animation.
  await expect.poll(async () => {
    const box = await wheel.boundingBox();
    return box && box.height > 100 ? 'ready' : 'busy';
  }).toBe('ready');
  await page.waitForTimeout(250);
  const start = await wheel.boundingBox();
  if (!start) throw new Error('Birth year wheel is not visible');
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.wheel(0, 300);
  await expect(wheel).toHaveAttribute('aria-activedescendant', 'year-1997');
  await page.waitForTimeout(400);
  await expect(wheel).toHaveAttribute('aria-activedescendant', 'year-1997');
  await page.mouse.wheel(0, 300);
  await expect(wheel).toHaveAttribute('aria-activedescendant', 'year-1998');
  await page.waitForTimeout(400);
  const box = await wheel.boundingBox();
  if (!box) throw new Error('Birth year wheel is not visible');
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x, y - 88, { steps: 8 }); await page.mouse.up();
  await expect(wheel).toHaveAttribute('aria-activedescendant', 'year-2000');
  await page.waitForTimeout(400);
  await expect(wheel).toHaveAttribute('aria-activedescendant', 'year-2000');
});
test('year wheel supports touch swiping', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'Touch behavior is tested on mobile.');
  await page.goto('/onboarding');
  await page.getByLabel('Username').fill('TouchPlayer');
  await page.getByRole('button', { name: 'Continue' }).click();
  await advanceOnboarding(page, 'What year were you born?');
  await expect(page.getByRole('heading', { name: 'What year were you born?' })).toBeVisible();
  const wheel = page.getByRole('listbox', { name: 'Birth year' });
  await expect(wheel).toBeVisible();
  await wheel.scrollIntoViewIfNeeded();
  const box = await wheel.boundingBox();
  if (!box) throw new Error('Birth year wheel is not visible');
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 18 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(wheel).toHaveAttribute('aria-activedescendant', /year-(199[7-9]|20(0\d|1[0-4]))/);
  await cdp.detach();
});
