import { expect, test } from '@playwright/test';
import { interpretPlayerQuery } from '../src/lib/search/interpret';
import { playerSearchFields } from '../src/lib/search/player-index';

const wrench = {
  username: 'Wrench',
  displayName: 'Wrench',
  region: 'Europe — EU',
  mainRole: 'IGL',
  secondaryRoles: ['Fragger'],
  strongSuit: 'Game Sense',
  powerRanking: '1,500',
  trackerUrl: 'https://fortnitetracker.com/profile/kbm/Wrench',
};

test('player search understands combined region and role queries', () => {
  const central = interpretPlayerQuery('NA Central Fragger');
  expect(central.region).toBe('North America East — NAE');
  expect(central.role).toBe('Fragger');
  expect(central.tokens).toEqual(['nac', 'fragger']);
  const east = interpretPlayerQuery('NA East IGL');
  expect(east.region).toBe('North America East — NAE');
  expect(east.role).toBe('IGL');
  expect(east.tokens).toEqual(['nae', 'igl']);
  const europe = interpretPlayerQuery('EU IGL');
  expect(europe.region).toBe('Europe — EU');
  expect(europe.role).toBe('IGL');
  const fields = playerSearchFields(wrench, { onboardingComplete: true, discoverable: true });
  expect(fields.searchPublic).toBe(true);
  expect(fields.searchTokens).toEqual(expect.arrayContaining(['eu', 'igl', 'fragger', 'gamesense', 'wrench', '1500']));
  expect(europe.tokens.every((token) => fields.searchTokens.includes(token))).toBe(true);
  expect(playerSearchFields(wrench, { onboardingComplete: true, discoverable: true, profileVisibility: 'private' }).searchPublic).toBe(false);
  expect(playerSearchFields({ username: 'Wrench' }, { onboardingComplete: false }).searchPublic).toBe(false);
});

test('search overlay supports keyboard navigation and hides unavailable categories', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.getByRole('link', { name: 'Sign up', exact: true })).toBeVisible();
  const trigger = page.getByRole('button', { name: /Search for creators, guides, sessions, and more/ });
  await trigger.focus();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Search Path to Pro' });
  const search = dialog.getByRole('combobox', { name: 'Search Path to Pro' });
  await expect(search).toBeFocused();
  await expect(dialog.getByRole('tab', { name: 'Players' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Masterclass' })).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Trios' })).toHaveCount(0);
  await expect(dialog.getByRole('tab', { name: 'Coaching' })).toHaveCount(0);
  await search.fill('beginner');
  await expect(dialog.getByRole('link', { name: /beginner/i }).first()).toBeVisible();
  await dialog.getByRole('tab', { name: 'Masterclass' }).click();
  await expect(dialog.getByRole('tab', { name: 'Masterclass' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('link', { name: /beginner/i }).first()).toBeVisible();
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/(beginner|intermediate|advanced|fighting)/);
});

test('search returns masterclasses and does not invent trios', async ({ request }) => {
  const lessons = await request.get('/api/search?q=beginner&category=masterclass');
  expect(lessons.ok()).toBeTruthy();
  const masterclass = await lessons.json();
  expect(masterclass.groups[0].hits.some((hit: { href: string }) => hit.href.startsWith('/beginner'))).toBeTruthy();
  expect(masterclass.groups[0].title).toMatch(/^\d+ lessons?$/);
  const trios = await request.get('/api/search?q=EU%20IGL&category=trios');
  expect(trios.ok()).toBeTruthy();
  const teams = await trios.json();
  expect(teams.groups[0].hits).toEqual([]);
  expect(teams.groups[0].unavailable).toContain('Trio search');
  const players = await request.get('/api/search?q=EU%20IGL&category=players');
  expect(players.ok()).toBeTruthy();
});

test('universal search finds existing pages, settings and coaching', async ({ request }) => {
  for (const [query, href] of [['privacy', '/settings/privacy-safety'], ['Deckzee', '/coaching']] as const) {
    const response = await request.get(`/api/search?q=${encodeURIComponent(query)}&category=all`);
    expect(response.ok()).toBeTruthy();
    const payload = await response.json();
    expect(payload.groups.flatMap((group: { hits: { href: string }[] }) => group.hits).some((hit: { href: string }) => hit.href === href)).toBeTruthy();
  }
});


test('unrelated natural-language queries do not match coaching through filler words', async ({ request }) => {
  const response = await request.get('/api/search?category=coaching&q=' + encodeURIComponent('how do I find a volcano'));
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  expect(payload.groups[0].hits).toEqual([]);
});
