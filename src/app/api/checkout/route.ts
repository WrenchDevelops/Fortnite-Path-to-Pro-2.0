import { NextResponse } from 'next/server';
import { resolveCheckout } from '../../../lib/masterclasses-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const slugs = body && typeof body === 'object' && Array.isArray((body as { slugs?: unknown }).slugs)
    ? (body as { slugs: unknown[] }).slugs.filter((item): item is string => typeof item === 'string').slice(0, 12)
    : [];
  try {
    const result = await resolveCheckout(slugs);
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 409, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json({ url: result.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Checkout failed', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ message: 'Checkout could not be started. Try again.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
