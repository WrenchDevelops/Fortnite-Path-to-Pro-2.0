import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { acceptTrioInviteLink, previewTrioInvite } from '../../../../lib/payments/trios';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token') || '';
  const preview = await previewTrioInvite(token);
  if (!preview) return NextResponse.json({ message: 'This invitation link is invalid or expired.' }, { status: 404 });
  return NextResponse.json(preview, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in first.' }, { status: 401 });
    const body = await request.json().catch(() => null) as { token?: unknown } | null;
    if (typeof body?.token !== 'string') return NextResponse.json({ message: 'This invitation link is invalid.' }, { status: 400 });
    return NextResponse.json(await acceptTrioInviteLink(user.uid, body.token), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'This invitation is no longer available.' }, { status: 409 });
  }
}
