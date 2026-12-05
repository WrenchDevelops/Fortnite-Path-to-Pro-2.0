import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../lib/account/server';
import { removePaymentMethod, setDefaultPaymentMethod, billingSnapshot } from '../../../../../lib/payments/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function body(request: Request) {
  const value = await request.json().catch(() => null) as { paymentMethodId?: unknown } | null;
  return typeof value?.paymentMethodId === 'string' ? value.paymentMethodId : '';
}

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to update payment methods.' }, { status: 401 });
    await setDefaultPaymentMethod(user.uid, await body(request));
    return NextResponse.json(await billingSnapshot(user.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Payment method could not be selected.' }, { status: 409 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to update payment methods.' }, { status: 401 });
    await removePaymentMethod(user.uid, await body(request));
    return NextResponse.json(await billingSnapshot(user.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Payment method could not be removed.' }, { status: 409 });
  }
}
