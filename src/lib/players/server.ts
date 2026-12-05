import 'server-only';
import { FieldPath, getFirestore, type DocumentData } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { masterclassCourseId } from '../masterclasses-server';
import { type PaymentRecord } from '../masterclass-access';
import { usernameError } from '../profile/local-profile';
import { fortniteTrackerUrl } from '../profile/banner';
import { canonicalRegion, parsePowerRanking, regions, roles } from '../profile/options';
import { trioFinderReady } from '../profile/trio-readiness';
import { publicAvatarFromData } from '../sharing/public-profile';
import { canBrowseDirectory, trioTier, type TrioTier } from './permissions';

function entitlementIds(): Record<TrioTier, string> { return { beginner: masterclassCourseId('beginner')!, intermediate: masterclassCourseId('intermediate')!, advanced: masterclassCourseId('advanced')!, fighting: masterclassCourseId('fighting')!, premium: process.env.TRIO_PREMIUM_PRODUCT_ID || '' }; }
function millis(value: unknown) { if (typeof value === 'number') return value; if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return value.toMillis() as number; return null; }
function payment(data: DocumentData): PaymentRecord {
 return { courseId:data.courseId, productId:data.productId, stableProductId:data.stableProductId, entitlementKind:data.entitlementKind, reconciliationStatus:data.reconciliationStatus, lifecycleStatus:data.lifecycleStatus, roomType:data.roomType, stripeSubscriptionId:data.stripeSubscriptionId, expiresAt:millis(data.expiresAt), accessEndsAt:millis(data.accessEndsAt) };
}
function text(value: unknown, limit = 80) { return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,limit) : ''; }
function list(value: unknown) { return Array.isArray(value) ? value.filter((v):v is string=>typeof v==='string') : []; }
function powerRank(value: unknown) { return parsePowerRanking(value); }
export type DirectoryFilters = { query:string; region:string; role:string; tier:string; min:string; max:string; sort:'highest'|'lowest'|'complete'; cursor:string };

/** Read entitlements from the server-owned payment subcollection for permission checks. */
export async function trioFinderEntitlement(uid: string): Promise<TrioTier | null> {
 if (process.env.TRIO_PAYMENT_RECORDS_TRUSTED !== 'true') return null;
 const db=getFirestore(getFirebaseAdminApp());
 const payments=await db.collection('users').doc(uid).collection('payments').get();
 return trioTier(payments.docs.map(doc=>payment(doc.data())),entitlementIds());
}

export async function directory(uid:string, filters:DirectoryFilters) {
 const db=getFirestore(getFirebaseAdminApp());
 if (process.env.TRIO_PAYMENT_RECORDS_TRUSTED !== 'true') {
  // An empty directory needs no entitlement decision and exposes no player data.
  const [current, legacy] = await Promise.all([db.collection('users').where('discoverable','==',true).limit(1).get(), db.collection('accounts').where('discoverable','==',true).limit(1).get()]);
  return current.empty && legacy.empty ? {status:'empty' as const} : {status:'unavailable' as const};
 }
 const viewerRef=db.collection('users').doc(uid);
 const [viewer,payments,blocks]=await Promise.all([viewerRef.get(),viewerRef.collection('payments').get(),db.collection('chatBlocks').doc(uid).collection('users').get()]);
 const viewerTier=trioTier(payments.docs.map(doc=>payment(doc.data())),entitlementIds());
  if (!canBrowseDirectory(viewerTier)) return {status:'locked' as const};
 const me=viewer.data() || {}, blockedUids=new Set(blocks.docs.map(doc=>doc.id));
 const blockedNames=new Set([...list(me.blockedUsernames),...list(me.blockedAccounts)].map(x=>x.toLowerCase()));
 const blockedOwners=new Set(list(me.blockedOwnerIds)), ownName=text(me.username,20).toLowerCase();
 const sortField=filters.sort==='lowest'?'directorySortLow':'directorySortHigh';
 let query=db.collection('users').where('discoverable','==',true).orderBy(sortField).orderBy(FieldPath.documentId());
 if (filters.cursor) {
  try { const cursor=JSON.parse(Buffer.from(filters.cursor,'base64url').toString('utf8')); if (cursor.sort!==filters.sort || typeof cursor.rank!=='number' || !Number.isFinite(cursor.rank) || typeof cursor.id!=='string' || !cursor.id || cursor.id.length>200) throw new Error('Invalid cursor'); query=query.startAfter(cursor.rank,cursor.id); } catch { throw new Error('Invalid directory cursor'); }
 }
 // Bound work even when many entries are filtered out. A continuation may yield an empty page.
 const snapshot=await query.limit(100).get(), found=[];
 let last:typeof snapshot.docs[number]|undefined;
 for (const doc of snapshot.docs) {
  last=doc;
  const d=doc.data(), username=text(d.username,20), owner=text(d.ownerId), rank=powerRank(d.powerRanking), region=canonicalRegion(d.region), role=roles.includes(d.mainRole)?d.mainRole as string:'';
  const name=text(d.displayName,40)||username;
  if (doc.id===uid || blockedUids.has(doc.id) || d.onboardingComplete!==true || d.websiteOnboardingComplete!==true || d.discoverable!==true || d.profileVisibility==='private' || d.searchHidden===true || !trioFinderReady({powerRanking:d.powerRanking, trackerUrl:d.trackerUrl}) || !username || usernameError(username) || blockedNames.has(username.toLowerCase()) || blockedOwners.has(owner) || list(d.blockedOwnerIds).includes(text(me.ownerId)) || list(d.blockedUsernames).map(x=>x.toLowerCase()).includes(ownName) || list(d.blockedAccounts).map(x=>x.toLowerCase()).includes(ownName)) continue;
  if (filters.query && !`${name} ${username}`.toLowerCase().includes(filters.query.toLowerCase())) continue;
  if ((filters.region && filters.region!==region)||(filters.role && filters.role!==role)) continue;
  if ((filters.min && (rank===null || rank<Number(filters.min)))||(filters.max && (rank===null || rank>Number(filters.max)))) continue;
  const [targetPayments,reverseBlock]=await Promise.all([db.collection('users').doc(doc.id).collection('payments').get(),db.collection('chatBlocks').doc(doc.id).collection('users').doc(uid).get()]);
  if (reverseBlock.exists) continue;
  const tier=trioTier(targetPayments.docs.map(record=>payment(record.data())),entitlementIds());
  if (filters.tier && filters.tier!==tier) continue;
  found.push({username,displayName:name,avatar:publicAvatarFromData(d,doc.id)?`/profile/${encodeURIComponent(username)}/avatar`:'',tier,region:regions.includes(region as typeof regions[number])?region:'',role,pr:rank,trackerUrl:fortniteTrackerUrl(d.trackerUrl)||''});
  if (found.length===24) break;
 }
 const hasMore=!!last && (last.id!==snapshot.docs.at(-1)?.id || snapshot.size===100);
 const nextCursor=hasMore && last ? Buffer.from(JSON.stringify({sort:filters.sort,rank:last.get(sortField),id:last.id})).toString('base64url') : null;
 return {status:'ready' as const,viewerTier,players:found,nextCursor};
}
