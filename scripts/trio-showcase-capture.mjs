import { chromium } from '@playwright/test';
import nextEnv from '@next/env';
import fs from 'node:fs';
nextEnv.loadEnvConfig(process.cwd());
fs.mkdirSync('Screenshots/Trio Showcase', { recursive: true });
const browser = await chromium.launch();
for (const [width, height] of [[1920,1080],[1440,900],[390,844]]) {
 const page = await browser.newPage({viewport:{width,height}});
 await page.goto('http://127.0.0.1:5173/discover');
 await page.evaluate(async key => {const req=indexedDB.open('firebaseLocalStorageDb',1); await new Promise((resolve,reject)=>{req.onupgradeneeded=()=>req.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'}); req.onsuccess=resolve; req.onerror=reject;}); const db=req.result, tx=db.transaction('firebaseLocalStorage','readwrite'); tx.objectStore('firebaseLocalStorage').put({fbase_key:key,value:{uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}}}); await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject;});db.close();}, `firebase:authUser:${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}:path-to-pro-web`);
 await page.reload();
 await page.locator('.discover__scroll').evaluate(el => { const s=el.querySelector('.trio-showcase'); el.scrollTop=s.offsetTop+100; });
 await page.waitForTimeout(500);
 for (const name of ['Set up your profile','Find players','Build your trio']) {
  await page.locator('.trio-showcase__pagination').getByRole('button',{name:`Show ${name} showcase`}).click();
  await page.waitForTimeout(900);
  await page.screenshot({path:`Screenshots/Trio Showcase/${width}x${height}-${name}.png`});
 }
 console.log(`${width}x${height}: overflow ${await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)}`);
 for (const name of ['Cart','Chat','Notifications']) { await page.getByRole('button',{name,exact:true}).click(); await page.waitForTimeout(350); await page.screenshot({path:`Screenshots/Trio Showcase/${width}x${height}-${name}.png`}); await page.keyboard.press('Escape'); }
 await page.close();
}
await browser.close();
