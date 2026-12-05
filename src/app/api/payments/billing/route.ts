import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { billingSnapshot, updateBillingCustomer } from '../../../../lib/payments/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to manage billing.' }, { status: 401 });
    return NextResponse.json(await billingSnapshot(user.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Billing is unavailable right now.' }, { status: 409 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to manage billing.' }, { status: 401 });
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const address = body?.address && typeof body.address === 'object' ? body.address as Record<string, unknown> : undefined;
    const cleanAddress = address ? Object.fromEntries(['line1', 'line2', 'city', 'state', 'postal_code', 'country'].flatMap((key) => typeof address[key] === 'string' ? [[key, String(address[key]).trim().slice(0, 120)]] : [])) : undefined;
    await updateBillingCustomer(user.uid, {
      name: typeof body?.name === 'string' ? body.name : undefined,
      email: typeof body?.email === 'string' ? body.email : undefined,
      phone: typeof body?.phone === 'string' ? body.phone : undefined,
      address: cleanAddress,
    });
    return NextResponse.json(await billingSnapshot(user.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Billing information could not be updated.' }, { status: 409 });
  }
}
