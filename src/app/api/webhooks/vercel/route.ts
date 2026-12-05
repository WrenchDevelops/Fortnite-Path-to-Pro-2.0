import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { emailFrom, sendEmail } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const secret = process.env.VERCEL_WEBHOOK_SECRET || '';
  const signature = request.headers.get('x-vercel-signature') || '';
  if (!secret || !/^[a-f0-9]{40}$/i.test(signature)) return new NextResponse('Invalid signature', { status: 400 });
  const raw = await request.text();
  const expected = Buffer.from(createHmac('sha1', secret).update(raw).digest('hex'));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return new NextResponse('Invalid signature', { status: 401 });
  let event: { id?: string; type?: string; payload?: { deployment?: { id?: string; url?: string; name?: string; target?: string }; project?: { name?: string } } };
  try { event = JSON.parse(raw); } catch { return new NextResponse('Invalid payload', { status: 400 }); }
  if (event.type !== 'deployment.ready' || event.payload?.deployment?.target !== 'production') return NextResponse.json({ received: true, ignored: true });
  const recipients = (process.env.WEBSITE_ADMIN_EMAILS || '').split(',').map(emailFrom).filter((email): email is string => !!email);
  if (!recipients.length) return new NextResponse('Administrator recipients are not configured.', { status: 500 });
  const id = event.id || event.payload.deployment.id || event.payload.deployment.url || 'production';
  await Promise.all(recipients.map(to => sendEmail({ id: `vercel_${id}_${to}`, to, subject: 'Path to Pro production deployment is live', content: { title: 'A production deployment is live', intro: 'A new Path to Pro deployment completed successfully.', details: { Project: event.payload?.project?.name || event.payload?.deployment?.name || 'Path to Pro', URL: event.payload?.deployment?.url || 'Deployment details available in Vercel' }, kind: 'deployment' } })));
  return NextResponse.json({ received: true });
}
