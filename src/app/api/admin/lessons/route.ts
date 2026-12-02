import { NextResponse } from 'next/server';
import { AdminError, requireAdmin } from '../../../../lib/admin/auth';
import { publishLesson } from '../../../../lib/admin/lessons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    return NextResponse.json(await publishLesson(body));
  } catch (error) {
    if (error instanceof AdminError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'Could not publish this lesson.' }, { status: 503 });
  }
}
