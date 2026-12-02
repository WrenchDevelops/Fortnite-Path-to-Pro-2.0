import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { createPortal } from '../../../../lib/payments/stripe-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to manage billing.' }, { status: 401 });
    return NextResponse.json({ url: await createPortal(user.uid) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Billing is unavailable right now.' }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
  }
}
