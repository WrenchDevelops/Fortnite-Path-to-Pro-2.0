import { NextResponse } from 'next/server';
import { stripeClient } from '../../../../../lib/payments/stripe-server';
import { syncStripeEvent } from '../../../../../lib/payments/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature');
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return new NextResponse('Invalid signature', { status: 400 });
  let event;
  try {
    event = stripeClient().webhooks.constructEvent(await request.text(), signature, secret);
    if (event.livemode !== (process.env.STRIPE_MODE === 'live')) throw new Error('Mode mismatch');
  } catch {
    return new NextResponse('Invalid signature', { status: 400 });
  }
  try {
    await syncStripeEvent(event);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Stripe synchronization failed', event.id, error instanceof Error ? error.message : 'Unknown error');
    return new NextResponse('Synchronization failed', { status: 500 });
  }
}
