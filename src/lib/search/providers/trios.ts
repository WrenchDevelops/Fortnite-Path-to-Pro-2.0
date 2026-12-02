import 'server-only';

import { trioSearchSource, type TrioSearchRecord } from '../trio-source';
import type { ProviderResult, SearchHit } from '../types';

function hitFrom(record: TrioSearchRecord): SearchHit {
  const images = record.members.map((member) => member.avatar).filter((avatar): avatar is string => Boolean(avatar));
  const open = record.openRoles.filter(Boolean);
  return {
    id: `trio:${record.id}`,
    category: 'trios',
    title: record.name,
    href: record.href,
    image: images[0] || null,
    images,
    detail: [record.region, `${record.occupancy}/${record.capacity}`, open.length ? `Open ${open.join(', ')}` : ''].filter(Boolean).join(' · '),
    actions: [],
  };
}

export async function searchTrios(text: string, limit: number, cursor: string): Promise<ProviderResult> {
  if (!trioSearchSource.ready) {
    return { available: false, unavailable: 'Trio search will appear here when teams are available.', error: null, hits: [], total: 0, nextCursor: null };
  }
  try {
    const page = await trioSearchSource.search({ text, limit, cursor });
    return { available: true, unavailable: null, error: null, hits: page.records.map(hitFrom), total: null, nextCursor: page.nextCursor };
  } catch (error) {
    console.error('Trio search failed', error instanceof Error ? error.message : 'Unknown error');
    return { available: true, unavailable: null, error: 'Trio search is unavailable right now.', hits: [], total: null, nextCursor: null };
  }
}
