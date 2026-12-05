import 'server-only';
import { createHash } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { fortniteTrackerUrl } from '../profile/banner';
import { canonicalRegion, parsePowerRanking, regions, roles } from '../profile/options';
import { publicAvatarFromData, publicAvatarUrl } from '../sharing/public-profile';
import { usernameError } from '../profile/local-profile';
import type { DirectoryFilters } from './server';

type PreviewPlayer = { id:string; username:string; displayName:string; avatar:string; tier:null; region:string; role:string; pr:number|null; trackerUrl:string; completeness:number; profileLink:string; searchText:string; avatarSource:string; secondaryName:string };
let cache: { expires:number; players:PreviewPlayer[] } | null = null;
let inflight: Promise<PreviewPlayer[]> | null = null;
const clean=(v:unknown,max=80)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
function discordAvatar(d:Record<string,unknown>) { const id=clean(d.discordId,22), hash=clean(d.discordAvatar,34); return /^\d{5,22}$/.test(id)&&/^(a_)?[a-f0-9]{32}$/.test(hash)?`https://cdn.discordapp.com/avatars/${id}/${hash}.png`:''; }
function authPhoto(value:unknown) { try { const url=new URL(clean(value,1024)); return url.protocol==='https:' && !url.username && !url.password && !url.port && ['lh3.googleusercontent.com','avatars.githubusercontent.com','pbs.twimg.com'].includes(url.hostname) ? url.href : ''; } catch { return ''; } }
function prValue(value:unknown) { return parsePowerRanking(value); }
async function collect():Promise<PreviewPlayer[]> {
 const app=getFirebaseAdminApp(), auth=getAuth(app), db=getFirestore(app), result:PreviewPlayer[]=[]; let pageToken:string|undefined;
 do {
  const page=await auth.listUsers(200,pageToken);
  const refs=page.users.flatMap(u=>[db.collection('users').doc(u.uid),db.collection('accounts').doc(u.uid),db.collection('playerPrivateProfiles').doc(u.uid)]);
  const snapshots=refs.length?await db.getAll(...refs):[];
  page.users.forEach((u,i)=>{
   const current=snapshots[i*3].data() || {}, legacy=snapshots[i*3+1].data() || {}, prepared=snapshots[i*3+2].data() || {};
   const get=(key:string)=>current[key] ?? legacy[key] ?? prepared[key];
   const username=clean(get('username'),20), discord=clean(current.discordTag || legacy.discordTag || prepared.discordUsername,80), epic=clean(current.epicDisplayName || legacy.epicDisplayName || prepared.epicDisplayName,80);
   const name=clean(get('displayName'),40)||epic||discord||clean(u.displayName,40)||username||'Profile incomplete';
   const secondaryName=[discord,epic,username].find(value=>value && value.toLowerCase()!==name.toLowerCase())||'';
   const avatar=publicAvatarFromData({avatar:get('avatar'),discordId:current.discordId || legacy.discordId,discordAvatar:current.discordAvatar || legacy.discordAvatar},u.uid)||discordAvatar(current)||discordAvatar(legacy)||authPhoto(u.photoURL);
   const region=canonicalRegion(get('region')); const role=clean(get('mainRole')); const rank=prValue(get('powerRanking'));
   const safeRegion=regions.includes(region as typeof regions[number])?region:'', safeRole=roles.includes(role as typeof roles[number])?role:'';
   const score=[!!username,!!avatar,!!epic,!!discord,!!safeRegion,!!safeRole,rank!==null,!!clean(get('competitiveEarnings'))].filter(Boolean).length;
   const allowed=current.profileVisibility!=='private' && current.searchHidden!==true && current.discoverable===true && current.onboardingComplete===true && current.websiteOnboardingComplete===true && username && !usernameError(username);
   result.push({id:createHash('sha256').update(`preview\0${u.uid}`).digest('hex'),username,displayName:name,avatar:avatar ? 'available' : '',avatarSource:avatar,secondaryName,tier:null,region:safeRegion,role:safeRole,pr:rank,trackerUrl:fortniteTrackerUrl(get('trackerUrl'))||'',completeness:score,profileLink:allowed?`/@${encodeURIComponent(username)}`:'',searchText:[name,username,discord,epic].join(' ').toLowerCase()});
  });
  pageToken=page.pageToken;
 } while(pageToken);
 return result;
}
async function allPlayers() {
 if(cache && cache.expires>Date.now())return cache.players;
 if(!inflight)inflight=collect().then(players=>{cache={players,expires:Date.now()+120000};return players;}).finally(()=>{inflight=null;});
 return inflight;
}
export async function adminDirectory(filters:DirectoryFilters) {
 let players=(await allPlayers()).filter(p=>(!filters.query||p.searchText.includes(filters.query.toLowerCase()))&&(!filters.region||p.region===filters.region)&&(!filters.role||p.role===filters.role)&&(!filters.tier||filters.tier==='unverified')&&(!filters.min||(p.pr!==null&&p.pr>=Number(filters.min)))&&(!filters.max||(p.pr!==null&&p.pr<=Number(filters.max))));
 players=players.sort((a,b)=>filters.sort==='highest'?(a.pr===null?b.pr===null?0:1:b.pr===null?-1:b.pr-a.pr):filters.sort==='lowest'?(a.pr===null?b.pr===null?0:1:b.pr===null?-1:a.pr-b.pr):b.completeness-a.completeness || a.displayName.localeCompare(b.displayName)||a.id.localeCompare(b.id));
 const offset=filters.cursor && /^\d{1,6}$/.test(filters.cursor)?Number(filters.cursor):0, total=players.length;
 return {status:'ready' as const,preview:true as const,viewerTier:null,total,players:players.slice(offset,offset+24).map(({searchText,completeness,avatarSource,...p})=>p),nextCursor:offset+24<total?String(offset+24):null};
}
export async function isDirectoryAdmin(request:Request) {
 const header=request.headers.get('authorization')||''; if(!header.startsWith('Bearer '))return false;
 try {const token=await getAuth(getFirebaseAdminApp()).verifyIdToken(header.slice(7).trim(),true); return token.admin===true;} catch {return false;}
}

export async function previewAvatar(id:string) {
 if (!/^[a-f0-9]{64}$/.test(id)) return '';
 return (await allPlayers()).find(player=>player.id===id)?.avatarSource || '';
}
