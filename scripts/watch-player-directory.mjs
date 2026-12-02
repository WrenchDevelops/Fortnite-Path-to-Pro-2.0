import env from '@next/env';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
env.loadEnvConfig(process.cwd());
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== 'demo-path-to-pro') throw new Error('The directory watcher is restricted to isolated Firebase emulators until production review.');
const db=getFirestore(initializeApp({credential:applicationDefault(),projectId:'demo-path-to-pro'}));
const pending=new Map(); let stopped=false;
async function refresh(ref) {
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref); if (!snap.exists || snap.get('discoverable') !== true) return;
  const raw=snap.get('powerRanking'); const parsed=typeof raw==='string' && /^\d[\d,]*$/.test(raw.trim()) ? Number(raw.replace(/,/g,'')) : null;
  const rank=parsed!==null && Number.isSafeInteger(parsed) && parsed>=0 ? parsed : null;
  const high=rank===null?Number.MAX_SAFE_INTEGER:-rank, low=rank===null?Number.MAX_SAFE_INTEGER:rank;
  if (snap.get('directorySortHigh')!==high || snap.get('directorySortLow')!==low) tx.update(ref,{directorySortHigh:high,directorySortLow:low});
 });
}
function schedule(ref) {
 if (pending.has(ref.id)) { pending.get(ref.id).dirty=true; return; }
 const state={dirty:true}; pending.set(ref.id,state);
 void (async()=>{try { while(state.dirty && !stopped) {state.dirty=false; await refresh(ref);} } catch(err) {console.error('Directory sync failed:',err.message);process.exitCode=1;stop();} finally {pending.delete(ref.id);} })();
}
const unsubscribe=db.collection('users').onSnapshot(snapshot=>{for(const change of snapshot.docChanges()) if(change.type!=='removed') schedule(change.doc.ref);},error=>{console.error('Directory listener failed:',error.message);process.exitCode=1;stop();});
function stop(){if(stopped)return;stopped=true;unsubscribe();}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,stop);
console.log('Watching opted-in emulator profiles.');
