import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../../../lib/account/server';
import type { Masterclass } from '../../../../../lib/masterclasses';
import { masterclassCourseId, readCourseAccess } from '../../../../../lib/masterclasses-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === 'coaching') return NextResponse.json({ state: 'none', completedLessonIds: [] });
  if (!masterclassCourseId(slug)) return NextResponse.json({ error: 'Unknown masterclass.' }, { status: 404 });
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ state: 'none', completedLessonIds: [] });
    const access = await readCourseAccess(user.uid, slug as Masterclass['slug']);
    return NextResponse.json(access, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Unable to read masterclass access:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Access could not be checked right now.' }, { status: 503 });
  }
}
