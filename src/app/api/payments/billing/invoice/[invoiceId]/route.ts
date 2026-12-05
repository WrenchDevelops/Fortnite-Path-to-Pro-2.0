import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../../lib/account/server';
import { billingInvoice } from '../../../../../../lib/payments/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: { params: Promise<{ invoiceId: string }> }) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in to view invoices.' }, { status: 401 });
    const { invoiceId } = await context.params;
    return NextResponse.json(await billingInvoice(user.uid, invoiceId), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ message: 'Invoice could not be loaded.' }, { status: 404 });
  }
}
