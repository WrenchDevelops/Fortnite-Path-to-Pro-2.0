import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../lib/account/server';
import { EvidenceError, storeReportEvidence } from '../../../../lib/chat/evidence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in to use chat.' }, { status: 401 });
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a PNG, JPG, or WebP image under 5 MB.' }, { status: 400 });
    const key = await storeReportEvidence(user.uid, file);
    return NextResponse.json({ key }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof EvidenceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Report evidence upload failed', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Could not upload evidence right now.' }, { status: 503 });
  }
}
