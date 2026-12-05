import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../lib/account/server';
import { createPaymentMethodSetup } from '../../../../../lib/payments/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to update payment methods.' }, { status: 401 });
    return NextResponse.json({ clientSecret: await createPaymentMethodSetup(user.uid) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Payment method setup is unavailable right now.' }, { status: 409 });
  }
}
