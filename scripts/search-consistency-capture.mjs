import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser=await chromium.launch();fs.mkdirSync('Screenshots/Search Consistency',{recursive:true});
const player={id:'player:flow',category:'players',title:'FlowCheck',href:'/@flow',image:null,images:[],detail:'',actions:[]};
const course={id:'course:beginner',category:'masterclass',title:'Beginner Masterclass',href:'/beginner',image:null,images:[],detail:'',actions:[]};
for (const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});
 await page.route('**/api/search?*',route=>route.fulfill({json:{query:'',category:'all',categories:[{id:'all',label:'All',available:true},{id:'players',label:'Players',available:true},{id:'masterclass',label:'Masterclass',available:true}],groups:[{category:'players',title:'2 players',seeAll:false,hits:[player],nextCursor:null,error:null,unavailable:null},{category:'masterclass',title:'4 masterclasses',seeAll:true,hits:[course],nextCursor:null,error:null,unavailable:null}]}}));
 await page.goto('http://127.0.0.1:5173/discover');await page.getByRole('button',{name:/Search for creators, guides, sessions, and more/}).click();
 const dialog=page.getByRole('dialog',{name:'Search Path to Pro'});const directory=dialog.getByRole('link',{name:'See all players'});const other=dialog.getByRole('button',{name:'See all',exact:true});await directory.waitFor();
 const styles=await Promise.all([directory,other].map(locator=>locator.evaluate(el=>{const s=getComputedStyle(el);return [s.color,s.backgroundColor,s.fontFamily,s.fontWeight,s.fontSize,s.padding,s.textDecorationLine].join('|')})));
 if(styles[0]!==styles[1])throw new Error(`styles differ: ${styles}`);
 await page.screenshot({path:`Screenshots/Search Consistency/${width}x${height}.png`});
 await directory.focus(); await page.keyboard.press('Enter'); await page.waitForURL('**/players');
 console.log(`${width}x${height}: matching styles, keyboard navigation works`);await page.close();
}
await browser.close();
