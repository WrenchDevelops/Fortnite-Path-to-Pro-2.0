import { test, expect } from '@playwright/test';
import { canDiscover, trioTier, type TrioTier } from '../src/lib/players/permissions';
const ids = { beginner:'b', intermediate:'i', advanced:'a', premium:'p', fighting:'f' };
test('trio visibility and personal purchase requirements', () => {
 const allowed: Record<TrioTier, TrioTier[]> = { beginner:['beginner','premium','fighting'], intermediate:['beginner','intermediate','premium','fighting'], advanced:['beginner','intermediate','advanced','premium','fighting'], premium:['beginner','intermediate','advanced','premium','fighting'], fighting:['beginner','intermediate','advanced','premium','fighting'] };
 for (const viewer of Object.keys(allowed) as TrioTier[]) for (const target of Object.keys(allowed) as TrioTier[]) expect(canDiscover(viewer,target), `${viewer} to ${target}`).toBe(allowed[viewer].includes(target));
 expect(trioTier([{courseId:'b', lifecycleStatus:'active'}],ids)).toBe('beginner');
 expect(trioTier([{courseId:'f', entitlementKind:'one_time', reconciliationStatus:'confirmed'}],ids)).toBe('fighting');
 expect(trioTier([{courseId:'a', lifecycleStatus:'active',roomType:'trio'}],ids)).toBeNull();
 expect(trioTier([{courseId:'p', lifecycleStatus:'expired'}],ids)).toBeNull();
 expect(trioTier([{courseId:'f', entitlementKind:'one_time',reconciliationStatus:'pending'}],ids)).toBeNull();
});
test('directory requires authentication', async ({ request }) => {
 const response=await request.get('/api/players');
 expect((await response.json()).status).toBe('signed-out');
 expect(response.headers()['cache-control']).toContain('no-store');
});

test('directory filters accessible players and opens a profile', async ({ page }) => {
 const nextEnv = await import('@next/env'); nextEnv.default.loadEnvConfig(process.cwd());
 test.skip(!process.env.NEXT_PUBLIC_FIREBASE_API_KEY, 'Firebase client configuration is required');
 const players = [
  { username:'alpha',displayName:'Alpha',avatar:'',tier:'beginner',region:'Europe — EU',role:'IGL',pr:1000,trackerUrl:'https://fortnitetracker.com/profile/kbm/Alpha' },
  { username:'bravo',displayName:'Bravo',avatar:'',tier:'premium',region:'North America East — NAE',role:'Support',pr:5000,trackerUrl:'https://fortnitetracker.com/profile/kbm/Bravo' },
 ];
 await page.route('**/api/players?*', route => {
  const q = new URL(route.request().url()).searchParams;
  const filtered = players.filter(p => (!q.get('q') || `${p.username} ${p.displayName}`.toLowerCase().includes(q.get('q')!.toLowerCase())) && (!q.get('region') || p.region === q.get('region')) && (!q.get('role') || p.role === q.get('role')) && (!q.get('tier') || p.tier === q.get('tier')) && (!q.get('min') || p.pr >= Number(q.get('min'))) && (!q.get('max') || p.pr <= Number(q.get('max')))).sort((a,b) => q.get('sort') === 'lowest' ? a.pr-b.pr : b.pr-a.pr);
  return route.fulfill({json:{status:'ready',viewerTier:'advanced',players:filtered,nextCursor:null}});
 });
 // Signed-in directory browsing assumes website onboarding already finished.
 await page.route('**/api/account', route => {
  if (route.request().method() !== 'GET') return route.fallback();
  return route.fulfill({
   json: {
    username: 'viewer',
    displayName: 'Viewer',
    onboardingComplete: true,
    powerRanking: '1,000',
    trackerUrl: 'https://fortnitetracker.com/profile/kbm/Viewer',
   },
  });
 });
 let firebaseUser: unknown = {uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}};
 if (process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099') {
  const { initializeApp } = await import('firebase/app');
  const { getAuth, connectAuthEmulator, signInAnonymously } = await import('firebase/auth');
  const app = initializeApp({apiKey:'demo-key',projectId:'demo-path-to-pro'},`directory-test-${Date.now()}`);
  const auth=getAuth(app); connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  firebaseUser=(await signInAnonymously(auth)).user.toJSON();
 }
 await page.goto('/players');
 await page.evaluate(async ({key, firebaseUser}) => {
  localStorage.setItem('path-to-pro-profile', JSON.stringify({
   username: 'viewer',
   displayName: 'Viewer',
   onboardingComplete: true,
   powerRanking: '1,000',
   trackerUrl: 'https://fortnitetracker.com/profile/kbm/Viewer',
  }));
  const request=indexedDB.open('firebaseLocalStorageDb',1);
  await new Promise<void>((resolve,reject)=>{request.onupgradeneeded=()=>request.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error)});
  const db=request.result, tx=db.transaction('firebaseLocalStorage','readwrite');
  tx.objectStore('firebaseLocalStorage').put({fbase_key:key,value:firebaseUser});
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close();
 },{key:`firebase:authUser:${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}:path-to-pro-web`,firebaseUser});
 await page.reload();
 const cards=page.locator('.player-card:not(.player-card--skeleton)');
 await expect(cards).toHaveCount(2);
 await expect(cards.first()).toContainText('Bravo');
 await expect(cards.first()).toContainText('5,000');
 await expect(cards.first().getByText('PR', { exact: true })).toBeVisible();
 await expect(cards.first().getByRole('link', { name: /Open Bravo's Fortnite Tracker/i })).toHaveAttribute('href', 'https://fortnitetracker.com/profile/kbm/Bravo');
 const search = page.getByRole('searchbox',{name:'Search players'});
 await page.keyboard.press('Control+k');
 await expect(search).toBeFocused();
 await expect(page.getByRole('dialog', { name: 'Search Path to Pro' })).toHaveCount(0);
 const regionFilter = page.getByRole('button',{name:'Filter by region'});
 await regionFilter.focus();
 await page.keyboard.press('Meta+k');
 await expect(search).toBeFocused();
 await regionFilter.click();
 await page.getByRole('button',{name:'EU'}).click();
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText('Alpha');
 await expect(cards.first().locator('.player-card__main')).toHaveAttribute('href','/@alpha');
 await expect(cards.first().getByRole('link', { name: /Open Alpha's Fortnite Tracker/i })).toHaveAttribute('href', 'https://fortnitetracker.com/profile/kbm/Alpha');
 await regionFilter.click();
 await page.getByRole('button',{name:'All regions'}).click();
 await page.getByRole('searchbox',{name:'Search players'}).fill('bravo');
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText('Bravo');
 await page.getByRole('searchbox',{name:'Search players'}).clear();
 await page.getByRole('button',{name:'Filter by PR'}).focus();
 await page.keyboard.press('Enter');
 await expect(page.getByRole('spinbutton',{name:'Minimum PR'})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.getByRole('button',{name:'Filter by PR'})).toBeFocused();
 await page.getByRole('button',{name:'Filter by PR'}).click();
 await page.getByRole('spinbutton',{name:'Minimum PR'}).fill('2000');
 await page.getByRole('button',{name:'Done'}).click();
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText('Bravo');
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(cards).toHaveCount(2);
 const membershipFilter = page.getByRole('button',{name:'Filter by membership'});
 await membershipFilter.click();
 await expect(page.getByRole('button',{name:'Fighting Masterclass'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Beginner'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Intermediate'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Advanced'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Pro tier'})).toBeVisible();
 await page.getByRole('button',{name:'Beginner'}).click();
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText('Alpha');
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(cards).toHaveCount(2);
 await page.getByRole('button',{name:'Sort players'}).click();
 await page.getByRole('button',{name:'PR ascending'}).click();
 await expect(cards.first()).toContainText('Alpha');
});

test('player search follows readiness and privacy instead of discovery consent', async () => {
 const { playerSearchFields } = await import('../src/lib/search/player-index');
 const profile = { username: 'player', displayName: 'Player', powerRanking: '1,500', trackerUrl: 'https://fortnitetracker.com/profile/kbm/Player' };
 expect(playerSearchFields(profile, { onboardingComplete: true, discoverable: true }).searchPublic).toBe(true);
 expect(playerSearchFields(profile, { onboardingComplete: true, discoverable: true, profileVisibility: 'private' }).searchPublic).toBe(false);
 expect(playerSearchFields(profile, { onboardingComplete: true, discoverable: true, searchHidden: true }).searchPublic).toBe(false);
 expect(playerSearchFields({ username: 'player', displayName: 'Player', powerRanking: '1,500' }, { onboardingComplete: true, discoverable: true }).searchPublic).toBe(false);
 expect(playerSearchFields({ username: 'player', displayName: 'Player', trackerUrl: 'https://fortnitetracker.com/profile/kbm/Player' }, { onboardingComplete: true, discoverable: true }).searchPublic).toBe(false);
});

test('trio finder readiness requires submitted PR and tracker link', async () => {
 const { trioFinderReady, trioFinderGaps, trioFinderCompletionHref } = await import('../src/lib/profile/trio-readiness');
 expect(trioFinderReady({ powerRanking: '2,000', trackerUrl: 'https://fortnitetracker.com/profile/kbm/Alpha' })).toBe(true);
 expect(trioFinderGaps({ powerRanking: '', trackerUrl: '' })).toEqual(['pr', 'tracker']);
 expect(trioFinderGaps({ powerRanking: '500', trackerUrl: '' })).toEqual(['tracker']);
 expect(trioFinderCompletionHref({ powerRanking: '500', trackerUrl: '' })).toBe('/settings/connected-accounts#fortnite-tracker');
 expect(trioFinderCompletionHref({ powerRanking: '', trackerUrl: 'https://fortnitetracker.com/profile/kbm/Alpha' })).toBe('/settings/about');
});
