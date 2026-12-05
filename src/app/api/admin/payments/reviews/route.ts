import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { AdminError, requireAdmin } from '../../../../../lib/admin/auth';
import { getFirebaseAdminApp } from '../../../../../lib/firebase-admin';
import { approvePaymentReview } from '../../../../../lib/payments/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const snapshot = await getFirestore(getFirebaseAdminApp()).collection('paymentReviewQueue').where('status', '==', 'pending').limit(100).get();
    return NextResponse.json({ items: snapshot.docs.map(doc => ({ eventId: doc.id, ...doc.data() })) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof AdminError ? error.message : 'Payment reviews are unavailable.' }, { status: error instanceof AdminError ? error.status : 503 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json().catch(() => null) as { eventId?: unknown } | null;
    if (typeof body?.eventId !== 'string' || !/^evt_[A-Za-z0-9]+$/.test(body.eventId)) return NextResponse.json({ message: 'Invalid event ID.' }, { status: 400 });
    return NextResponse.json(await approvePaymentReview(body.eventId, admin.uid), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof AdminError ? error.message : error instanceof Error ? error.message : 'Payment review failed.' }, { status: error instanceof AdminError ? error.status : 409 });
  }
}
