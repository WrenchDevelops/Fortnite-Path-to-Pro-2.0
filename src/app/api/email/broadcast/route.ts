import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { userFromRequest } from '../../../../lib/account/server';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { renderEmail, type EmailContent, type EmailKind } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const topics = new Set<EmailKind>(['announcement', 'masterclass']);
export async function POST(request: Request) {
  const user = await userFromRequest(request);
  if (!user || user.admin !== true) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const body = await request.json().catch(() => null) as { title?: unknown; intro?: unknown; subject?: unknown; kind?: unknown; url?: unknown; actionLabel?: unknown; publish?: unknown; image?: unknown; imageAlt?: unknown; videoUrl?: unknown; videoImage?: unknown; videoImageAlt?: unknown; sections?: unknown } | null;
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
  const siteOrigin = new URL(base).origin;
  if (target.origin !== siteOrigin) return NextResponse.json({ error: 'Broadcast links must point to Path to Pro.' }, { status: 400 });
  if (body.actionLabel !== undefined && (typeof body.actionLabel !== 'string' || body.actionLabel.trim().length < 1 || body.actionLabel.length > 50)) return NextResponse.json({ error: 'Invalid CTA label.' }, { status: 400 });
  const allowedMediaOrigins = new Set([base, process.env.NEXT_PUBLIC_R2_PUBLIC_URL || 'https://pub-12e63c93dbd64b34bd295ff3bf7b338d.r2.dev']);
  const allowedMedia = (value: unknown) => { if (typeof value !== 'string') return undefined; try { const candidate = new URL(value); return candidate.protocol === 'https:' && allowedMediaOrigins.has(candidate.origin) ? candidate.href : undefined; } catch { return undefined; } };
  const allowedSiteLink = (value: unknown) => { const result = allowedMedia(value); return result && new URL(result).origin === siteOrigin ? result : undefined; };
  const image = body.image === undefined ? undefined : allowedMedia(body.image);
  const videoImage = body.videoImage === undefined ? undefined : allowedMedia(body.videoImage);
  const videoUrl = body.videoUrl === undefined ? undefined : allowedSiteLink(body.videoUrl);
  if ((body.image !== undefined && !image) || (body.videoImage !== undefined && !videoImage) || (body.videoUrl !== undefined && !videoUrl)) return NextResponse.json({ error: 'Email images must use approved public media and video previews must link to Path to Pro.' }, { status: 400 });
  const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
  const sectionValues = Array.isArray(body.sections) ? body.sections : [];
  const validSections = body.sections === undefined || (Array.isArray(body.sections) && sectionValues.length <= 6 && sectionValues.every(section => {
    if (!isRecord(section) || typeof section.title !== 'string' || section.title.length > 100 || typeof section.body !== 'string' || section.body.length > 500) return false;
    if (section.image !== undefined && !allowedMedia(section.image)) return false;
    if (section.url !== undefined && !allowedSiteLink(section.url)) return false;
    return true;
  }));
  if (!validSections) return NextResponse.json({ error: 'Invalid announcement sections.' }, { status: 400 });
  const sections = sectionValues.map(section => { const value = section as Record<string, unknown>; return { title: value.title as string, body: value.body as string, ...(allowedMedia(value.image) ? { image: allowedMedia(value.image) } : {}), ...(typeof value.imageAlt === 'string' ? { imageAlt: value.imageAlt.slice(0, 180) } : {}), ...(allowedSiteLink(value.url) ? { url: allowedSiteLink(value.url) } : {}) }; });
  const emailContent: EmailContent = { title: body.title, intro: body.intro, action: { label: typeof body.actionLabel === 'string' ? body.actionLabel.trim() : 'Read the update', url: target.href }, ...(image ? { image, imageAlt: typeof body.imageAlt === 'string' ? body.imageAlt.slice(0, 180) : 'Path to Pro announcement' } : {}), ...(videoUrl ? { videoUrl, ...(videoImage ? { videoImage, ...(typeof body.videoImageAlt === 'string' ? { videoImageAlt: body.videoImageAlt.slice(0, 180) } : {}) } : {}) } : {}), ...(sections.length ? { sections } : {}), kind: body.kind as EmailKind };
  const { html, text } = renderEmail(emailContent);
  const htmlWithUnsubscribe = html.replace('</body>', '<p style="color:#9494A8;font-size:12px">{{{RESEND_UNSUBSCRIBE_URL}}}</p></body>');
  const response = await fetch('https://api.resend.com/broadcasts', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ segmentId: audience, from, subject: body.subject, html: htmlWithUnsubscribe, text: `${text}\n\n{{{RESEND_UNSUBSCRIBE_URL}}}`, send: publish }), signal: AbortSignal.timeout(15000) });
  const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
  if (!response.ok || !result.id) return NextResponse.json({ error: result.message || `Resend returned ${response.status}.` }, { status: 502 });
  await getFirestore(getFirebaseAdminApp()).collection('emailBroadcasts').doc(result.id).set({ resendId: result.id, subject: body.subject, kind: body.kind, status: publish ? 'sent' : 'draft', createdBy: user.uid, createdAt: Date.now() }, { merge: true });
  return NextResponse.json({ id: result.id, status: publish ? 'sent' : 'draft' });
}
