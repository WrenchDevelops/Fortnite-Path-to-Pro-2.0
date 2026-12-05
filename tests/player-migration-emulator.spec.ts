import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as clientApp } from 'firebase/app';
import { connectAuthEmulator, getAuth as clientAuth, signInAnonymously } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore as clientFirestore } from 'firebase/firestore';

test.skip(process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099', 'Requires isolated Firebase emulators');
test('migration creates private UID records without overwriting accounts or prior profiles', async () => {
 const app = getApps().find(a => a.name === 'player-migration') || initializeApp({projectId:'demo-path-to-pro'},'player-migration');
 const db = getFirestore(app), auth = getAuth(app), uid = `player-migration-${Date.now()}`;
 await auth.createUser({uid});
 const account = db.doc(`users/${uid}`);
 await account.set({email:'private@example.test',credits:7,epicDisplayName:'Epic Player',discordId:'123456789012345678',discordAvatar:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'});
 const env = {...process.env,NEXT_PUBLIC_FIREBASE_PROJECT_ID:'demo-path-to-pro'};
 const run = (apply: boolean) => JSON.parse(execFileSync(process.execPath,['scripts/prepare-player-profiles.mjs',...(apply ? ['--apply'] : [])],{env,encoding:'utf8'}));
 const dry = run(false); expect(dry.created).toBe(0);
 run(true);
 const ref = db.doc(`playerPrivateProfiles/${uid}`), first = (await ref.get()).data();
 expect(first).toMatchObject({displayName:'Epic Player',discoveryConsent:false,onboardingComplete:false,websiteOnboardingComplete:false,avatar:'https://cdn.discordapp.com/avatars/123456789012345678/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'});
 expect(first).not.toHaveProperty('email'); expect(first).not.toHaveProperty('credits');
 await ref.update({displayName:'User edited'}); run(true);
 expect((await ref.get()).get('displayName')).toBe('User edited');
 expect((await account.get()).data()).toMatchObject({email:'private@example.test',credits:7});
 const web = clientApp({projectId:'demo-path-to-pro',apiKey:'demo-key'},`migration-web-${uid}`);
 const webAuth=clientAuth(web); connectAuthEmulator(webAuth,'http://127.0.0.1:9099',{disableWarnings:true}); await signInAnonymously(webAuth);
 const webDb=clientFirestore(web); connectFirestoreEmulator(webDb,'127.0.0.1',8089);
 await expect(getDoc(doc(webDb,`playerPrivateProfiles/${uid}`))).rejects.toMatchObject({code:'permission-denied'});
});

test('account consent is explicit and private onboarding hints are returned only to the owner', async () => {
 const web = clientApp({projectId:'demo-path-to-pro',apiKey:'demo-key'},`consent-web-${Date.now()}`);
 const webAuth=clientAuth(web); connectAuthEmulator(webAuth,'http://127.0.0.1:9099',{disableWarnings:true});
 const signed = await signInAnonymously(webAuth), uid=signed.user.uid, token=await signed.user.getIdToken();
 const app = getApps().find(a => a.name === 'player-migration') || initializeApp({projectId:'demo-path-to-pro'},'player-migration');
 const db=getFirestore(app); await db.doc(`playerPrivateProfiles/${uid}`).set({displayName:'Known name', discoveryConsent:false});
 const headers={authorization:`Bearer ${token}`}; const base='http://127.0.0.1:5176/api/account';
 const read=await fetch(base,{headers}); expect(read.status).toBe(200); expect((await read.json()).displayName).toBe('Known name');
 const incomplete=await fetch(base,{method:'PUT',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({onboardingComplete:false,powerRanking:'1,200'})});
 expect(incomplete.status).toBe(200); expect((await incomplete.json()).discoverable).toBe(false);
 const saved=await fetch(base,{method:'PUT',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({onboardingComplete:false,powerRanking:'1,200',trackerUrl:'https://fortnitetracker.com/profile/kbm/Known'})});
 expect(saved.status).toBe(200); expect((await saved.json()).discoverable).toBe(true);
 const record=await db.doc(`users/${uid}`).get(); expect(record.get('discoverable')).toBe(true); expect(record.get('searchPublic')).toBe(false); expect(record.get('directorySortHigh')).toBe(-1200); expect(record.get('directorySortLow')).toBe(1200);
 const ignoredOptOut=await fetch(base,{method:'PUT',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({discoverable:false})});
 expect(ignoredOptOut.status).toBe(200); expect((await db.doc(`users/${uid}`).get()).get('discoverable')).toBe(true);
});

test('directory pages sorted opted-in profiles with membership and privacy checks', async () => {
 const web = clientApp({projectId:'demo-path-to-pro',apiKey:'demo-key'},`directory-web-${Date.now()}`);
 const webAuth=clientAuth(web); connectAuthEmulator(webAuth,'http://127.0.0.1:9099',{disableWarnings:true});
 const signed=await signInAnonymously(webAuth), token=await signed.user.getIdToken();
 const app=getApps().find(a=>a.name==='player-migration') || initializeApp({projectId:'demo-path-to-pro'},'player-migration');
 const db=getFirestore(app), prefix=`qa${Date.now().toString().slice(-8)}`, course='bs64jytqsop75zzV5FKr';
 let batch=db.batch();
 batch.set(db.doc(`users/${signed.user.uid}`),{username:`${prefix}viewer`,onboardingComplete:true,websiteOnboardingComplete:true});
 batch.set(db.doc(`users/${signed.user.uid}/payments/test`),{courseId:course,entitlementKind:'one_time',reconciliationStatus:'confirmed'});
 for (let i=0;i<30;i++) {
  const uid=`${prefix}-${i}`, name=`${prefix}_${String(i).padStart(2,'0')}`, pr=1000+i;
  batch.set(db.doc(`users/${uid}`),{username:name,displayName:name,onboardingComplete:true,websiteOnboardingComplete:true,discoverable:true,profileVisibility:i===29?'private':'public',region:'Europe — EU',mainRole:'IGL',powerRanking:String(pr),trackerUrl:`https://fortnitetracker.com/profile/kbm/${name}`,directorySortHigh:-pr,directorySortLow:pr});
  if (i !== 27) batch.set(db.doc(`users/${uid}/payments/test`),{courseId:i===28?'P2HYKXsPngTDxPyidPzs':course,entitlementKind:'one_time',reconciliationStatus:'confirmed'});
  if (i===0) batch.set(db.doc(`chatBlocks/${signed.user.uid}/users/${uid}`),{blocked:true});
  if (i===1) batch.set(db.doc(`chatBlocks/${uid}/users/${signed.user.uid}`),{blocked:true});
 }
 await batch.commit();
 const get=async(params:string)=>{const res=await fetch(`http://127.0.0.1:5176/api/players?q=${prefix}&${params}`,{headers:{authorization:`Bearer ${token}`}});expect(res.status).toBe(200);return res.json();};
 const all=async(params:string)=>{let cursor='', players: {username:string;pr:number}[]=[]; for(let i=0;i<30;i++){const page=await get(`${params}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`); expect(page.status).toBe('ready'); expect(page.players.length).toBeLessThanOrEqual(24); players.push(...page.players); if(!page.nextCursor) return players; expect(page.nextCursor).not.toBe(cursor); cursor=page.nextCursor;} throw new Error('Pagination did not terminate');};
 const players=await all('sort=highest'); expect(players).toHaveLength(26); expect(players[0].pr).toBe(1027);
 expect(players.some(player=>player.username===`${prefix}_27`)).toBe(true);
 expect(new Set(players.map(p=>p.username)).size).toBe(26);
 const low=await all('sort=lowest&min=1010&max=1012'); expect(low.map(p=>p.pr)).toEqual([1010,1011,1012]);
 const none=await get('region=not-a-region'); expect(none.players).toHaveLength(0);
});
