import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../../lib/account/server';
import { masterclassCourseId, readLessonDelivery } from '../../../../../../lib/masterclasses-server';
import type { Masterclass } from '../../../../../../lib/masterclasses';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  if (!masterclassCourseId(slug) || !/^[A-Za-z0-9_-]{1,120}$/.test(lessonId)) return NextResponse.json({ error: 'This lesson is not available.' }, { status: 404 });
  try {
    const user = await userFromRequest(request);
    const result = await readLessonDelivery(slug as Masterclass['slug'], lessonId, user?.uid ?? null);
    if (result.status !== 200) return NextResponse.json({ error: result.error }, { status: result.status });
    const study = { notes: result.notes, resources: result.resources, transcript: result.transcript, durationSeconds: result.durationSeconds };
    const payload = result.kind === 'video'
      ? { kind: 'video' as const, url: result.url, ...study }
      : { kind: 'text' as const, body: result.body, ...study };
    return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Unable to open lesson:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'This lesson could not be opened right now.' }, { status: 503 });
  }
}
