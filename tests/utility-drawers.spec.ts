import { test, expect } from '@playwright/test';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());

test('signed-in utility drawers and saved avatar follow the cart interaction', async ({ page }) => {
 const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
 test.skip(!apiKey, 'Firebase web configuration is required to restore a test session');
 await page.goto('/discover');
 await expect(page.getByRole('button', {name:'Chat'})).toHaveCount(0);
 await page.evaluate(async (key) => {
   const request = indexedDB.open('firebaseLocalStorageDb', 1);
   await new Promise<void>((resolve, reject) => { request.onupgradeneeded = () => request.result.createObjectStore('firebaseLocalStorage', {keyPath:'fbase_key'}); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error); });
   const db = request.result; const tx = db.transaction('firebaseLocalStorage', 'readwrite');
   tx.objectStore('firebaseLocalStorage').put({fbase_key:key, value:{uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}}});
   await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); }); db.close();
 }, `firebase:authUser:${apiKey}:path-to-pro-web`);
 await page.reload();
 const chat = page.getByRole('button', {name:'Chat'});
 await expect(chat).toBeVisible();
 await chat.click();
 await expect(page.getByRole('heading', {name:'Chat'})).toBeVisible();
 await expect(page.getByRole('tab', {name:'Messages'})).toHaveAttribute('aria-selected', 'true');
 await page.keyboard.press('Escape');
 await expect(chat).toBeFocused();
 const notifications = page.getByRole('button', {name:'Notifications'});
 await notifications.click();
 await expect(page.getByRole('heading', {name:'Notifications'})).toBeVisible();
 await expect(page.getByRole('heading', {name:'Notifications'})).toBeVisible();
 await expect(page.getByRole('tab')).toHaveCount(0);
 await page.getByRole('button', {name:'Close notifications'}).click();
 await expect(notifications).toBeFocused();
 await page.getByRole('button', {name:'Cart', exact:true}).click();
 await expect(page.getByRole('heading', {name:'Your cart is empty'})).toBeVisible();
 for (const [name, panel] of [['Notifications', 'notifications'], ['Chat', 'chat'], ['Cart', 'cart']] as const) {
   await page.getByRole('button', {name, exact:true}).click();
   const drawer = page.locator(`#${panel}-panel`);
   await expect(drawer).toHaveClass(/app-cart--switching/);
   await expect(drawer.locator('.app-cart__close')).toBeFocused();
   await expect(drawer.locator('.app-cart__panel')).toHaveCSS('animation-name', 'drawer-switch');
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await notifications.click();
 await expect(page.locator('#notifications-panel .app-cart__panel')).toHaveCSS('animation-name', 'none');
 await page.evaluate(() => { localStorage.setItem('path-to-pro-profile', JSON.stringify({username:'player', avatar:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='})); window.dispatchEvent(new Event('profile-updated')); });
 await expect(page.getByRole('button', {name:'Account menu'}).locator('img')).toHaveAttribute('src', /^data:image/);
 await page.goto('/settings/about');
 for (const name of ['Chat', 'Notifications', 'Cart']) {
   await page.getByRole('button', {name, exact:true}).click();
   await expect(page.locator('.settings-nav')).toBeHidden();
   await expect(page.locator('.settings-mobile')).toBeHidden();
   await page.keyboard.press('Escape');
 }
});

test('product pages share the drawer layout', async ({ page }, testInfo) => {
 test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop has a side-by-side drawer');
 await page.setViewportSize({width: 1440, height: 900});
 for (const route of ['/discover', '/beginner', '/intermediate', '/advanced', '/fighting', '/coaching', '/learn/advanced', '/settings/about', '/@player?preview=1']) {
   await page.goto(route);
   await page.getByRole('button', {name:'Cart', exact:true}).click();
   const drawer = await page.locator('.app-cart').boundingBox();
   const pageContent = page.locator('.app-page-frame, .settings-panel, .profile-page');
   await expect(pageContent).toBeVisible();
   const content = await pageContent.boundingBox();
   expect(drawer && content && content.x >= drawer.x + drawer.width).toBeTruthy();
 }
});

