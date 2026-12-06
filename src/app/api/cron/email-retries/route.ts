import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { sendEmail, type EmailContent } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const secret = process.env.EMAIL_RETRY_CRON_SECRET || '';
  const authorization = request.headers.get('authorization') || '';
  const received = Buffer.from(authorization.replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(secret);
  if (!secret || received.length !== expected.length || !timingSafeEqual(received, expected)) return new NextResponse('Unauthorized', { status: 401 });
  if (process.env.RESEND_EMAILS_ENABLED !== 'true' || process.env.RESEND_TEST_MODE === 'true') return NextResponse.json({ attempted: 0, disabled: true });
  const now = Date.now();
  const docs = await getFirestore(getFirebaseAdminApp()).collection('emailDeliveries').where('status', '==', 'retry').where('retryAt', '<=', now).limit(20).get();
  let attempted = 0;
  for (const doc of docs.docs) {
    const item = doc.get('retryPayload') as { id?: string; to?: string; subject?: string; content?: EmailContent; uid?: string | null; marketing?: boolean; previewTest?: boolean } | undefined;
    if (!item || typeof item.id !== 'string' || typeof item.to !== 'string' || typeof item.subject !== 'string' || !item.content) continue;
    attempted++;
    try { await sendEmail({ id: item.id, to: item.to, subject: item.subject, content: item.content, ...(item.uid ? { uid: item.uid } : {}), marketing: item.marketing === true, previewTest: item.previewTest === true }); } catch { /* delivery remains queued with its next retry time */ }
  }
  return NextResponse.json({ attempted });
}
