import { test, expect } from '@playwright/test';

test('cart checkout opens the order review', async ({ page }) => {
  const line = { id: 'beginner', kind: 'masterclass', title: 'Beginner masterclass', seller: 'Deckzee', sellerAvatar: null, image: '/creators/deckzee.png', price: 15, checkoutUrl: null, rating: null };
  await page.addInitScript(item => localStorage.setItem('path-to-pro-cart', JSON.stringify([item])), line);
  await page.route('**/api/checkout/quote', route => route.fulfill({ json: { items: [{ line, billing: 'monthly' }] } }));
  await page.goto('/discover');
  await page.getByRole('button', { name: 'Cart, 1 item' }).click();
  const started = Date.now();
  await page.locator('#cart-panel').getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByRole('heading', { name: /heading to checkout/i })).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 10000 });
  expect(Date.now() - started).toBeLessThan(5000);
  await expect(page.getByRole('heading', { name: 'Review order' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Beginner masterclass' })).toBeVisible();
});
