import { NextResponse } from 'next/server';
import { searchCatalog } from '../../../lib/search/service';
import { parseSearchCategory, SEARCH_QUERY_LIMIT } from '../../../lib/search/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim().slice(0, SEARCH_QUERY_LIMIT);
  const category = parseSearchCategory(url.searchParams.get('category'));
  const cursor = (url.searchParams.get('cursor') || '').slice(0, 240);
  try {
    const payload = await searchCatalog({ request, query, category, cursor });
    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Search failed', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json({ error: 'Search is unavailable right now.' }, { status: 503 });
  }
}
