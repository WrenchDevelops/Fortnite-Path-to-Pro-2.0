import 'server-only';

import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { usernameError } from './local-profile';

const names = 'profile_usernames';
const owners = 'profile_username_owners';
const ownerIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type UsernameClaimResult =
  | { ok: true }
  | { ok: false; reason: 'invalid' | 'taken' | 'stale' | 'unavailable' };

/** Owner recorded for a username, or an empty string when nobody holds it. */
export async function heldOwnerId(username: string) {
  if (usernameError(username)) return '';
  const snap = await getFirestore(getFirebaseAdminApp()).collection(names).doc(username.toLowerCase()).get();
  return snap.exists ? String(snap.get('ownerId') || '') : '';
}

/** Claim a username for one profile owner, releasing the name that owner currently holds. */
export async function claimUsername(username: string, ownerId: string, revision: number, legacyOwnerId = ''): Promise<UsernameClaimResult> {
  if (!ownerIdPattern.test(ownerId) || !Number.isSafeInteger(revision) || revision < 1) return { ok: false, reason: 'invalid' };
  if (!ownerIdPattern.test(legacyOwnerId)) legacyOwnerId = '';
  if (usernameError(username)) return { ok: false, reason: 'invalid' };
  const id = username.toLowerCase();
  try {
    const db = getFirestore(getFirebaseAdminApp());
    let outcome: 'ok' | 'taken' | 'stale' = 'ok';
    await db.runTransaction(async (transaction) => {
      const nameRef = db.collection(names).doc(id);
      const ownerRef = db.collection(owners).doc(ownerId);
      const nameSnap = await transaction.get(nameRef);
      const ownerSnap = await transaction.get(ownerRef);
      const held = ownerSnap.exists ? String(ownerSnap.get('username') || '') : '';
      const heldId = held.toLowerCase();
      const heldRef = heldId && heldId !== id && !usernameError(held) ? db.collection(names).doc(heldId) : null;
      const heldSnap = heldRef ? await transaction.get(heldRef) : null;
      const legacyRef = legacyOwnerId && legacyOwnerId !== ownerId ? db.collection(owners).doc(legacyOwnerId) : null;
      const legacySnap = legacyRef ? await transaction.get(legacyRef) : null;
      const storedRevision = ownerSnap.exists ? Number(ownerSnap.get('revision') || 0) : 0;
      if (revision < storedRevision) { outcome = 'stale'; return; }
      if (nameSnap.exists && nameSnap.get('ownerId') !== ownerId && nameSnap.get('ownerId') !== legacyOwnerId) { outcome = 'taken'; return; }
      if (heldRef && heldSnap?.exists && heldSnap.get('ownerId') === ownerId) transaction.delete(heldRef);
      if (legacyRef && legacySnap?.exists && String(legacySnap.get('username') || '').toLowerCase() === id && nameSnap.get('ownerId') === legacyOwnerId) transaction.delete(legacyRef);
      transaction.set(nameRef, { ownerId, username, updatedAt: FieldValue.serverTimestamp() });
      transaction.set(ownerRef, { username, revision, updatedAt: FieldValue.serverTimestamp() });
      outcome = 'ok';
    });
    return outcome === 'ok' ? { ok: true } : { ok: false, reason: outcome };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
