import { expect, test } from '@playwright/test';

test('purchase button opens checkout with the selected masterclass', async ({ page }) => {
  await page.route('**/api/checkout/quote', async route => {
    const request = route.request().postDataJSON();
    const items = request.items.map((item: { slug: string; billing?: string }) => ({ line: { id: item.slug, title: 'Beginner masterclass', price: 15 }, billing: 'monthly' }));
    await route.fulfill({ json: { items } });
  });
  await page.goto('/beginner');
  const buy = page.getByRole('button', { name: 'Subscribe now' });
  await expect(buy).toBeEnabled({ timeout: 15000 });
  await buy.click();
  await expect(page.getByRole('heading', { name: /heading to checkout/i })).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 10000 });
  await expect(page.getByRole('heading', { name: 'Beginner masterclass' })).toBeVisible();
  await expect(page.getByText('Masterclass · Monthly subscription')).toBeVisible();
});

test('yearly offer keeps its billing selection at checkout', async ({ page }) => {
  await page.route('**/api/checkout/quote', async route => {
    const request = route.request().postDataJSON();
    if (!request.items.length) { await route.fulfill({ json: { items: [] } }); return; }
    expect(request.items[0].billing).toBe('yearly');
    await route.fulfill({ json: { items: [{ line: { id: 'beginner', title: 'Beginner masterclass', price: 150 }, billing: 'yearly' }] } });
  });
  await page.goto('/beginner');
  await page.locator('label.mc-checkout__plan').filter({ hasText: 'Yearly' }).click();
  await page.getByRole('button', { name: 'Subscribe now' }).click();
  await expect(page.getByRole('heading', { name: /heading to checkout/i })).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 10000 });
  await expect(page.getByText('Masterclass · Yearly subscription')).toBeVisible();
  await expect(page.getByText('Renews at 150.00 USD / year')).toBeVisible();
});
