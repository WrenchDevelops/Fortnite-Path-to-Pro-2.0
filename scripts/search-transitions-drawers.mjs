import { chromium } from '@playwright/test';
import nextEnv from '@next/env';
import fs from 'node:fs';
nextEnv.loadEnvConfig(process.cwd());const browser=await chromium.launch();fs.mkdirSync('Screenshots/Search Transitions',{recursive:true});
const player={id:'p',category:'players',title:'Player One',href:'/@playerone',image:null,images:[],detail:'',actions:[]}, course={id:'m',category:'masterclass',title:'Beginner Masterclass',href:'/beginner',image:null,images:[],detail:'',actions:[]};
const categories=[{id:'all',label:'All',available:true},{id:'players',label:'Players',available:true},{id:'masterclass',label:'Masterclass',available:true}];
function group(category){return {category,title:category==='players'?'1 player':'1 masterclass',seeAll:false,hits:[category==='players'?player:course],nextCursor:null,error:null,unavailable:null};}
for(const [width,height] of [[1920,1080],[1440,900],[390,844]]) {
 const page=await browser.newPage({viewport:{width,height}});await page.route('**/api/search?*',route=>{const category=new URL(route.request().url()).searchParams.get('category')||'all';return route.fulfill({json:{query:'',category,categories,groups:category==='all'?[group('players'),group('masterclass')]:[group(category)]}})});
 await page.goto('http://127.0.0.1:5173/discover');await page.evaluate(async key=>{const request=indexedDB.open('firebaseLocalStorageDb',1);await new Promise((resolve,reject)=>{request.onupgradeneeded=()=>request.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});request.onsuccess=resolve;request.onerror=reject});const db=request.result,tx=db.transaction('firebaseLocalStorage','readwrite');tx.objectStore('firebaseLocalStorage').put({fbase_key:key,value:{uid:'test-user',emailVerified:false,isAnonymous:false,providerData:[],stsTokenManager:{accessToken:'test',refreshToken:'test',expirationTime:Date.now()+3600000}}});await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject});db.close();},`firebase:authUser:${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}:path-to-pro-web`);await page.reload();
 for(const drawer of ['Cart','Chat','Notifications']) {await page.getByRole('button',{name:drawer,exact:true}).click();await page.keyboard.press('Control+k');const dialog=page.getByRole('dialog',{name:'Search Path to Pro'});await dialog.getByText('Player One').waitFor();await dialog.getByRole('tab',{name:'Masterclass'}).click();await dialog.getByText('Beginner Masterclass').waitFor();await page.screenshot({path:`Screenshots/Search Transitions/${width}x${height}-${drawer}.png`});await page.keyboard.press('Escape');await page.keyboard.press('Escape');}
 console.log(`${width}x${height}: drawer states checked`);await page.close();
}
await browser.close();
