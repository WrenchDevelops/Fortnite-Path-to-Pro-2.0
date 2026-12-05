import { createHmac, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function validSignature(raw: string, request: Request, secretValue: string) {
  const id = request.headers.get('svix-id') || '';
  const timestamp = request.headers.get('svix-timestamp') || '';
  const signatures = request.headers.get('svix-signature') || '';
  const seconds = Number(timestamp);
  if (!id || !Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300 || !secretValue.startsWith('whsec_')) return false;
  const secret = Buffer.from(secretValue.slice(6), 'base64');
  const digest = createHmac('sha256', secret).update(`${id}.${timestamp}.${raw}`).digest('base64');
  const expected = Buffer.from(digest);
  return signatures.split(' ').some(part => {
    const [version, value] = part.split(',', 2);
    const actual = Buffer.from(value || '');
    return version === 'v1' && expected.length === actual.length && timingSafeEqual(expected, actual);
  });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validSignature(raw, request, process.env.RESEND_WEBHOOK_SECRET || '')) return new NextResponse('Invalid signature', { status: 401 });
  let event: { type?: string; data?: { email?: string; unsubscribed?: boolean } };
  try { event = JSON.parse(raw); } catch { return new NextResponse('Invalid payload', { status: 400 }); }
  const eventId = request.headers.get('svix-id')!;
  const db = getFirestore(getFirebaseAdminApp());
  const ref = db.collection('resendWebhookEvents').doc(eventId.replace(/[^A-Za-z0-9_-]/g, '_'));
  if ((await ref.get()).exists) return NextResponse.json({ received: true, duplicate: true });
  if (event.type === 'contact.updated' && event.data?.unsubscribed === true && typeof event.data.email === 'string') {
    try {
      const user = await getAuth(getFirebaseAdminApp()).getUserByEmail(event.data.email);
      await db.collection('emailPreferences').doc(user.uid).set({ email: false, marketing: false, masterclassLessons: false, productAnnouncements: false, unsubscribedAt: Date.now() }, { merge: true });
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
      if (code !== 'auth/user-not-found') throw error;
    }
  }
  await ref.create({ type: event.type || 'unknown', processedAt: Date.now() });
  return NextResponse.json({ received: true });
}
