import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { sendEmail } from '../../../../lib/email/resend';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const user = await userFromRequest(request);
  if (!user || !user.email) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });
  await sendEmail({ id: `account_created_${user.uid}`, to: user.email, uid: user.uid, subject: 'Welcome to Path to Pro', content: { title: 'Welcome to Path to Pro', intro: 'Your account is ready. Build your player profile, explore Masterclasses, and find your next step.', action: { label: 'Continue setup', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com'}/onboarding` }, kind: 'account-created' } });
  return NextResponse.json({ ok: true });
}
