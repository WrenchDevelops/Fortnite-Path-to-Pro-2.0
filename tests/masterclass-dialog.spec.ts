import { expect, test } from '@playwright/test';

test('masterclass links open their catalog pages with trailers and curriculum', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/embed/**', (route) => route.fulfill({ body: '<title>Trailer player</title>', contentType: 'text/html' }));

  for (const [name, slug] of [['Beginner', 'beginner'], ['Intermediate', 'intermediate'], ['Advanced', 'advanced'], ['Fighting', 'fighting']] as const) {
    await page.goto('/discover#masterclass-progression');
    const progression = page.getByRole('region', { name: 'Masterclass progression' });
    const card = progression.locator(`.progression-card--${slug}`);
    await card.getByRole('button').click();
    await card.getByRole('link', { name: 'Explore Masterclass' }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}$`));
    await expect(page.getByRole('heading', { name: new RegExp(name, 'i'), level: 1 })).toBeVisible();
    await expect(page.locator('.mc-trailer iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
    await expect(page.getByRole('heading', { name: 'What’s included' })).toBeVisible();
  }
});
