import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { AdminError, requireAdmin } from '../../../../../lib/admin/auth';
import { getFirebaseAdminApp } from '../../../../../lib/firebase-admin';
import { stripeClient } from '../../../../../lib/payments/stripe-server';
import { syncStripeEvent } from '../../../../../lib/payments/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const snapshot = await getFirestore(getFirebaseAdminApp()).collection('paymentReviewQueue').limit(100).get();
    return NextResponse.json({ items: snapshot.docs.map(doc => ({ eventId: doc.id, kind: doc.get('kind') })) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof AdminError ? error.message : 'Recovery is unavailable.' }, { status: error instanceof AdminError ? error.status : 503 });
  }
}
export async function POST(request: Request) {
  try {
    const user = await requireAdmin(request);
    if (process.env.STRIPE_RECOVERY_ENABLED !== 'true') return NextResponse.json({ message: 'Recovery is disabled.' }, { status: 403 });
    const body = await request.json().catch(() => null) as { eventId?: unknown } | null;
    if (typeof body?.eventId !== 'string' || !/^evt_[A-Za-z0-9]+$/.test(body.eventId)) return NextResponse.json({ message: 'Invalid event ID.' }, { status: 400 });
    const db = getFirestore(getFirebaseAdminApp());
    if ((await db.collection('paymentSyncEvents').doc(body.eventId).get()).exists) return NextResponse.json({ message: 'This event was already processed; review its existing outcome.' }, { status: 409 });
    const event = await stripeClient().events.retrieve(body.eventId);
    if (event.livemode !== (process.env.STRIPE_MODE === 'live')) return NextResponse.json({ message: 'Event mode does not match.' }, { status: 409 });
    await syncStripeEvent(event);
    await db.collection('paymentRecoveryAudit').add({ eventId: event.id, actorUid: user.uid, occurredAt: Date.now(), action: 'replay' });
    return NextResponse.json({ processed: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof AdminError ? error.message : 'Recovery failed.' }, { status: error instanceof AdminError ? error.status : 503 });
  }
}
