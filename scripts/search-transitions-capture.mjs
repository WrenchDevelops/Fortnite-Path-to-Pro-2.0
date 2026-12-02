import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch();fs.mkdirSync('Screenshots/Search Transitions',{recursive:true});
const player={id:'p',category:'players',title:'Player One',href:'/@playerone',image:null,images:[],detail:'NAE · IGL',actions:[]};
const course={id:'m',category:'masterclass',title:'Beginner Masterclass',href:'/beginner',image:null,images:[],detail:'',actions:[]};
const categories=[{id:'all',label:'All',available:true},{id:'players',label:'Players',available:true},{id:'masterclass',label:'Masterclass',available:true}];
function group(category){return {category,title:category==='players'?'1 player':'1 masterclass',seeAll:false,hits:[category==='players'?player:course],nextCursor:null,error:null,unavailable:null};}
for(const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});
 await page.route('**/api/search?*',route=>{const url=new URL(route.request().url());const category=url.searchParams.get('category')||'all';return route.fulfill({json:{query:'',category,categories,groups:category==='all'?[group('players'),group('masterclass')]:[group(category)]}})});
 await page.goto('http://127.0.0.1:5173/discover');await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();const dialog=page.getByRole('dialog',{name:'Search Path to Pro'});await dialog.getByText('Player One').waitFor();
 await page.screenshot({path:`Screenshots/Search Transitions/${width}x${height}-all.png`});
 await dialog.getByRole('tab',{name:'Players'}).click();await page.waitForTimeout(75);await page.screenshot({path:`Screenshots/Search Transitions/${width}x${height}-transition.png`});
 await page.waitForTimeout(650);await page.screenshot({path:`Screenshots/Search Transitions/${width}x${height}-players.png`});
 await dialog.getByRole('tab',{name:'Masterclass'}).click();await page.waitForTimeout(650);await page.screenshot({path:`Screenshots/Search Transitions/${width}x${height}-masterclass.png`});
 console.log(`${width}x${height}: captured category states`);await page.close();
}
await browser.close();
