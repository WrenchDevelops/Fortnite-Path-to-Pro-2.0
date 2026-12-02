import { test, expect } from '@playwright/test';

test('premium page presents $10 membership benefits without gating progression', async ({ page }) => {
  await page.goto('/premium');
  await expect(page.getByRole('heading', { name: 'Path to Pro Premium' })).toBeVisible();
  await expect(page.locator('.premium-hero__price')).toContainText('$10');
  await expect(page.locator('.premium-hero__price')).toContainText('/month');
  await expect(page.getByRole('heading', { name: 'What Premium adds' })).toBeVisible();
  await expect(page.getByText('10% off masterclasses').first()).toBeVisible();
  await expect(page.getByText('Premium badge').first()).toBeVisible();
  await expect(page.getByText(/never required to progress competitively/i)).toBeVisible();
  await expect(page.getByRole('radio', { name: /Monthly/i })).toBeChecked();
  await page.getByRole('radio', { name: /Yearly/i }).check();
  await expect(page.getByText('$96')).toBeVisible();
});

test('checkout applies premium masterclass discount when membership is in cart', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.getByRole('button', { name: 'Cart', exact: true })).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('path-to-pro-cart', JSON.stringify([
      {
        id: 'beginner',
        kind: 'masterclass',
        title: 'Beginner masterclass',
        seller: 'Deckzee',
        sellerAvatar: '/creators/deckzee.png',
        image: '/masterclasses/beginner.png',
        price: 15,
        checkoutUrl: null,
        billing: 'monthly',
        rating: null,
      },
      {
        id: 'premium-membership',
        kind: 'premium',
        title: 'Path to Pro Premium',
        seller: 'Path to Pro',
        sellerAvatar: null,
        image: '/discover/masterclasses.png',
        price: 10,
        checkoutUrl: null,
        billing: 'monthly',
        rating: null,
      },
    ]));
    window.dispatchEvent(new Event('path-to-pro-cart-change'));
  });
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Review order' })).toBeVisible();
  await expect(page.getByText('Premium 10% off').first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('13.50 USD').first()).toBeVisible();
  await expect(page.getByText('10% off masterclasses').first()).toBeVisible();
});
