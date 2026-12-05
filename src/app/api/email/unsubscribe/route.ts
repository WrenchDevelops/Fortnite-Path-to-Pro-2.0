import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { verifyPreferenceToken } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function params(request: Request) { const url = new URL(request.url); return { uid: url.searchParams.get('uid') || '', email: (url.searchParams.get('email') || '').toLowerCase(), token: url.searchParams.get('token') || '' }; }
function valid(data: ReturnType<typeof params>) { return /^[A-Za-z0-9_-]{1,128}$/.test(data.uid) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) && verifyPreferenceToken(data.uid, data.email, data.token); }
export async function GET(request: Request) {
  const data = params(request);
  if (!valid(data)) return new NextResponse('Invalid unsubscribe link.', { status: 400 });
  return new NextResponse(`<!doctype html><html><meta name="viewport" content="width=device-width"><title>Email preferences</title><body style="background:#07070A;color:#fff;font:16px Arial;padding:40px"><main style="max-width:480px;margin:auto;background:#0E0E11;padding:28px;border:1px solid #282834;border-radius:12px"><h1>Unsubscribe from updates</h1><p>Stop marketing and announcement emails from Path to Pro.</p><form method="post"><input type="hidden" name="uid" value="${data.uid}"><input type="hidden" name="email" value="${data.email}"><input type="hidden" name="token" value="${data.token}"><button style="background:#FCD23E;padding:12px 18px;border:0;border-radius:8px">Unsubscribe</button></form></main></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
  let data = params(request);
  if (request.headers.get('content-type')?.includes('application/x-www-form-urlencoded')) {
    const form = new URLSearchParams(await request.text()); data = { uid: form.get('uid') || '', email: (form.get('email') || '').toLowerCase(), token: form.get('token') || '' };
  }
  if (!valid(data)) return NextResponse.json({ error: 'Invalid unsubscribe request.' }, { status: 400 });
  await getFirestore(getFirebaseAdminApp()).collection('emailPreferences').doc(data.uid).set({ email: false, marketing: false, masterclass: false, productAnnouncements: false, unsubscribedAt: Date.now() }, { merge: true });
  if (request.headers.get('content-type')?.includes('application/x-www-form-urlencoded')) return new NextResponse('<!doctype html><title>Unsubscribed</title><p>You have been unsubscribed from Path to Pro email updates.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  return NextResponse.json({ ok: true });
}
