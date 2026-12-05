import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { getFirestore, type DocumentData } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { heldOwnerId } from '../profile/username-registry';
import { readAccount } from '../account/server';
import { trioFinderEntitlement } from '../players/server';
import { accessForCourse, hasCourseAccess, type PaymentRecord } from '../masterclass-access';

const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
export const TRIO_INVITATION_TTL_MS = 48 * 60 * 60 * 1000;
const inviteTokenPattern = /^[A-Za-z0-9_-]{32,128}$/;

function inviteHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function newInviteToken() {
  return randomBytes(32).toString('base64url');
}

function paymentTime(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return value.toMillis() as number;
  return null;
}

export type TrioInvitation = { uid: string; createdAt: number; expiresAt: number };
export type TrioInvitePreview = { trioId: string; ownerName: string; expiresAt: number };
export type TrioSummary = {
  id: string;
  role: 'owner' | 'member' | 'invited';
  locked: boolean;
  memberCount: number;
  invitationCount: number;
  members: string[];
  invitations: TrioInvitation[];
  confirmations: string[];
  memberProfiles?: { id: string; name: string; username: string; avatar: string }[];
};

function invitationList(value: unknown, now = Date.now()): TrioInvitation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === 'string' && validId(item)) return [{ uid: item, createdAt: now, expiresAt: now + TRIO_INVITATION_TTL_MS }];
    if (!item || typeof item !== 'object') return [];
    const candidate = item as { uid?: unknown; createdAt?: unknown; expiresAt?: unknown };
    if (!validId(candidate.uid)) return [];
    const createdAt = typeof candidate.createdAt === 'number' ? candidate.createdAt : now;
    const expiresAt = typeof candidate.expiresAt === 'number' ? candidate.expiresAt : createdAt + TRIO_INVITATION_TTL_MS;
    return [{ uid: candidate.uid, createdAt, expiresAt }];
  });
}

function activeInvitations(value: unknown, now = Date.now()) {
  return invitationList(value, now).filter((invitation) => invitation.expiresAt > now);
}

function summary(id: string, trio: DocumentData, uid: string, now = Date.now()): TrioSummary {
  const members = Array.isArray(trio.members) ? trio.members.filter(validId) : [];
  const invitations = activeInvitations(trio.invitations, now);
  const confirmations = Array.isArray(trio.confirmations) ? trio.confirmations.filter((member): member is string => validId(member) && members.includes(member)) : [];
  return { id, role: trio.ownerId === uid ? 'owner' : members.includes(uid) ? 'member' : 'invited', locked: trio.locked === true, memberCount: members.length, invitationCount: invitations.length, members, invitations, confirmations };
}

/** All membership mutations are server-only, and locking requires three distinct consenting users. */
export async function updateTrio(uid: string, body: unknown) {
  if (!body || typeof body !== 'object') throw new Error('Invalid request.');
  const input = body as { action?: unknown; trioId?: unknown; memberId?: unknown; username?: unknown };
  const db = getFirestore(getFirebaseAdminApp());
  if (input.action === 'create') {
    const ref = db.collection('lockedTrios').doc();
    await db.runTransaction(async tx => {
      const [membership, joined] = await Promise.all([tx.get(db.collection('trioMemberships').doc(uid)), tx.get(db.collection('lockedTrios').where('members', 'array-contains', uid).limit(1))]);
      if (membership.exists || !joined.empty) throw new Error('You already belong to a trio.');
      tx.create(ref, { ownerId: uid, members: [uid], invitations: [], invitationIds: [], confirmations: [], locked: false, createdAt: Date.now() });
    });
    return { trioId: ref.id };
  }
  if (input.action === 'create-link') {
    if (process.env.TRIO_PAYMENT_RECORDS_TRUSTED !== 'true') throw new Error('Invitations are temporarily unavailable.');
    const payments = await db.collection('users').doc(uid).collection('payments').get();
    const courseIds = ['bs64jytqsop75zzV5FKr', 'YptLrG7dRXf5As19GEks', 'P2HYKXsPngTDxPyidPzs', 'tO4MriPtFjmoksUbpXdQ'];
    const records = payments.docs.map(doc => {
      const data = doc.data();
      return { ...data, expiresAt: paymentTime(data.expiresAt), accessEndsAt: paymentTime(data.accessEndsAt), gracePeriodEndsAt: paymentTime(data.gracePeriodEndsAt) } as PaymentRecord;
    }).filter(record => record.roomType !== 'trio');
    const ownsMasterclass = courseIds.some(courseId => hasCourseAccess(accessForCourse(courseId, records)));
    if (!ownsMasterclass) throw new Error('Unlock a masterclass before inviting a free teammate.');
    if (!validId(input.trioId)) throw new Error('Invalid trio.');
    const trioRef = db.collection('lockedTrios').doc(input.trioId);
    const token = newInviteToken();
    const inviteRef = db.collection('trioInviteLinks').doc(inviteHash(token));
    await db.runTransaction(async (tx) => {
      const trio = (await tx.get(trioRef)).data();
      if (!trio || trio.ownerId !== uid || trio.locked || !Array.isArray(trio.members) || !trio.members.includes(uid)) throw new Error('Link invitations are unavailable.');
      const invitations = activeInvitations(trio.invitations);
      const members = trio.members.filter(validId);
      if (members.length + invitations.length >= 3) throw new Error('Your trio has no open spots.');
      tx.create(inviteRef, { trioId: trioRef.id, ownerId: uid, createdAt: Date.now(), expiresAt: Date.now() + TRIO_INVITATION_TTL_MS, status: 'active' });
    });
    return { trioId: input.trioId, inviteToken: token, expiresAt: Date.now() + TRIO_INVITATION_TTL_MS };
  }
  if (!validId(input.trioId)) throw new Error('Invalid trio.');
  if (input.action === 'invite' && !(await trioFinderEntitlement(uid))) throw new Error('Unlock a masterclass or Premium to invite players to your trio.');
  if (input.action === 'invite' && typeof input.username === 'string') {
    const ownerId = await heldOwnerId(input.username.trim());
    const users = ownerId ? await db.collection('users').where('ownerId', '==', ownerId).limit(2).get() : null;
    if (!users || users.size !== 1) throw new Error('Player not found.');
    input.memberId = users.docs[0].id;
  }
  const trioRef = db.collection('lockedTrios').doc(input.trioId);
  const trioConversationId = `trio_${input.trioId}_${randomBytes(8).toString('hex')}`;
  return db.runTransaction(async (tx) => {
    const trio = (await tx.get(trioRef)).data();
    if (!trio || !Array.isArray(trio.members) || !trio.members.every(validId)) throw new Error('Trio unavailable.');
    const members = trio.members as string[];
    if (members.length > 3 || new Set(members).size !== members.length) throw new Error('Trio roster is invalid.');
    const now = Date.now();
    const invitations = activeInvitations(trio.invitations, now);
    const invitationIds = invitations.map((invitation) => invitation.uid);
    const confirmations = Array.isArray(trio.confirmations) ? trio.confirmations.filter((member): member is string => validId(member) && members.includes(member)) : [];
    const persistInvitations = () => tx.update(trioRef, { invitations, invitationIds });
    if (input.action === 'invite') {
      if (!validId(input.memberId)) throw new Error('Only eligible players can join a trio.');
      if (trio.ownerId !== uid || trio.locked || members.includes(input.memberId) || invitationIds.includes(input.memberId) || members.length + invitationIds.length >= 3 || (await tx.get(db.collection('trioMemberships').doc(input.memberId))).exists) throw new Error('Invitation unavailable.');
      const next = { uid: input.memberId, createdAt: now, expiresAt: now + TRIO_INVITATION_TTL_MS };
      tx.update(trioRef, { invitations: [...invitations, next], invitationIds: [...invitationIds, next.uid] });
    } else if (input.action === 'accept') {
      const [membership, joined] = await Promise.all([tx.get(db.collection('trioMemberships').doc(uid)), tx.get(db.collection('lockedTrios').where('members', 'array-contains', uid).limit(1))]);
      if (trio.locked || !invitationIds.includes(uid) || members.length >= 3 || membership.exists || !joined.empty) throw new Error('Invitation unavailable.');
      tx.update(trioRef, { members: [...members, uid], invitations: invitations.filter((invitation) => invitation.uid !== uid), invitationIds: invitationIds.filter((member) => member !== uid), confirmations: confirmations.filter((member) => members.includes(member)) });
    } else if (input.action === 'decline') {
      if (trio.locked || !invitationIds.includes(uid)) throw new Error('Invitation unavailable.');
      tx.update(trioRef, { invitations: invitations.filter((invitation) => invitation.uid !== uid), invitationIds: invitationIds.filter((member) => member !== uid) });
    } else if (input.action === 'clear-invitations') {
      if (trio.ownerId !== uid || trio.locked) throw new Error('Invitations unavailable.');
      tx.update(trioRef, { invitations: [], invitationIds: [] });
    } else if (input.action === 'lock' || input.action === 'confirm') {
      if (trio.locked || !members.includes(uid) || members.length !== 3 || new Set(members).size !== 3 || invitationIds.length) throw new Error('Three accepted members are required before confirming.');
      if (input.action === 'lock' && trio.ownerId !== uid) throw new Error('Only the trio owner can lock the trio.');
      const nextConfirmations = confirmations.includes(uid) ? confirmations : [...confirmations, uid];
      if (nextConfirmations.length < 3) {
        tx.update(trioRef, { confirmations: nextConfirmations });
        return { trioId: trioRef.id, locked: false };
      }
      const membershipRefs = members.map((member) => db.collection('trioMemberships').doc(member));
      const existing = await tx.getAll(...membershipRefs);
      if (existing.some((record) => record.exists)) throw new Error('A member already belongs to a locked trio.');
      for (const ref of membershipRefs) tx.create(ref, { trioId: trioRef.id });
      tx.update(trioRef, { confirmations: nextConfirmations, locked: true, lockedAt: now, chatConversationId: trioConversationId });
      const conversationRef = db.collection('conversations').doc(trioConversationId);
      tx.set(conversationRef, { type: 'trio', trioId: trioRef.id, members: [...members].sort(), active: true, sequence: 0, lastRead: {}, received: {}, readCounts: {}, createdAt: now, updatedAt: now });
      for (const member of members) {
        tx.set(db.collection('communicationInboxes').doc(member).collection('conversations').doc(trioConversationId), { id: trioConversationId, type: 'trio', trioId: trioRef.id, memberIds: [...members].sort(), peer: { uid: 'trio', username: '', name: 'Your trio', avatar: '', region: '', role: '' }, updatedAt: now, lastMessage: '', unread: 0, blocked: false });
      }
      return { trioId: trioRef.id, locked: true };
    } else if (input.action === 'leave' || input.action === 'split' || input.action === 'disband') {
      if (!members.includes(uid)) throw new Error('Trio unavailable.');
      if (input.action === 'leave' && trio.locked && trio.ownerId === uid) throw new Error('The captain must disband the locked trio.');
      if (input.action === 'split' && (!trio.locked || trio.ownerId === uid)) throw new Error('Only a teammate can split from a locked trio.');
      if (input.action === 'disband' && trio.ownerId !== uid) throw new Error('Only the captain can disband this trio.');
      const membershipRefs = members.map((member) => db.collection('trioMemberships').doc(member));
      const records = await tx.getAll(...membershipRefs);
      records.forEach((record, index) => { if (record.get('trioId') === trioRef.id) tx.delete(membershipRefs[index]); });
      const remainingMembers = input.action === 'disband' ? [] : members.filter((member) => member !== uid);
      const nextOwnerId = input.action === 'disband' ? '' : trio.ownerId === uid ? (remainingMembers[0] || '') : trio.ownerId;
      tx.update(trioRef, { members: remainingMembers, invitations: [], invitationIds: [], confirmations: [], locked: false, ownerId: nextOwnerId });
      const oldConversationId = typeof trio.chatConversationId === 'string' ? trio.chatConversationId : '';
      const conversationRef = oldConversationId ? db.collection('conversations').doc(oldConversationId) : null;
      if (conversationRef) tx.set(conversationRef, { active: false, updatedAt: now, revokedAt: now }, { merge: true });
      for (const member of members) if (oldConversationId) tx.delete(db.collection('communicationInboxes').doc(member).collection('conversations').doc(oldConversationId));
    } else throw new Error('Invalid request.');
    if (input.action !== 'invite' && input.action !== 'accept' && input.action !== 'decline' && input.action !== 'clear-invitations' && input.action !== 'leave' && input.action !== 'split' && input.action !== 'disband') persistInvitations();
    return { trioId: trioRef.id, action: String(input.action), ...(input.action === 'invite' && validId(input.memberId) ? { invitedUid: input.memberId, inviteCreatedAt: now } : {}), ...(input.action === 'accept' ? { acceptedUid: uid, memberIds: [...members, uid], acceptedAt: now } : {}) };
  });
}

export async function previewTrioInvite(token: string): Promise<TrioInvitePreview | null> {
  if (!inviteTokenPattern.test(token)) return null;
  const db = getFirestore(getFirebaseAdminApp());
  const invite = await db.collection('trioInviteLinks').doc(inviteHash(token)).get();
  const data = invite.data();
  if (!invite.exists || !data || data.status !== 'active' || typeof data.trioId !== 'string' || typeof data.expiresAt !== 'number' || data.expiresAt <= Date.now()) return null;
  const trio = await db.collection('lockedTrios').doc(data.trioId).get();
  const previewMembers = trio.get('members');
  if (!trio.exists || trio.get('locked') === true || trio.get('ownerId') !== data.ownerId || !validId(trio.get('ownerId')) || !Array.isArray(previewMembers) || previewMembers.length === 0 || !previewMembers.includes(trio.get('ownerId'))) return null;
  const owner = await readAccount(String(data.ownerId || ''));
  return { trioId: data.trioId, ownerName: owner?.displayName || owner?.username || 'A masterclass owner', expiresAt: data.expiresAt };
}

export async function acceptTrioInviteLink(uid: string, token: string) {
  if (!inviteTokenPattern.test(token)) throw new Error('This invitation link is invalid or expired.');
  const db = getFirestore(getFirebaseAdminApp());
  const inviteRef = db.collection('trioInviteLinks').doc(inviteHash(token));
  return db.runTransaction(async (tx) => {
    const invite = (await tx.get(inviteRef)).data();
    if (!invite || invite.status !== 'active' || typeof invite.trioId !== 'string' || typeof invite.expiresAt !== 'number' || invite.expiresAt <= Date.now()) throw new Error('This invitation link is invalid or expired.');
    const trioRef = db.collection('lockedTrios').doc(invite.trioId);
    const trio = (await tx.get(trioRef)).data();
    const membershipRef = db.collection('trioMemberships').doc(uid);
    const [membership, joined] = await Promise.all([tx.get(membershipRef), tx.get(db.collection('lockedTrios').where('members', 'array-contains', uid).limit(1))]);
    if (!trio || trio.locked || membership.exists || !joined.empty || !validId(trio.ownerId) || trio.ownerId !== invite.ownerId) throw new Error('You already belong to a trio or this invitation is no longer available.');
    const members = Array.isArray(trio.members) ? trio.members.filter(validId) : [];
    if (!members.includes(trio.ownerId)) throw new Error('This invitation is no longer available.');
    const invitations = activeInvitations(trio.invitations);
    if (members.length + invitations.length >= 3 || members.includes(uid)) throw new Error('This trio has no open spots.');
    const confirmations = Array.isArray(trio.confirmations) ? trio.confirmations.filter((member): member is string => validId(member) && members.includes(member)) : [];
    tx.update(trioRef, { members: [...members, uid], confirmations });
    tx.update(inviteRef, { status: 'accepted', acceptedBy: uid, acceptedAt: Date.now() });
    return { trioId: invite.trioId };
  });
}

export async function listTrios(uid: string) {
  const db = getFirestore(getFirebaseAdminApp());
  const [joined, invited, legacyInvited] = await Promise.all([
    db.collection('lockedTrios').where('members', 'array-contains', uid).get(),
    db.collection('lockedTrios').where('invitationIds', 'array-contains', uid).get(),
    db.collection('lockedTrios').where('invitations', 'array-contains', uid).get(),
  ]);
  const docs = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
  [...joined.docs, ...invited.docs, ...legacyInvited.docs].forEach((doc) => docs.set(doc.id, doc));
  const now = Date.now();
  const results = [...docs.values()].map((doc) => {
    const invitations = activeInvitations(doc.get('invitations'), now);
    return summary(doc.id, { ...doc.data(), invitations }, uid, now);
  });
  const memberIds = [...new Set(results.flatMap((trio) => trio.members))];
  const profiles = await Promise.all(memberIds.map(async (memberId) => {
    const profile = await readAccount(memberId);
    return [memberId, { id: memberId, name: profile?.displayName || (profile?.username ? `@${profile.username}` : 'Path to Pro player'), username: profile?.username || '', avatar: profile?.avatar || '' }] as const;
  }));
  const profileMap = new Map(profiles);
  return results.map((trio) => ({ ...trio, memberProfiles: trio.members.map((memberId) => profileMap.get(memberId) || { id: memberId, name: 'Path to Pro player', username: '', avatar: '' }) }));
}

export async function lockedTrioPeers(uid: string): Promise<string[]> {
  const db = getFirestore(getFirebaseAdminApp());
  const membership = await db.collection('trioMemberships').doc(uid).get();
  const trioId = membership.get('trioId');
  if (!validId(trioId)) return [];
  const trio = (await db.collection('lockedTrios').doc(trioId).get()).data();
  if (!trio || trio.locked !== true || !Array.isArray(trio.members) || trio.members.length !== 3 || !trio.members.every(validId) || new Set(trio.members).size !== 3 || !trio.members.includes(uid)) return [];
  return trio.members.filter((member: string) => member !== uid);
}

export async function activeLockedTrio(uid: string, trioId: string) {
  const db = getFirestore(getFirebaseAdminApp());
  const [membership, trio] = await Promise.all([db.collection('trioMemberships').doc(uid).get(), db.collection('lockedTrios').doc(trioId).get()]);
  const data = trio.data(), members = data?.members;
  return membership.get('trioId') === trioId && data?.locked === true && Array.isArray(members) && members.length === 3 && members.includes(uid) && members.every(validId) && new Set(members).size === 3 ? members as string[] : null;
}
