import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch();
await mkdir('Screenshots/Payment Integration', { recursive: true });
for (const [width, height] of [[1920, 1080], [1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  const line = { id: 'beginner', kind: 'masterclass', title: 'Beginner masterclass', seller: 'Deckzee', sellerAvatar: null, image: '/creators/deckzee.png', price: 15, checkoutUrl: null, billing: 'monthly', rating: null };
  await page.addInitScript(item => localStorage.setItem('path-to-pro-cart', JSON.stringify([item])), line);
  await page.route('**/api/checkout/quote', route => route.fulfill({ json: { items: [{ line, billing: 'monthly' }] } }));
  for (const [route, name] of [['/checkout', 'checkout'], ['/settings/memberships', 'billing']]) {
    await page.goto(`http://127.0.0.1:5173${route}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `Screenshots/Payment Integration/${name}-${width}.png` });
    for (const drawer of ['Cart', 'Chat', 'Notifications']) {
      const button = page.getByRole('button', { name: new RegExp(`^${drawer}(,|$)`, 'i') }).first();
      if (!await button.isVisible()) continue;
      await button.click();
      await page.screenshot({ path: `Screenshots/Payment Integration/${name}-${width}-${drawer.toLowerCase()}.png` });
      await page.keyboard.press('Escape');
    }
    console.log(`${name} ${width}: overflow=${await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)}`);
  }
  await page.close();
}
await browser.close();
