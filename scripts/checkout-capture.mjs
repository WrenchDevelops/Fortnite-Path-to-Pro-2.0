import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser = await chromium.launch({ headless: true });
fs.mkdirSync('Screenshots/Checkout', { recursive: true });
for (const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});
 await page.addInitScript(() => localStorage.setItem('path-to-pro-cart',JSON.stringify([{id:'beginner',kind:'masterclass',title:'Beginner masterclass',seller:'Deckzee',sellerAvatar:null,image:'/creators/deckzee.png',price:15,checkoutUrl:null,rating:null}])));
 await page.route('**/api/checkout/quote', route => route.fulfill({json:{items:[{line:{id:'beginner',kind:'masterclass',title:'Beginner masterclass',seller:'Deckzee',sellerAvatar:null,image:'/creators/deckzee.png',price:15,checkoutUrl:null,rating:null},billing:'monthly'}]}}));
 await page.goto('http://127.0.0.1:5173/checkout'); await page.getByText('Monthly subscription').waitFor();
 await page.screenshot({path:`Screenshots/Checkout/${width}x${height}.png`});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth); console.log(`${width}x${height}: horizontal overflow ${overflow}`);
 await page.getByRole('button',{name:/cart, 1 item/i}).click(); await page.screenshot({path:`Screenshots/Checkout/${width}x${height}-cart.png`});
 await page.close();
}
await browser.close();
