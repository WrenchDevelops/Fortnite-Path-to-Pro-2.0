import { NextResponse } from 'next/server';
import { AdminError, requireAdmin } from '../../../../lib/admin/auth';
import { listAdminReports, updateAdminReport } from '../../../../lib/admin/reports';
import type { ReportStatus } from '../../../../lib/chat/reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fail(error: unknown) {
  if (error instanceof AdminError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('Admin reports request failed', error instanceof Error ? error.message : 'Unknown error');
  return NextResponse.json({ error: 'Reports could not be loaded right now.' }, { status: 503 });
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const params = new URL(request.url).searchParams;
    const statusParam = params.get('status') || 'open';
    const categoryParam = params.get('category') || 'all';
    const status = statusParam === 'all' || statusParam === 'open' || statusParam === 'resolved' || statusParam === 'dismissed'
      ? statusParam as ReportStatus | 'all'
      : 'open';
    const category = categoryParam === 'inaccurate_pr' || categoryParam === 'all' ? categoryParam : 'all';
    return NextResponse.json({ reports: await listAdminReports(status, category) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const body = await request.json() as { id?: unknown; status?: unknown; action?: unknown };
    return NextResponse.json({ ok: true, result: await updateAdminReport(admin.uid, body.id, body.status, body.action) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}
