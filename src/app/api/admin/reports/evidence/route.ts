import { AdminError, requireAdmin } from '../../../../../lib/admin/auth';
import { readReportEvidence } from '../../../../../lib/chat/evidence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Authorization' };
  try {
    await requireAdmin(request);
    const key = new URL(request.url).searchParams.get('key') || '';
    const image = await readReportEvidence(key);
    if (!image) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(image.bytes), {
      headers: {
        ...headers,
        'Content-Type': image.type,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (error instanceof AdminError) return new Response(null, { status: error.status, headers });
    console.error('Admin report evidence failed', error instanceof Error ? error.message : 'Unknown error');
    return new Response(null, { status: 503, headers });
  }
}
