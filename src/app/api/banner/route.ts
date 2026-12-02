import { NextResponse } from 'next/server';
import { AccountError, storeBanner, userFromRequest } from '../../../lib/account/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ error: 'You need to be signed in.' }, { status: 401 });
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a PNG, JPG, or WebP image under 5 MB.' }, { status: 400 });
    const url = await storeBanner(user.uid, file);
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof AccountError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    const message = error instanceof Error && error.message.includes('R2') ? 'Banner storage is not available right now.' : 'Could not save your banner.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
