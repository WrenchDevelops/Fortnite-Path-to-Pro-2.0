import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { readActiveSubscriptions } from '../../../../lib/masterclasses-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ courses: [] });
    const courses = await readActiveSubscriptions(user.uid);
    return NextResponse.json({ courses }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Unable to read subscription status:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Subscription status could not be checked right now.' }, { status: 503 });
  }
}
