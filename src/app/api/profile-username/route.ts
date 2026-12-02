import { NextResponse } from 'next/server';
import { readAccount, userFromRequest } from '../../../lib/account/server';
import { claimUsername, heldOwnerId, type UsernameClaimResult } from '../../../lib/profile/username-registry';
import { usernameError } from '../../../lib/profile/local-profile';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../lib/firebase-admin';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get('username') || '';
  if (usernameError(username)) return NextResponse.json({ available: false, reason: 'invalid' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  try {
    const user = await userFromRequest(request);
    const [owner, account, legacy] = await Promise.all([heldOwnerId(username), user ? readAccount(user.uid) : null, user ? getFirestore(getFirebaseAdminApp()).collection('accounts').doc(user.uid).get() : null]);
    const legacyOwner = legacy?.get('ownerId');
    return NextResponse.json({ available: !owner || (!!account?.ownerId && owner === account.ownerId) || (typeof legacyOwner === 'string' && owner === legacyOwner) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ available: false, reason: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ ok: false, reason: 'unauthorized' }, { status: 401 });
  let body: { username?: unknown; ownerId?: unknown; revision?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ ok: false, reason: 'invalid' } satisfies UsernameClaimResult, { status: 400 }); }
  const [account, legacy] = await Promise.all([readAccount(user.uid), getFirestore(getFirebaseAdminApp()).collection('accounts').doc(user.uid).get()]);
  if (!account?.ownerId || body.ownerId !== account.ownerId) return NextResponse.json({ ok: false, reason: 'unauthorized' }, { status: 403 });
  const legacyOwner = legacy.get('ownerId');
  const result = await claimUsername(String(body.username ?? ''), account.ownerId, Number(body.revision), typeof legacyOwner === 'string' ? legacyOwner : '');
  const status = result.ok ? 200 : result.reason === 'taken' ? 409 : result.reason === 'unavailable' ? 503 : result.reason === 'stale' ? 409 : 400;
  return NextResponse.json(result, { status });
}
