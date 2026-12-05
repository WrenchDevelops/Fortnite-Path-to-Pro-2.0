import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { createCheckout } from '../../../../lib/payments/stripe-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to continue to payment.' }, { status: 401 });
    const body = await request.json().catch(() => null) as { items?: unknown } | null;
    const clientSecret = await createCheckout(user.uid, user.email, body?.items);
    return NextResponse.json({ clientSecret }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const safe = /^(Select|Invalid item|Duplicate|An item|Monthly and yearly|One-time purchases|Pricing is|The configured price|Premium discount|You already)/.test(message) ? message : 'Payment is unavailable right now.';
    return NextResponse.json({ message: safe }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
}
