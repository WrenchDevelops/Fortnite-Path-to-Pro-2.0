import { NextResponse } from 'next/server';
import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../../../../lib/firebase-admin';
import { userFromRequest } from '../../../../lib/account/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return NextResponse.json({error: 'Sign in to view connected accounts.'}, {status: 401});
  const snapshot = await getFirestore(getFirebaseAdminApp()).collection('users').doc(user.uid).get();
  const connections = snapshot.data()?.connections;
  return NextResponse.json(connections && typeof connections === 'object' ? connections : {});
}
