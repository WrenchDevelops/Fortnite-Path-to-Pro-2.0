import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function toolkitPages(page: Page) {
  const navigation = page.getByRole('navigation', { name: 'Toolkit pages' });
  if (!(await navigation.isVisible())) await page.getByRole('button', { name: 'Toolkit pages' }).click();
  return navigation;
}

test('server renders the toolkit and preserves navigation and legacy links', async ({ page, request }) => {
  const response = await request.get('/design-system/navigation');
  expect(response.ok()).toBe(true);
  expect(await response.text()).toContain('Horizontal navigation specimen');

  await page.goto('/?view=example#navigation');
  await page.waitForURL(/\/design-system\/navigation\?view=example$/, { waitUntil: 'load' });
  await expect(page.getByRole('heading', { name: 'Navigation', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('Navigation | Path to Pro');

  const sidebar = await toolkitPages(page);
  await expect(sidebar.locator('[aria-current="page"]')).toHaveText('Navigation');
  await sidebar.getByRole('link', { name: 'Typography', exact: true }).click();
  await expect(page).toHaveURL(/\/design-system\/typography$/);
  await page.getByRole('link', { name: 'See button styles' }).click();
  await expect(page).toHaveURL(/\/design-system\/buttons$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Buttons', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Typography', level: 1 })).toBeVisible();
});

test('hydrates interactive specimens with accessible names and errors', async ({ page }) => {
  await page.goto('/design-system/form-controls');
  await page.waitForLoadState('networkidle');
  await page.getByRole('combobox', { name: 'Specimen state' }).click();
  await page.getByRole('option', { name: 'Error', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Text input' })).toHaveAccessibleDescription('Enter a name.');

  const password = page.getByLabel('Password input', { exact: true });
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('switch', { name: 'Enable reminders' }).click();
  await expect(page.getByRole('switch', { name: 'Enable reminders' })).toBeChecked();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('uses the compact navigation below 1024px and dismisses the page picker with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/design-system/form-controls');
  const sidebar = page.getByRole('navigation', { name: 'Toolkit pages' });
  const compact = page.getByRole('navigation', { name: 'Compact toolkit navigation' });
  await expect(sidebar).toBeVisible();
  await expect(compact).toBeHidden();

  await page.setViewportSize({ width: 1023, height: 900 });
  await expect(sidebar).toBeHidden();
  await expect(compact).toBeVisible();
  const picker = compact.getByRole('button', { name: 'Toolkit pages' });
  await picker.focus();
  await page.keyboard.press('Enter');
  await expect(sidebar.getByRole('link', { name: 'Form controls' })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(sidebar).toBeHidden();
  await expect(picker).toBeFocused();
});
