import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../lib/account/server';
import { directory } from '../../../lib/players/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const user = await userFromRequest(request);
    if (!user) return NextResponse.json({ status: 'signed-out' }, { headers: { 'Cache-Control': 'private, no-store' } });
    const params = new URL(request.url).searchParams;
    const value = (key: string, max = 80) => (params.get(key) || '').trim().slice(0, max);
    const numeric = (key: string) => /^\d{1,15}$/.test(value(key)) ? value(key) : '';
    const result = await directory(user.uid, { query: value('q'), region: value('region'), role: value('role'), tier: value('tier'), min: numeric('min'), max: numeric('max'), sort: value('sort') === 'lowest' ? 'lowest' : 'highest', cursor: value('cursor', 1000) });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Player directory unavailable', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ status: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
}
