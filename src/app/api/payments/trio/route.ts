import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { listTrios, updateTrio } from '../../../../lib/payments/trios';
import { sendTrioActionEmail } from '../../../../lib/email/trio-events';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in first.' }, { status: 401 });
    return NextResponse.json({ trios: await listTrios(user.uid) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ message: 'Trios are unavailable.' }, { status: 503 }); }
}
export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ message: 'Sign in first.' }, { status: 401 });
    const result = await updateTrio(user.uid, await request.json().catch(() => null));
    await sendTrioActionEmail(user.uid, result as Record<string, unknown>).catch(error => console.error('Trio email delivery failed', error instanceof Error ? error.message : 'Unknown error'));
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Trio unavailable.' }, { status: 409 });
  }
}
