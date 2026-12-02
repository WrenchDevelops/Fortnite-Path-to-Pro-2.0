import { test, expect } from '@playwright/test';

test('checkout shows an estimated fee and explains it without an empty discount row', async ({ page }) => {
  const line = { id: 'beginner', kind: 'masterclass', title: 'Beginner masterclass', seller: 'Deckzee', sellerAvatar: null, image: '/creators/deckzee.png', price: 15, checkoutUrl: null, rating: null };
  await page.addInitScript(item => localStorage.setItem('path-to-pro-cart', JSON.stringify([item])), line);
  await page.route('**/api/checkout/quote', route => route.fulfill({ json: { items: [{ line, billing: 'monthly' }] } }));
  await page.goto('/checkout');
  await expect(page.getByText('0.74 USD', { exact: true })).toBeVisible();
  await expect(page.getByText('15.74 USD')).toBeVisible();
  await expect(page.getByText('Taxes', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Discounts', { exact: true })).toHaveCount(0);
  const info = page.getByRole('button', { name: 'About estimated processing fees' });
  await info.focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(page.getByRole('tooltip')).toContainText('2.9% + $0.30');
  await expect(page.getByText('By using our services you accept our terms and privacy policy.')).toBeVisible();
});

