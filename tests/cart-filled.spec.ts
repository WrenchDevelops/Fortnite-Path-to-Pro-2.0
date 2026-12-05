import { test, expect } from '@playwright/test';

const masterclass = {
  id: 'beginner',
  kind: 'masterclass',
  title: 'Beginner masterclass',
  seller: 'Deckzee',
  sellerAvatar: '/creators/deckzee.png',
  image: '/masterclasses/beginner.png',
  price: 15,
  checkoutUrl: null,
  rating: null,
};

const premium = {
  id: 'coaching',
  kind: 'premium',
  title: 'Basic season',
  seller: 'Deckzee',
  sellerAvatar: '/creators/deckzee.png',
  image: '/discover/masterclasses.png',
  price: 500,
  checkoutUrl: null,
  rating: { score: 4.8, count: 12 },
};

async function seed(page: import('@playwright/test').Page, lines: unknown[]) {
  await page.goto('/discover');
  await expect(page.getByRole('button', { name: 'Cart', exact: true })).toBeVisible();
  await page.evaluate((items) => {
    localStorage.setItem('path-to-pro-cart', JSON.stringify(items));
    window.dispatchEvent(new Event('path-to-pro-cart-change'));
  }, lines);
}

test('a masterclass or premium uses the seller cart', async ({ page }) => {
  await seed(page, [masterclass, premium]);
  await page.getByRole('button', { name: 'Cart, 2 items', exact: true }).click();
  const cart = page.locator('#cart-panel');
  await expect(cart.getByRole('heading', { name: 'Deckzee' })).toBeVisible();
  await expect(cart.locator('.cart-seller__score')).toHaveText('4.8');
  await expect(cart.locator('.cart-seller__count')).toHaveText('(12)');
  await expect(cart.locator('.cart-line__kind')).toHaveText(['Masterclass', 'Premium']);
  await expect(cart.locator('.cart-line__title')).toHaveText(['Beginner masterclass', 'Basic season']);
  await expect(cart.getByText('15.00 USD', { exact: true })).toBeVisible();
  await expect(cart.getByText('500.00 USD', { exact: true })).toBeVisible();
  await expect(cart.locator('.app-cart__total')).toHaveText(/Total\s*515\.00 USD/);
  await cart.getByRole('button', { name: 'Remove Beginner masterclass' }).click();
  await expect(cart.getByText('Beginner masterclass')).toBeHidden();
  await expect(cart.locator('.app-cart__total')).toHaveText(/Total\s*500\.00 USD/);
  await cart.getByRole('button', { name: 'Remove Basic season' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cart', exact: true })).toBeVisible();
});

test('explore products opens search with Masterclass selected', async ({ page }) => {
  await page.goto('/discover');
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  const cart = page.locator('#cart-panel');
  await cart.getByRole('button', { name: 'Explore products' }).click();
  const search = page.getByRole('dialog', { name: 'Search Path to Pro' });
  await expect(search.getByRole('combobox', { name: 'Search Path to Pro' })).toBeFocused();
  await expect(search.getByRole('tab', { name: 'Masterclass' })).toHaveAttribute('aria-selected', 'true');
});

test('add to cart opens a masterclass in the seller cart', async ({ page }) => {
  await page.goto('/beginner');
  const add = page.getByRole('button', { name: 'Add to cart' });
  await expect(add).toBeEnabled({ timeout: 15000 });
  await add.click();
  const cart = page.locator('#cart-panel');
  await expect(cart.getByRole('heading', { name: 'Cart' })).toBeVisible();
  await expect(cart.locator('.cart-line__kind')).toHaveText('Masterclass');
  await expect(cart.locator('.app-cart__pay')).toHaveText('Checkout');
  await expect(cart.locator('.cart-line__price')).toContainText('USD');
});

test('add to cart opens coaching as premium', async ({ page }) => {
  await page.goto('/coaching');
  await expect(page.getByRole('radio', { name: /Basic season/i })).toBeChecked();
  const add = page.getByRole('button', { name: 'Add to cart' });
  await expect(add).toBeEnabled({ timeout: 15000 });
  await add.click();
  const cart = page.locator('#cart-panel');
  await expect(cart.locator('.cart-line__kind')).toHaveText('Premium');
  await expect(cart.locator('.cart-line__title')).toHaveText('Basic season');
  await expect(cart.getByText('500.00 USD', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy now' })).toBeEnabled();
});

test('coaching can switch to advanced season in the cart', async ({ page }) => {
  await page.goto('/coaching');
  await page.locator('.mc-checkout__plan').filter({ hasText: 'Advanced season' }).click();
  await expect(page.getByRole('radio', { name: /Advanced season/i })).toBeChecked();
  const add = page.getByRole('button', { name: 'Add to cart' });
  await expect(add).toBeEnabled({ timeout: 15000 });
  await add.click();
  const cart = page.locator('#cart-panel');
  await expect(cart.locator('.cart-line__title')).toHaveText('Advanced season');
  await expect(cart.getByText('2500.00 USD', { exact: true }).first()).toBeVisible();
});
