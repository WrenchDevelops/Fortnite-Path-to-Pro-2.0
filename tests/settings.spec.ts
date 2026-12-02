import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/profile-username**', async (route) => {    if (route.request().method() === 'GET') {      const name = new URL(route.request().url()).searchParams.get('username')?.toLowerCase();      await route.fulfill({ json: { available: name !== 'busyname' } });      return;    }
    const body = route.request().postDataJSON() as { username?: string };
    const name = String(body.username || '').toLowerCase();
    if (name === 'busyname') {
      await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, reason: 'taken' }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
});

test('settings condenses alongside an open utility drawer', async ({ page }, testInfo) => {
 test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop uses the side-by-side drawer layout');
 await page.setViewportSize({ width: 1920, height: 1080 });
 await page.goto('/settings/about');
 const navigation = page.locator('.settings-nav');
 await expect(navigation).toBeVisible();
 await page.getByRole('button', { name: 'Cart', exact: true }).click();
 await expect(navigation).toBeHidden();
 await expect(page.locator('.settings-mobile')).toBeHidden();
 await expect(page.getByLabel('Settings section')).toBeHidden();
 await expect(page.locator('.settings-panel__header')).toBeVisible();
 const drawer = await page.locator('.app-cart').boundingBox();
 const settings = await page.locator('.settings-panel').boundingBox();
 expect(drawer && settings && settings.x >= drawer.x + drawer.width).toBeTruthy();
 await page.keyboard.press('Escape');
 await expect(navigation).toBeVisible();
});

test('local settings validate handles and keep profile data private', async ({ page }) => {
 await page.addInitScript(() => { if (!localStorage.getItem('path-to-pro-profile')) localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench', region:'Europe — EU', mainRole:'IGL', age:'2008', email:'private@example.com'})); });
 await page.goto('/settings/about');
 await expect(page.getByLabel('Username')).toHaveValue('Wrench');
 await page.getByLabel('Username').fill('ADMIN');
 await expect(page.getByText('This username is reserved. Choose another.')).toBeVisible();
 await page.getByLabel('Username').fill('Wrench_2');
 await expect(page.getByText('https://path-to-pro-six.vercel.app/@wrench_2')).toBeVisible();
 await page.getByLabel('Display name').fill('Wrench updated');
 await expect(page.getByRole('status').filter({hasText:'Changes saved.'})).toBeVisible();
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!))).toMatchObject({username:'Wrench_2',displayName:'Wrench updated'});
 await page.getByLabel('Username').fill('Wrench');
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).username)).toBe('Wrench');
 await page.getByRole('link', {name:'View profile'}).click();
 await expect(page.getByRole('heading', {name:'Wrench updated'})).toBeVisible();
 await expect(page.getByText('Europe — EU')).toBeVisible();
 await expect(page.getByText('private@example.com')).toHaveCount(0);
 await page.getByRole('button', {name:'More details'}).click();
 await expect(page.getByRole('dialog').getByText('2008', {exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 await page.goto('/@someoneelse?preview=1');
 await expect(page.getByRole('heading', {name:'Profile unavailable'})).toBeVisible();
});

test('onboarding details can be edited and stay private where appropriate', async ({ page }) => {
 await page.addInitScript(() => { if (!localStorage.getItem('path-to-pro-profile')) localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench',region:'Europe — EU',mainRole:'IGL',secondaryRoles:['Support'],strongSuit:'Aim',playtime:'2 hours',age:'2008'})); });
 await page.goto('/settings/about');
 await expect(page.getByLabel('Competitive region')).toHaveText('Europe — EU');
 await expect(page.getByRole('checkbox', {name:'Support', exact:true})).toBeChecked();
 await page.getByLabel('Main role').click(); await page.getByRole('option', {name:'Support', exact:true}).click();
 await expect(page.getByRole('checkbox', {name:'Support', exact:true})).not.toBeChecked();
 await expect(page.getByRole('checkbox', {name:'Support', exact:true})).toBeDisabled();
 await page.getByLabel('Fragger', {exact:true}).check();
 await page.getByLabel('Competitive region').click(); await page.getByRole('option', {name:'Asia — ASIA', exact:true}).click();
 await page.getByLabel('Strongest skill').click(); await page.getByRole('option', {name:'Game Sense', exact:true}).click();
 await page.getByLabel('Daily playtime').click(); await page.getByRole('option', {name:'3 hours', exact:true}).click();
 await page.getByLabel('Birth year', {exact:true}).click();
 await page.getByRole('option', {name:'2009', exact:true}).click();
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).age)).toBe('2009');
 await page.reload();
 await expect(page.getByLabel('Competitive region')).toHaveText('Asia — ASIA');
 await expect(page.getByLabel('Fragger', {exact:true})).toBeChecked();
 await expect(page.getByLabel('Daily playtime')).toHaveText('3 hours');
 await page.getByRole('link', {name:'View profile'}).click();
 await expect(page.getByText('Asia — ASIA')).toBeVisible();
 await page.getByRole('button', {name:'More details'}).click();
 await expect(page.getByRole('dialog').getByText('2009', {exact:true})).toBeVisible();
});

test('dropdown supports keyboard selection and dismissal', async ({ page }) => {
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench',region:'Europe — EU'})));
 await page.goto('/settings/about');
 const region = page.getByRole('combobox', {name:'Competitive region'});
 await region.focus(); await page.keyboard.press('Enter');
 await expect(page.getByRole('listbox')).toBeVisible();
 await expect(page.getByRole('option', {name:'Europe — EU'})).toBeFocused();
 await page.keyboard.press('ArrowDown'); await expect(page.getByRole('option', {name:'North America East — NAE'})).toBeFocused(); await page.keyboard.press('Enter');
 await expect(region).toHaveText('North America East — NAE');
 await region.focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
 await expect(page.getByRole('listbox')).toHaveCount(0); await expect(region).toBeFocused();
 await region.click(); await page.getByRole('option', {name:'Not selected'}).click();
 await expect(region).toHaveText('Not selected');
});
test('long dropdowns scroll directly and birth year supports keyboard selection', async ({ page }) => {
 test.setTimeout(60000);
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench'})));
 await page.goto('/settings/about');
 const year = page.getByRole('combobox', {name:'Birth year'});
 await year.click();
 const viewport = page.locator('.ui-select__viewport');
 await viewport.hover();
 await page.mouse.wheel(0, 600);
 await expect.poll(() => viewport.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
 await page.getByRole('option', {name:'1996', exact:true}).click();
 await expect(year).toHaveText('1996');
 await year.focus(); await page.keyboard.press('Enter'); await expect(page.getByRole('option', {name:'1996', exact:true})).toBeFocused(); await page.keyboard.press('ArrowUp'); await expect(page.getByRole('option', {name:'1997', exact:true})).toBeFocused(); await page.keyboard.press('Enter');
 await expect(year).toHaveText('1997');
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile') || '{}').age)).toBe('1997');
});
test('profile picture can be cropped, changed and removed', async ({ page }) => {
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench',displayName:'Wrench'})));
 await page.goto('/settings/about');
 const upload = page.locator('.settings-picture input[type=file]');
 await upload.setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('not an image')});
 await expect(page.getByRole('alert').filter({hasText:'Choose a PNG, JPG, or WebP'})).toBeVisible();
 await upload.setInputFiles({name:'picture.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
 await expect(page.getByRole('dialog', {name:'Adjust your picture'})).toBeVisible();
 await page.getByRole('button', {name:'Use picture'}).click();
 await expect(page.getByRole('button', {name:'Change picture',exact:true})).toBeVisible();
 await page.getByRole('button', {name:'Remove',exact:true}).click();
 await expect(page.getByRole('button', {name:'Upload picture'})).toBeVisible();
});



test('a username somebody else has is kept unsaved', async ({ page }) => {
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench', displayName:'Wrench'})));
 await page.goto('/settings/about');
 await expect(page.getByLabel('Username')).toHaveValue('Wrench');
 await page.getByLabel('Username').fill('BusyName');
 await expect(page.getByText('This username is already taken.')).toBeVisible();
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).username)).toBe('Wrench');
 await page.getByLabel('Display name').fill('Still Wrench');
 await expect(page.getByRole('status').filter({hasText:'Other changes saved.'})).toBeVisible();
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!))).toMatchObject({username:'Wrench', displayName:'Still Wrench'});
});

test('log out leaves settings for the login page', async ({ page }) => {
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench', displayName:'Wrench'})));
 await page.goto('/settings/about');
 await page.getByRole('button', { name: 'Log out' }).click();
 await expect(page).toHaveURL(/\/login$/);
 await expect.poll(() => page.evaluate(() => localStorage.getItem('path-to-pro-profile'))).toContain('Wrench');
});

test('automatic save reports storage failures instead of success', async ({ page }) => {
 await page.addInitScript(() => localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'Wrench',displayName:'Wrench'})));
 await page.goto('/settings/about');
 await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('Storage full'); }; });
 await page.getByLabel('Display name').fill('New name');
 await expect(page.getByRole('alert').filter({hasText:'Could not save on this device'})).toBeVisible();
 await expect(page.getByRole('status').filter({hasText:'Changes saved'})).toHaveCount(0);
 await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!).displayName)).toBe('Wrench');
});

test('settings shows when the next PR update becomes available', async ({ page }) => {
  const updatedAt = new Date('2026-11-25T12:00:00.000Z').toISOString();
  const nextLabel = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(Date.parse(updatedAt) + 14 * 24 * 60 * 60 * 1000));
  await page.addInitScript((stamp) => {
    localStorage.setItem('path-to-pro-profile', JSON.stringify({
      username: 'Wrench',
      displayName: 'Wrench',
      powerRanking: '1,500',
      powerRankingUpdatedAt: stamp,
    }));
  }, updatedAt);
  await page.goto('/settings/about');
  await expect(page.getByLabel('Power ranking')).toBeDisabled();
  await expect(page.locator('.settings-pr-field .pr-integrity-warning')).toBeVisible();
  await expect(page.getByText(`You can update your PR again on ${nextLabel}.`)).toBeVisible();
});

test('settings can update PR once and then starts the 14-day cooldown', async ({ page }) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    localStorage.setItem('path-to-pro-profile', JSON.stringify({
      username: 'Wrench',
      displayName: 'Wrench',
      powerRanking: '1,500',
    }));
  });
  await page.goto('/settings/about');
  const unlocked = page.getByLabel('Power ranking');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile') || '{}').powerRanking)).toBe('1,500');
  await expect(unlocked).toBeEnabled();
  await expect(unlocked).toHaveValue('1,500');
  await expect(page.getByText('You can update your PR once every 14 days.')).toBeVisible();
  await unlocked.fill('2500');
  await unlocked.blur();
  await expect(unlocked).toHaveValue('2,500');
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved.' })).toBeVisible({ timeout: 10000 });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('path-to-pro-profile')!))).toMatchObject({ powerRanking: '2,500' });
  await expect.poll(() => page.evaluate(() => typeof JSON.parse(localStorage.getItem('path-to-pro-profile')!).powerRankingUpdatedAt)).toBe('string');
  await expect(unlocked).toBeDisabled();
  await expect(page.getByText(/You can update your PR again on /)).toBeVisible();
});