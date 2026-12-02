import { NextResponse } from 'next/server';
import { usernameError } from '../../../lib/profile/local-profile';

export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (usernameError(username)) return new Response('Profile unavailable', { status: 404 });
  const destination = new URL(`/@${encodeURIComponent(username.toLowerCase())}`, request.url);
  return NextResponse.redirect(destination, 308);
}
