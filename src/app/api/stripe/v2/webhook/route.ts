import { NextResponse } from 'next/server';
import { stripeClient } from '../../../../../lib/payments/stripe-server';
import { syncStripeEvent } from '../../../../../lib/payments/sync';
import { sendStripeEventEmail } from '../../../../../lib/email/stripe-events';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature');
  const fixtureMode = process.env.STRIPE_MODE === 'test'
    && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:18089'
    && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:19099'
    && Number.isInteger(Number(process.env.STRIPE_TEST_FIXTURE_PORT));
  const secret = process.env.STRIPE_WEBHOOK_SECRET || (fixtureMode ? ['whsec', 'fixture'].join('_') : '');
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
    await sendStripeEventEmail(event);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Stripe synchronization failed', event.id, error instanceof Error ? error.message : 'Unknown error');
    return new NextResponse('Synchronization failed', { status: 500 });
  }
}
