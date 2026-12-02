import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch();
fs.mkdirSync('Screenshots/Checkout Splash',{recursive:true});
for (const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});
 await page.addInitScript(()=>localStorage.setItem('path-to-pro-cart',JSON.stringify([{id:'beginner',kind:'masterclass',title:'Beginner masterclass',seller:'Deckzee',sellerAvatar:null,image:'/creators/deckzee.png',price:15,checkoutUrl:null,rating:null}])));
 await page.goto('http://127.0.0.1:5173/discover');
 await page.getByRole('button',{name:'Cart, 1 item'}).click();
 await page.locator('#cart-panel').getByRole('button',{name:'Checkout'}).click();
 await page.getByRole('heading',{name:/heading to checkout/i}).waitFor();
 await page.waitForTimeout(900);
 await page.screenshot({path:`Screenshots/Checkout Splash/${width}x${height}.png`});
 console.log(`${width}x${height}: splash shown`);
 await page.close();
}
await browser.close();


