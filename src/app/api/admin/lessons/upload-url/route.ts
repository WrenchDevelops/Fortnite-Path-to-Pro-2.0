import { NextResponse } from 'next/server';
import { AdminError, requireAdmin } from '../../../../../lib/admin/auth';
import { createLessonUploadUrl } from '../../../../../lib/admin/lessons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    return NextResponse.json(await createLessonUploadUrl(body));
  } catch (error) {
    if (error instanceof AdminError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    const message = error instanceof Error && error.message.includes('R2')
      ? 'Video storage is not available right now.'
      : 'Could not start the video upload.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
