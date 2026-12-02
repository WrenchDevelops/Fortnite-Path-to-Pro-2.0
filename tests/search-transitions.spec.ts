import { expect, test } from '@playwright/test';

const player = { id:'player:one', category:'players', title:'Player One', href:'/@playerone', image:null, images:[], detail:'', actions:[] };
const course = { id:'course:one', category:'masterclass', title:'Masterclass One', href:'/beginner', image:null, images:[], detail:'', actions:[] };
const categories = [{id:'all',label:'All',available:true},{id:'players',label:'Players',available:true},{id:'masterclass',label:'Masterclass',available:true}];
function group(category: 'players' | 'masterclass') { return { category, title:category === 'players' ? '1 player' : '1 masterclass', seeAll:false, hits:[category === 'players' ? player : course], nextCursor:null, error:null, unavailable:null }; }

test('rapid search category changes show the latest results', async ({ page }) => {
  await page.route('**/api/search?*', async route => {
    const url = new URL(route.request().url());
    const category = url.searchParams.get('category') || 'all';
    if (category === 'players') await new Promise(resolve => setTimeout(resolve, 450));
    await route.fulfill({ json: { query:url.searchParams.get('q') || '', category, categories, groups:category === 'all' ? [group('players'), group('masterclass')] : [group(category as 'players' | 'masterclass')] } }).catch(() => undefined);
  });
  await page.goto('/discover');
  await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();
  const dialog=page.getByRole('dialog',{name:'Search Path to Pro'});
  await expect(dialog.getByText('Player One')).toBeVisible();
  await dialog.getByRole('tab',{name:'Players'}).click();
  await dialog.getByRole('tab',{name:'Masterclass'}).click();
  await expect(dialog.getByRole('tab',{name:'Masterclass'})).toHaveAttribute('aria-selected','true');
  await expect(dialog.getByText('Masterclass One')).toBeVisible();
  await expect(dialog.getByText('Player One')).toHaveCount(0);
  await expect(dialog.locator('.search-overlay__filter-indicator')).toHaveCount(1);
  await dialog.getByRole('tab',{name:'All',exact:true}).click();
  await expect(dialog.getByText('Player One')).toBeVisible();
  await expect(dialog.getByText('Masterclass One')).toBeVisible();
});

test('category changes remain immediate with reduced motion', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/search?*', async route => { const category=new URL(route.request().url()).searchParams.get('category') || 'all'; await route.fulfill({json:{query:'', category, categories, groups:category === 'all' ? [group('players'),group('masterclass')] : [group(category as 'players' | 'masterclass')]}}); });
  await page.goto('/discover'); await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();
  const dialog=page.getByRole('dialog',{name:'Search Path to Pro'});
  await dialog.getByRole('tab',{name:'Players'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('tab',{name:'Masterclass'})).toHaveAttribute('aria-selected','true');
  await expect(dialog.getByText('Masterclass One')).toBeVisible();
  await expect(dialog.getByText('Player One')).toHaveCount(0);
});

test('search distinguishes a backend failure from no matches', async ({ page }) => {
  await page.route('**/api/search?*', route => {
    const url = new URL(route.request().url());
    const query = url.searchParams.get('q') || '';
    const error = query === 'offline' ? 'Some lesson results are unavailable right now.' : null;
    return route.fulfill({ json: { query, category:'all', categories, groups: error ? [{ category:'masterclass', title:'Masterclasses', seeAll:false, hits:[], nextCursor:null, error, unavailable:null }] : [] } });
  });
  await page.goto('/discover');
  await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();
  const dialog = page.getByRole('dialog',{name:'Search Path to Pro'});
  const search = dialog.getByRole('combobox',{name:'Search Path to Pro'});
  await search.fill('offline');
  await expect(dialog.getByText('Some lesson results are unavailable right now.')).toBeVisible();
  await expect(dialog.getByText(/No matches for/)).toHaveCount(0);
  await search.fill('nothingmatches');
  await expect(dialog.getByText(/No matches for/)).toBeVisible();
});
