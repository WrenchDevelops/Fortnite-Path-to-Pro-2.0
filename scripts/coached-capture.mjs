import { chromium } from '@playwright/test';
import nextEnv from '@next/env';
import fs from 'node:fs';
nextEnv.loadEnvConfig(process.cwd());
const browser = await chromium.launch(); fs.mkdirSync('Screenshots/Coached Players', { recursive:true });
for (const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({ viewport:{width,height} });
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:5173/discover');
 await page.evaluate(async key => { const request=indexedDB.open('firebaseLocalStorageDb',1); await new Promise((resolve,reject)=>{request.onupgradeneeded=()=>request.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});request.onsuccess=resolve;request.onerror=reject}); const db=request.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:key,value:{uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}}});await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject});db.close(); },`firebase:authUser:${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}:path-to-pro-web`);
 await page.reload();const group=page.locator('.discover-coached__group');await group.scrollIntoViewIfNeeded();
 await page.screenshot({path:`Screenshots/Coached Players/${width}x${height}-higgs.png`});
 await group.getByRole('link',{name:/Blake/}).focus();await page.screenshot({path:`Screenshots/Coached Players/${width}x${height}-blake.png`});
 for (const name of ['Cart','Chat','Notifications']) { await page.getByRole('button',{name,exact:true}).click(); await page.waitForTimeout(100);await page.screenshot({path:`Screenshots/Coached Players/${width}x${height}-${name}.png`});await page.keyboard.press('Escape'); }
 console.log(`${width}x${height}: captured; overflow ${await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)}`);
 await page.close();
}
await browser.close();
