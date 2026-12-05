import 'server-only';
import { createHash } from 'node:crypto';
import { getFirestore, type Transaction, type DocumentReference } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { readAccount } from '../account/server';
import { fortniteTrackerLinkHint, fortniteTrackerUrl } from '../profile/banner';
import { publicProfile, profileAssetUrl } from '../sharing/public-profile';
import { usernameError } from '../profile/local-profile';
import { ownedEvidenceKey } from './evidence';
import { evidenceRequired, isReportCategory, MAX_REPORT_EVIDENCE } from './reports';
import type { ChatPerson } from './types';
import { canInitiateTrioInvite } from '../players/permissions';
import { trioFinderEntitlement } from '../players/server';

export class ChatError extends Error { constructor(message: string, public status = 400) { super(message); } }
const db = () => getFirestore(getFirebaseAdminApp());
const pairId = (a: string, b: string) => createHash('sha256').update(JSON.stringify([a, b].sort())).digest('hex');
const validConversationId = (id: unknown): id is string => typeof id === 'string' && (/^[a-f0-9]{64}$/.test(id) || /^trio_[A-Za-z0-9_-]{1,128}$/.test(id));
const inbox = (uid: string, section: string, id: string) => db().collection('communicationInboxes').doc(uid).collection(section).doc(id);
const blockRef = (uid: string, other: string) => db().collection('chatBlocks').doc(uid).collection('users').doc(other);
const notificationRef = (uid: string) => db().collection('communicationInboxes').doc(uid).collection('notifications').doc();
const now = () => Date.now();

async function person(uid: string): Promise<ChatPerson> {
  const account = await readAccount(uid);
  if (!account?.onboardingComplete || !account.username || usernameError(account.username)) throw new ChatError('Complete your profile before using chat.', 403);
  const profile = await publicProfile(account.username);
  if (!profile) throw new ChatError('This profile is not available.', 404);
  return { uid, username: profile.username, name: profile.displayName, avatar: profile.avatar ? `${profileAssetUrl(profile.username)}/avatar` : '', region: profile.region, role: profile.mainRole };
}

async function targetFor(username: unknown): Promise<ChatPerson> {
  if (typeof username !== 'string' || usernameError(username)) throw new ChatError('Player not found.', 404);
  const publicData = await publicProfile(username);
  if (!publicData) throw new ChatError('Player not found.', 404);
  const owner = (await db().collection('profile_usernames').doc(username.toLowerCase()).get()).get('ownerId');
  if (typeof owner !== 'string' || !owner) throw new ChatError('Player not found.', 404);
  const current = await db().collection('users').where('ownerId', '==', owner).limit(2).get();
  if (current.size > 1) throw new ChatError('Player not found.', 404);
  let uid = current.docs[0]?.id;
  if (!uid) {
    const old = await db().collection('accounts').where('ownerId', '==', owner).limit(2).get();
    if (old.size !== 1) throw new ChatError('Player not found.', 404);
    uid = old.docs[0].id;
  }
  const target = await person(uid);
  if (target.username.toLowerCase() !== username.toLowerCase()) throw new ChatError('Player not found.', 404);
  return target;
}

function refs(a: string, b: string) {
  const id = pairId(a, b);
  return { id, request: db().collection('chatRequests').doc(id), conversation: db().collection('conversations').doc(id), firstBlock: blockRef(a, b), secondBlock: blockRef(b, a) };
}

function enforceRate(snapshot: FirebaseFirestore.DocumentSnapshot, limit: number, windowMs: number) {
  const time = now();
  const start = Number(snapshot.get('start') || 0);
  const count = time - start < windowMs ? Number(snapshot.get('count') || 0) : 0;
  if (count >= limit) throw new ChatError('Too many attempts. Please try again later.', 429);
  return { start: count ? start : time, count: count + 1 };
}
function rateRef(uid: string, action: string) { return db().collection('chatRateLimits').doc(`${uid}_${action}`); }
function alert(tx: Transaction, ref: DocumentReference, text: string, time: number) { tx.set(ref, { text, createdAt: time, read: false }); }

export async function pairStatus(uid: string, username: string) {
  const [me, other] = await Promise.all([person(uid), targetFor(username)]);
  if (me.uid === other.uid) return { status: 'self' };
  const r = refs(uid, other.uid);
  const [request, conversation, b1, b2] = await db().getAll(r.request, r.conversation, r.firstBlock, r.secondBlock);
  if (b1.exists || b2.exists) return { status: 'blocked', blockedByMe: b1.exists };
  if (conversation.get('active') === true) return { status: 'connected', conversationId: r.id };
  if (request.get('status') === 'pending') return { status: request.get('sender.uid') === uid ? 'outgoing' : 'incoming', requestId: r.id };
  return { status: 'none' };
}

async function createRequest(uid: string, username: unknown, kind: 'chat' | 'trio') {
  if (kind === 'trio' && !canInitiateTrioInvite(await trioFinderEntitlement(uid))) {
    throw new ChatError('Unlock a masterclass or Premium to invite players to your trio.', 403);
  }
  const [me, other] = await Promise.all([person(uid), targetFor(username)]);
  if (me.uid === other.uid) throw new ChatError('You cannot request a chat with yourself.');
  const r = refs(uid, other.uid), rate = rateRef(uid, 'requests'), n = notificationRef(other.uid);
  await db().runTransaction(async tx => {
    const [request, conversation, b1, b2, rateDoc] = await tx.getAll(r.request, r.conversation, r.firstBlock, r.secondBlock, rate);
    if (b1.exists || b2.exists) throw new ChatError('This request is unavailable.', 403);
    if (conversation.get('active') === true) throw new ChatError('You already have a conversation.', 409);
    if (request.get('status') === 'pending') throw new ChatError('A request is already pending.', 409);
    if (request.exists && now() - Number(request.get('updatedAt') || 0) < 86400000) throw new ChatError('Please wait before sending another request.', 429);
  const time = now(), value = { id: r.id, sender: me, recipient: other, kind, status: 'pending', updatedAt: time };
    const counter = enforceRate(rateDoc, 10, 3600000);
    tx.set(rate, counter); tx.set(r.request, value); tx.set(inbox(uid, 'requests', r.id), value); tx.set(inbox(other.uid, 'requests', r.id), value);
    alert(tx, n, `${me.name} sent you a chat request.`, time);
  });
  return { id: r.id };
}

export async function requestChat(uid: string, username: unknown) { return createRequest(uid, username, 'chat'); }

export async function requestTrioInvite(uid: string, username: unknown) { return createRequest(uid, username, 'trio'); }

export async function respond(uid: string, id: unknown, action: 'accept' | 'decline' | 'cancel') {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw new ChatError('Request not found.', 404);
  const req = db().collection('chatRequests').doc(id);
  await db().runTransaction(async tx => {
    const first = await tx.get(req); const data = first.data();
    if (!data || data.status !== 'pending') throw new ChatError('This request is no longer pending.', 409);
    const sender = data.sender as ChatPerson, recipient = data.recipient as ChatPerson;
    if (!sender?.uid || !recipient?.uid || pairId(sender.uid, recipient.uid) !== id || (action === 'cancel' ? sender.uid !== uid : recipient.uid !== uid)) throw new ChatError('Request not found.', 404);
    const r = refs(sender.uid, recipient.uid), n = notificationRef(action === 'cancel' ? recipient.uid : sender.uid);
    const [conversation, b1, b2] = await tx.getAll(r.conversation, r.firstBlock, r.secondBlock);
    if (b1.exists || b2.exists) throw new ChatError('This request is unavailable.', 403);
    const time = now(), status = action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'cancelled';
    const value = { ...data, status, updatedAt: time };
    tx.set(req, value); tx.set(inbox(sender.uid, 'requests', id), value); tx.set(inbox(recipient.uid, 'requests', id), value);
    if (action === 'accept') {
      if (conversation.get('active') === true) throw new ChatError('You already have a conversation.', 409);
      const members = [sender.uid, recipient.uid].sort();
      const received = conversation.get('received') || {};
      tx.set(r.conversation, { members, active: true, sequence: Number(conversation.get('sequence') || 0), lastRead: conversation.get('lastRead') || {}, received, readCounts: received, createdAt: conversation.get('createdAt') || time, updatedAt: time });
      tx.set(inbox(sender.uid, 'conversations', id), { id, peer: recipient, updatedAt: time, lastMessage: '', unread: 0, blocked: false });
      tx.set(inbox(recipient.uid, 'conversations', id), { id, peer: sender, updatedAt: time, lastMessage: '', unread: 0, blocked: false });
      alert(tx, n, `${recipient.name} accepted your chat request.`, time);
    }
  });
  return { id };
}

async function conversationAccess(tx: Transaction, id: string, uid: string) {
  const conversation = db().collection('conversations').doc(id);
  const snap = await tx.get(conversation), data = snap.data();
  const members = data?.members;
  if (!data || data.active !== true || !Array.isArray(members) || !members.includes(uid)) throw new ChatError('Conversation unavailable.', 403);
  if (data.type === 'trio') {
    const trioId = data.trioId;
    if (typeof trioId !== 'string' || members.length !== 3) throw new ChatError('Conversation unavailable.', 403);
    const [membership, trio] = await tx.getAll(db().collection('trioMemberships').doc(uid), db().collection('lockedTrios').doc(trioId));
    const live = trio.data();
    if (membership.get('trioId') !== trioId || live?.locked !== true || live.chatConversationId !== id || !Array.isArray(live.members) || live.members.length !== 3 || !live.members.includes(uid) || live.members.some((member: string) => !members.includes(member))) throw new ChatError('Conversation unavailable.', 403);
    return { conversation, data, other: null, members: members as string[], trio: true };
  }
  if (members.length !== 2) throw new ChatError('Conversation unavailable.', 403);
  const other = members.find((value: unknown) => value !== uid);
  if (typeof other !== 'string') throw new ChatError('Conversation unavailable.', 403);
  const [b1, b2] = await tx.getAll(blockRef(uid, other), blockRef(other, uid));
  if (b1.exists || b2.exists) throw new ChatError('Conversation unavailable.', 403);
  return { conversation, data, other, members: members as string[], trio: false };
}

export async function sendMessage(uid: string, id: unknown, body: unknown) {
  if (!validConversationId(id)) throw new ChatError('Conversation unavailable.', 404);
  if (typeof body !== 'string') throw new ChatError('Enter a message.');
  const text = body.replace(/\r\n?/g, '\n').trim();
  if (!text || text.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) throw new ChatError('Messages must be 1–2,000 characters.');
  const message = db().collection('conversations').doc(id).collection('messages').doc(), rate = rateRef(uid, 'messages');
  await db().runTransaction(async tx => {
    const { conversation, data, other, members } = await conversationAccess(tx, id, uid);
    const inboxRefs = members.map(member => inbox(member, 'conversations', id));
    const docs = await tx.getAll(...inboxRefs, rate);
    const rateDoc = docs[docs.length - 1];
    if (docs.slice(0, -1).some(doc => !doc.exists)) throw new ChatError('Conversation unavailable.', 403);
    const counter = enforceRate(rateDoc, 30, 60000), time = now(), sequence = Number(data.sequence || 0) + 1;
    const received = { ...(data.received || {}) };
    for (const member of members) if (member !== uid) received[member] = Number(received[member] || 0) + 1;
    tx.set(rate, counter); tx.set(message, { type: 'text', senderId: uid, text, createdAt: time, sequence, receivedSnapshot: received });
    tx.update(conversation, { sequence, received, updatedAt: time });
    for (let index = 0; index < members.length; index++) {
      const member = members[index], ref = inboxRefs[index];
      tx.update(ref, { updatedAt: time, lastMessage: text.slice(0, 120), ...(member === uid ? {} : { unread: Math.max(0, received[member] - Number(data.readCounts?.[member] || 0)) }) });
      if (member !== uid) alert(tx, notificationRef(member), `${data.type === 'trio' ? 'A teammate' : 'Your chat'} sent a message.`, time);
    }
  });
  return { id: message.id };
}

export async function markRead(uid: string, id: unknown, sequence: unknown, messageId: unknown) {
  if (!validConversationId(id) || !Number.isSafeInteger(sequence) || Number(sequence) < 1 || typeof messageId !== 'string' || !/^[a-zA-Z0-9]{20}$/.test(messageId)) throw new ChatError('Invalid read receipt.');
  await db().runTransaction(async tx => {
    const { conversation, data } = await conversationAccess(tx, id, uid);
    const [mine, message] = await tx.getAll(inbox(uid, 'conversations', id), conversation.collection('messages').doc(messageId));
    if (!message.exists || message.get('sequence') !== sequence || Number(sequence) > Number(data.sequence || 0)) throw new ChatError('Invalid read receipt.');
    const at = Number(sequence);
    const lastRead = { ...(data.lastRead || {}), [uid]: Math.max(Number(data.lastRead?.[uid] || 0), at) };
    const readCounts = { ...(data.readCounts || {}), [uid]: Math.max(Number(data.readCounts?.[uid] || 0), Number(message.get('receivedSnapshot')?.[uid] || 0)) };
    tx.update(conversation, { lastRead, readCounts });
    if (mine.exists) tx.update(mine.ref, { unread: Math.max(0, Number(data.received?.[uid] || 0) - readCounts[uid]) });
  });
}

export async function block(uid: string, id: unknown) {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw new ChatError('Conversation unavailable.', 404);
  await db().runTransaction(async tx => {
    const ref = db().collection('conversations').doc(id), req = db().collection('chatRequests').doc(id);
    const [snap, request] = await tx.getAll(ref, req);
    const data = snap.data(), requestData = request.data();
    const members = Array.isArray(data?.members) ? data.members : [requestData?.sender?.uid, requestData?.recipient?.uid];
    if (!members.includes(uid)) throw new ChatError('Conversation unavailable.', 403);
    const other = members.find((value: string) => value !== uid);
    if (typeof other !== 'string') throw new ChatError('Conversation unavailable.', 403);
    if (pairId(uid, other) !== id) throw new ChatError('Conversation unavailable.', 403);
    const time = now(); tx.set(blockRef(uid, other), { createdAt: time }); if (snap.exists) tx.update(ref, { active: false, updatedAt: time });
    tx.delete(inbox(uid, 'conversations', id)); tx.delete(inbox(other, 'conversations', id));
    tx.delete(inbox(uid, 'requests', id)); tx.delete(inbox(other, 'requests', id));
    if (request.exists) tx.update(req, { status: 'cancelled', updatedAt: time });
  });
}

export async function unblock(uid: string, username: unknown) {
  const other = await targetFor(username);
  if (uid === other.uid) throw new ChatError('Player not found.', 404);
  await blockRef(uid, other.uid).delete();
}

export async function blockedAccounts(uid: string) {
  const snapshot = await db().collection('chatBlocks').doc(uid).collection('users').orderBy('createdAt', 'desc').limit(200).get();
  const accounts = await Promise.all(snapshot.docs.map(async (blockDoc) => {
    try {
      const blocked = await person(blockDoc.id);
      return { username: blocked.username, displayName: blocked.name, avatar: blocked.avatar, blockedAt: Number(blockDoc.get('createdAt')) || null };
    } catch {
      return null;
    }
  }));
  return accounts.filter((account): account is NonNullable<typeof account> => account !== null);
}

export async function report(uid: string, id: unknown, reason: unknown, category: unknown = 'other', evidenceKeys: unknown = [], evidenceUrl: unknown = '', messageId?: unknown) {
  if (!validConversationId(id) || typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 1000) throw new ChatError('Describe the issue in 3–1,000 characters.');
  if (!isReportCategory(category)) throw new ChatError('Choose a report reason.');
  const keys = Array.isArray(evidenceKeys) ? evidenceKeys.map((key) => ownedEvidenceKey(uid, key)).filter((key): key is string => Boolean(key)) : [];
  if (keys.length !== (Array.isArray(evidenceKeys) ? evidenceKeys.length : 0) || keys.length > MAX_REPORT_EVIDENCE) {
    throw new ChatError(`Attach up to ${MAX_REPORT_EVIDENCE} screenshots from this session.`);
  }
  const tracker = typeof evidenceUrl === 'string' ? fortniteTrackerUrl(evidenceUrl) : null;
  if (typeof evidenceUrl === 'string' && evidenceUrl.trim() && !tracker) {
    throw new ChatError(fortniteTrackerLinkHint);
  }
  if (evidenceRequired(category) && keys.length === 0 && !tracker) {
    throw new ChatError('Add a Fortnite Tracker link or screenshot so admins can review the PR claim.');
  }
  const rate = rateRef(uid, 'reports'), reportRef = db().collection('chatReports').doc();
  await db().runTransaction(async tx => {
    const access = await conversationAccess(tx, id, uid);
    let reportedId = access.other;
    if (messageId !== undefined) {
      if (typeof messageId !== 'string' || !/^[a-zA-Z0-9]{20}$/.test(messageId)) throw new ChatError('Message not found.', 404);
      const message = await tx.get(access.conversation.collection('messages').doc(messageId));
      if (!message.exists || message.get('senderId') === uid || !access.members.includes(String(message.get('senderId')))) throw new ChatError('Message not found.', 404);
      reportedId = String(message.get('senderId'));
    }
    const snapshot = await tx.get(rate); const counter = enforceRate(snapshot, 10, 86400000);
    tx.set(rate, counter);
    tx.set(reportRef, {
      reporterId: uid,
      reportedId,
      ...(typeof messageId === 'string' ? { messageId } : {}),
      conversationId: id,
      category,
      reason: reason.trim(),
      evidenceKeys: keys,
      evidenceUrl: tracker || '',
      status: 'open',
      createdAt: now(),
    });
  });
  return { id: reportRef.id };
}

export async function markNotificationsRead(uid: string) {
  const items = await db().collection('communicationInboxes').doc(uid).collection('notifications').where('read', '==', false).limit(100).get();
  const batch = db().batch(); items.docs.forEach(item => batch.update(item.ref, { read: true })); await batch.commit();
}
