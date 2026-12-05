import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { userFromRequest } from '../../../../lib/account/server';
import { syncResendContact } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const defaults = { email: true, marketing: false, masterclassLessons: true, trioInvitations: true, trioActivity: true, messageRequests: true, newMessages: true, productAnnouncements: false, inApp: true };

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ error: 'Sign in to manage email preferences.' }, { status: 401 });
  const data = (await getFirestore(getFirebaseAdminApp()).collection('emailPreferences').doc(user.uid).get()).data() || {};
  return NextResponse.json({ ...defaults, ...data }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({ error: 'Sign in to manage email preferences.' }, { status: 401 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || Object.keys(body).some(key => !(key in defaults)) || Object.values(body).some(value => typeof value !== 'boolean')) return NextResponse.json({ error: 'Invalid email preferences.' }, { status: 400 });
  const update = { ...body, updatedAt: Date.now(), email: body.email ?? true };
  const db = getFirestore(getFirebaseAdminApp());
  const ref = db.collection('emailPreferences').doc(user.uid);
  await ref.set(update, { merge: true });
  const saved = { ...defaults, ...(await ref.get()).data() };
  if (user.email) await syncResendContact(user.email.toLowerCase(), user.name || '', saved, Object.hasOwn(body, 'email'));
  return NextResponse.json({ ok: true });
}
