import {test,expect} from '@playwright/test';
import {initializeApp as initAdmin, getApps} from 'firebase-admin/app';
import {getAuth as adminAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {initializeApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInAnonymously} from 'firebase/auth';
test.skip(process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099'||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8089','Requires isolated emulators');
test('administrator preview protects private data and paginates real account records',async()=>{
 const app=getApps().find(a=>a.name==='preview-tests')||initAdmin({projectId:'demo-path-to-pro'},'preview-tests');const auth=adminAuth(app),db=getFirestore(app);
 const web=initializeApp({apiKey:'demo-key',projectId:'demo-path-to-pro'},`preview-client-${Date.now()}`),client=getAuth(web);connectAuthEmulator(client,'http://127.0.0.1:9099',{disableWarnings:true});const me=(await signInAnonymously(client)).user;
 const userToken=await me.getIdToken();const base='http://127.0.0.1:5176/api/players/admin';
 expect((await fetch(base)).status).toBe(403);expect((await fetch(base,{headers:{authorization:`Bearer ${userToken}`}})).status).toBe(403);expect((await fetch(`${base}/avatar?id=none`,{headers:{authorization:`Bearer ${userToken}`}})).status).toBe(403);
 await auth.setCustomUserClaims(me.uid,{admin:true});const token=await me.getIdToken(true);const prefix=`p${Date.now().toString().slice(-7)}`;
 for(let i=0;i<28;i++){const uid=`${prefix}-${i}`;await auth.createUser({uid});await db.doc(`users/${uid}`).set({email:'private@example.test',discordTag:`${prefix}_${i}`,epicDisplayName:i===1?'WellKnown':'',discordId:'123456789012345678',discordAvatar:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',region:i===1?'Europe — EU':'',mainRole:i===1?'IGL':'',powerRanking:i===1?'1234':'',discoverable:false,profileVisibility:'private'});}
 const call=async(params='')=>{const r=await fetch(`${base}?q=${prefix}&${params}`,{headers:{authorization:`Bearer ${token}`}});expect(r.status).toBe(200);return r.json();};
 const page=await call();expect(page.total).toBe(28);expect(page.players).toHaveLength(24);expect(page.players[0].displayName).toBe('WellKnown');expect(page.players[0].profileLink).toBe('');expect(page.players[0].tier).toBeNull();expect(JSON.stringify(page)).not.toContain('private@example.test');expect(JSON.stringify(page)).not.toContain('123456789012345678');expect(JSON.stringify(page)).not.toContain(`${prefix}-1`);
 const next=await call(`cursor=${page.nextCursor}`);expect(next.players).toHaveLength(4);expect(next.nextCursor).toBeNull();
 const byRegion=await call(`region=${encodeURIComponent('Europe — EU')}`);expect(byRegion.players).toHaveLength(1);expect(byRegion.players[0].pr).toBe(1234);
 const byRole=await call('role=IGL&min=1200&max=1300');expect(byRole.total).toBe(1);
 const low=await call('sort=lowest');expect(low.players[0].pr).toBe(1234);
});
