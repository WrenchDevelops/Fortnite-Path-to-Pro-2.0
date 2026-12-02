import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { claimCheckout, claimHistoricalPurchases } from '../../../../lib/payments/claims';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to claim a purchase.' }, { status: 401 });
    const body = await request.json().catch(() => null) as { sessionId?: unknown } | null;
    const result = body?.sessionId ? await claimCheckout(user.uid, user.email || '', user.email_verified === true, body.sessionId) : await claimHistoricalPurchases(user.uid, user.email || '', user.email_verified === true);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error && /^(Verify|Enter a valid|This purchase|This subscription|Purchase claims)/.test(error.message) ? error.message : 'Purchase claims are unavailable right now.';
    return NextResponse.json({ message }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
}
