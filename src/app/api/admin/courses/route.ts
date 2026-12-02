import { NextResponse } from 'next/server';
import { AdminError, requireAdmin } from '../../../../lib/admin/auth';
import { listAdminCourses } from '../../../../lib/admin/lessons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    return NextResponse.json({ courses: await listAdminCourses() });
  } catch (error) {
    if (error instanceof AdminError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'Could not load masterclasses.' }, { status: 503 });
  }
}
