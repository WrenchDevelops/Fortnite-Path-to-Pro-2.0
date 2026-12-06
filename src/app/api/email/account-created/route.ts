import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { sendEmail } from '../../../../lib/email/resend';
import { readAccount } from '../../../../lib/account/server';
import { siteAsset } from '../../../../lib/site-assets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const user = await userFromRequest(request);
  if (!user || !user.email) return NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 });
  const profile = await readAccount(user.uid);
  const name = profile?.displayName || profile?.username || 'player';
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://fortnitepathtopro.com';
  await sendEmail({ id: `account_created_${user.uid}`, to: user.email, uid: user.uid, subject: 'Welcome to Path to Pro — your next move starts here', content: { title: `Welcome, ${name}`, intro: 'Your Path to Pro account is ready. Build your player profile, sharpen your game, and find your next competitive step.', recipientName: profile?.displayName || profile?.username || '', recipientAvatar: profile?.avatar, image: siteAsset('/discover/official-trailer.webp'), imageAlt: 'Fortnite Path to Pro competitive gaming', sections: [{ title: 'Masterclasses', body: 'Learn from focused gameplay lessons and creator breakdowns.', image: siteAsset('/discover/masterclasses.jpg'), imageAlt: 'Masterclass artwork', url: `${base}/masterclasses` }, { title: 'Find your trio', body: 'Meet players and build a roster around your region and role.', image: siteAsset('/discover/trio.jpg'), imageAlt: 'Trio Finder', url: `${base}/discover` }, { title: 'Get coached', body: 'Work directly with a coach on your gameplay and decisions.', image: siteAsset('/creators/deckzee.png'), imageAlt: 'Deckzee, Path to Pro coach', url: `${base}/coaching` }], action: { label: 'Get started', url: `${base}/onboarding` }, kind: 'account-created' } });
  return NextResponse.json({ ok: true });
}
