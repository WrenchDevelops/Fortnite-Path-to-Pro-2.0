import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../lib/account/server';
import { billingSnapshot, changeSubscriptionCancellation } from '../../../../../lib/payments/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to manage subscriptions.' }, { status: 401 });
    const value = await request.json().catch(() => null) as { subscriptionId?: unknown; action?: unknown } | null;
    if (typeof value?.subscriptionId !== 'string' || !['cancel', 'resume'].includes(String(value.action))) throw new Error('Invalid subscription action.');
    await changeSubscriptionCancellation(user.uid, value.subscriptionId, value.action === 'cancel');
    return NextResponse.json(await billingSnapshot(user.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Subscription could not be updated.' }, { status: 409 });
  }
}
