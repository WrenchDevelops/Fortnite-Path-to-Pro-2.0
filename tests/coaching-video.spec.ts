import { expect, test } from '@playwright/test';

test('coaching page shows the supplied Deckzee video in its hero frame', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/embed/**', (route) =>
    route.fulfill({ body: '<title>Video preview</title>', contentType: 'text/html' }),
  );

  await page.goto('/coaching');

  const trailer = page.locator('.mc-trailer');
  const player = trailer.locator('iframe');
  await expect(trailer).toBeVisible();
  await expect(player).toHaveAttribute('title', 'Coaching trailer');
  await expect(player).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/XeW5mYlIaLA?rel=0');
});
