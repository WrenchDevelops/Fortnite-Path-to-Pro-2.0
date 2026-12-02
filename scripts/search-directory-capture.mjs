import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch(); fs.mkdirSync('Screenshots/Search Directory Link',{recursive:true});
const players=['FlowCheck','Wrench08'].map(name=>({id:`player:${name}`,category:'players',title:name,href:`/@${name}`,image:null,images:[],detail:name==='Wrench08'?'NAE · IGL · Game Sense':'',actions:[]}));
for (const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});
 await page.route('**/api/search?*',route=>route.fulfill({json:{query:'',category:'all',categories:[{id:'all',label:'All',available:true},{id:'players',label:'Players',available:true}],groups:[{category:'players',title:'2 players',seeAll:false,hits:players,nextCursor:null,error:null,unavailable:null}]}}));
 await page.goto('http://127.0.0.1:5173/discover'); await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();
 const link=page.getByRole('dialog',{name:'Search Path to Pro'}).getByRole('link',{name:'See all players',exact:true});await link.waitFor();
 await page.screenshot({path:`Screenshots/Search Directory Link/${width}x${height}.png`});
 await link.focus();await page.keyboard.press('Enter');await page.waitForURL('**/players');
 console.log(`${width}x${height}: directory opened`);await page.close();
}
await browser.close();


