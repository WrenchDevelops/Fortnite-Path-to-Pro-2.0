import { chromium } from '@playwright/test';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const line={id:'beginner',kind:'masterclass',title:'Beginner masterclass',seller:'Deckzee',sellerAvatar:null,image:'/creators/deckzee.png',price:15,checkoutUrl:null,rating:null};
await page.route('**/api/checkout/quote', route => route.fulfill({json:{items:[{line,billing:'monthly'}]}}));
await page.goto('http://127.0.0.1:5173/checkout');
await page.evaluate(async ({key,line}) => {
 localStorage.setItem('path-to-pro-cart', JSON.stringify([line]));
 const request=indexedDB.open('firebaseLocalStorageDb',1);
 await new Promise((resolve,reject)=>{request.onupgradeneeded=()=>request.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});request.onsuccess=resolve;request.onerror=reject});
 const db=request.result, tx=db.transaction('firebaseLocalStorage','readwrite');
 tx.objectStore('firebaseLocalStorage').put({fbase_key:key,value:{uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}}});
 await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject});db.close();
},{key:`firebase:authUser:${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}:path-to-pro-web`,line});
await page.reload();
await page.getByRole('button',{name:'About estimated processing fees'}).focus();
await page.screenshot({path:'Screenshots/Checkout/1440x900-fees.png'});
for (const kind of ['Chat','Notifications','Cart']) {
 const button=page.getByRole('button',{name:kind==='Cart'?/Cart, 1 item/:kind});
 await button.click();
 await page.screenshot({path:`Screenshots/Checkout/1440x900-${kind.toLowerCase()}-fees.png`});
 const drawer=await page.locator(`#${kind.toLowerCase()}-panel`).boundingBox(), content=await page.locator('.app-page-frame').boundingBox();
 console.log(`${kind}: reflows ${!!drawer && !!content && content.x >= drawer.x+drawer.width-1}`);
 await page.keyboard.press('Escape');
}
await browser.close();
