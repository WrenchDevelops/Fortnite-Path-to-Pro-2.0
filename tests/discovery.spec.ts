import { expect, test } from '@playwright/test';

test('Discovery leads from search to the trailer, trio search, and coaching', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.locator('.discover__scroll')).toHaveCSS('scroll-snap-type', 'none');
  const headings = page.locator('.discover__content h2');
  await expect(headings).toHaveText([
    'Your path to pro starts here.',
    'Coached by Deckzee.',
    'Masterclass progression',
    'Find your trio',
    'Why I built Path to Pro',
    'Deckzee’s achievements',
    'Seasonal coaching',
  ]);
  await expect(page.locator('.discover-proof h2')).toHaveText(['Masterclass FAQ', 'Vouches']);
  await expect(page.getByRole('button', { name: /Search for creators, guides, sessions, and more/ })).toBeVisible();
  await expect(page.locator('.app-rail__child')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Higgs.*2nd FNCS/ })).toBeVisible();

  const player = page.locator('iframe[title="Official Path to Pro masterclass trailer"]');
  await expect(player).toHaveCount(0);
  await expect(page.locator('.discover-trailer__player')).toHaveCSS('max-width', 'none');
  await expect(page.getByRole('link', { name: 'Explore masterclasses' })).toHaveCount(0);
  await page.route('https://www.youtube-nocookie.com/embed/**', (route) => route.fulfill({ body: '<title>Trailer player</title>', contentType: 'text/html' }));
  await page.getByRole('button', { name: 'Play the official masterclass trailer' }).press('Enter');
  await expect(player).toHaveAttribute('src', /\/embed\/FFMQVj9vyvc\?/);

  await page.locator('.trio-showcase__select[aria-label="Show Find players showcase"]').click();
  await expect(page.locator('.trio-showcase__card')).toHaveCount(3);
  await page.getByRole('link', { name: 'Browse players' }).click();
  await expect(page).toHaveURL(/\/players$/);
  await expect(page.getByRole('heading', { name: 'Players', exact: true })).toBeVisible();
});

test('Discovery masterclass progression links to the existing catalog', async ({ page }) => {
  await page.route('**/api/search?*', route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('q') !== 'no-such-course') return route.continue();
    return route.fulfill({ json: { query: 'no-such-course', category: 'all', categories: [{ id: 'all', label: 'All', available: true }, { id: 'players', label: 'Players', available: true }, { id: 'masterclass', label: 'Masterclass', available: true }], groups: [] } });
  });
  await page.goto('/discover');
  await page.locator('#masterclass-progression').scrollIntoViewIfNeeded();
  await expect(page.locator('#masterclass-progression')).toBeInViewport();
  const progression = page.getByRole('region', { name: 'Masterclass progression' });

  for (const [name, slug] of [['Beginner', 'beginner'], ['Intermediate', 'intermediate'], ['Advanced', 'advanced'], ['Fighting', 'fighting']] as const) {
    const card = progression.locator(`.progression-card--${slug}`);
    await card.getByRole('button', { name: new RegExp(name) }).click();
    await expect(card.getByRole('button', { name: new RegExp(name) })).toHaveAttribute('aria-expanded', 'true');
    await expect(card.getByRole('link', { name: 'Explore Masterclass' })).toHaveAttribute('href', `/${slug}`);
  }

  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox', { name: 'Search Path to Pro' });
  await expect(search).toBeFocused();
  await search.fill('fighting');
  await expect(page.getByRole('option', { name: /Fighting/i }).first().getByRole('link')).toHaveAttribute('href', /\/fighting/);
  await search.fill('no-such-course');
  await expect(page.getByText(/No matches for/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(/No matches for/)).toBeHidden();
  await progression.locator('.progression-card--beginner').getByRole('button').click();
  await progression.locator('.progression-card--beginner').getByRole('link', { name: 'Explore Masterclass' }).click();
  await expect(page).toHaveURL(/\/beginner$/);
});

test('a course you do not own stays nested under Discovery', async ({ page }, testInfo) => {
  await page.goto('/fighting');
  const child = page.locator('.app-rail__child');
  await expect(child).toHaveCount(1);
  await expect(child.locator('a')).toHaveAttribute('href', '/learn/fighting');
  await expect(child.locator('.app-rail__label')).toHaveText('Fighting');
  await expect(page.locator('.app-rail__owned')).toHaveCount(0);
  if (testInfo.project.name === 'mobile-chromium') await expect(child).toBeHidden();
  else await expect(child.locator('.app-rail__child-arrow')).toBeVisible();

  await page.goto('/discover');
  await expect(page.locator('.app-rail__child')).toHaveCount(0);
});

