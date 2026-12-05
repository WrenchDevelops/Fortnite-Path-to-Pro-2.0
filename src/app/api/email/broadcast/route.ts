import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { userFromRequest } from '../../../../lib/account/server';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { renderEmail, type EmailKind } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const topics = new Set<EmailKind>(['announcement', 'masterclass']);
export async function POST(request: Request) {
  const user = await userFromRequest(request);
  if (!user || user.admin !== true) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const body = await request.json().catch(() => null) as { title?: unknown; intro?: unknown; subject?: unknown; kind?: unknown; url?: unknown; publish?: unknown } | null;
  if (!body || typeof body.title !== 'string' || body.title.length > 120 || typeof body.intro !== 'string' || body.intro.length > 2000 || typeof body.subject !== 'string' || body.subject.length > 150 || !topics.has(body.kind as EmailKind) || typeof body.url !== 'string') return NextResponse.json({ error: 'Invalid broadcast content.' }, { status: 400 });
  const audience = body?.kind === 'masterclass' ? (process.env.RESEND_MASTERCLASS_SEGMENT_ID || '') : (process.env.RESEND_ANNOUNCEMENTS_SEGMENT_ID || '');
  const key = process.env.RESEND_API_KEY || '';
  const from = process.env.RESEND_FROM_EMAIL || '';
  if (!audience || !key || !from) return NextResponse.json({ error: 'Configure the Resend segment, API key, and verified sender first.' }, { status: 503 });
  const publish = body.publish === true;
  if (publish && process.env.RESEND_EMAILS_ENABLED !== 'true') return NextResponse.json({ error: 'Broadcast sending is disabled.' }, { status: 409 });
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
  let target: URL;
  try { target = new URL(body.url); } catch { return NextResponse.json({ error: 'Invalid destination URL.' }, { status: 400 }); }
  if (target.origin !== base) return NextResponse.json({ error: 'Broadcast links must point to Path to Pro.' }, { status: 400 });
  const { html, text } = renderEmail({ title: body.title, intro: body.intro, action: { label: 'Read the update', url: target.href }, kind: body.kind as EmailKind });
  const content = html.replace('</body>', '<p style="color:#9494A8;font-size:12px">{{{RESEND_UNSUBSCRIBE_URL}}}</p></body>');
  const response = await fetch('https://api.resend.com/broadcasts', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ segmentId: audience, from, subject: body.subject, html: content, text: `${text}\n\n{{{RESEND_UNSUBSCRIBE_URL}}}`, send: publish }), signal: AbortSignal.timeout(15000) });
  const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
  if (!response.ok || !result.id) return NextResponse.json({ error: result.message || `Resend returned ${response.status}.` }, { status: 502 });
  await getFirestore(getFirebaseAdminApp()).collection('emailBroadcasts').doc(result.id).set({ resendId: result.id, subject: body.subject, kind: body.kind, status: publish ? 'sent' : 'draft', createdBy: user.uid, createdAt: Date.now() }, { merge: true });
  return NextResponse.json({ id: result.id, status: publish ? 'sent' : 'draft' });
}
