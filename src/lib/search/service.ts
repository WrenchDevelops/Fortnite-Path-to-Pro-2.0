import 'server-only';

import { searchCoaching } from './providers/coaching';
import { searchMasterclasses } from './providers/masterclass';
import { searchPages } from './providers/pages';
import { searchPlayers } from './providers/players';
import { searchTrios } from './providers/trios';
import { SEARCH_PAGE_LIMIT, SEARCH_PREVIEW_LIMIT, searchCategories, type ProviderResult, type ResultCategory, type SearchCategory, type SearchGroup, type SearchPayload } from './types';

const runners: Record<ResultCategory, (request: Request, text: string, limit: number, cursor: string) => Promise<ProviderResult>> = {
  players: (request, text, limit, cursor) => searchPlayers(request, text, limit, cursor),
  trios: (_request, text, limit, cursor) => searchTrios(text, limit, cursor),
  masterclass: (request, text, limit, cursor) => searchMasterclasses(request, text, limit, cursor),
  coaching: (_request, text, limit) => searchCoaching(text, limit),
  pages: async (_request, text) => { const hits = searchPages(text); return { available: true, unavailable: null, error: null, hits, total: hits.length, nextCursor: null }; },
};

const labels: Record<ResultCategory, { singular: string; plural: string }> = {
  players: { singular: 'player', plural: 'players' },
  trios: { singular: 'trio', plural: 'trios' },
  masterclass: { singular: 'masterclass', plural: 'masterclasses' },
  coaching: { singular: 'coach', plural: 'coaching' },
  pages: { singular: 'page', plural: 'pages' },
};

function groupTitle(category: ResultCategory, result: ProviderResult) {
  const names = result.noun ?? labels[category];
  const count = result.total ?? (result.nextCursor ? null : result.hits.length);
  if (count == null) return names.plural[0].toUpperCase() + names.plural.slice(1);
  return `${count} ${count === 1 ? names.singular : names.plural}`;
}

function toGroup(category: ResultCategory, result: ProviderResult, preview: boolean): SearchGroup {
  return {
    category,
    title: groupTitle(category, result),
    seeAll: preview && (Boolean(result.nextCursor) || (result.total != null && result.total > result.hits.length)),
    hits: result.hits,
    nextCursor: preview ? null : result.nextCursor,
    error: result.error,
    unavailable: result.unavailable,
  };
}

export async function searchCatalog(input: { request: Request; query: string; category: SearchCategory; cursor: string }): Promise<SearchPayload> {
  const preview = input.category === 'all';
  const limit = preview ? SEARCH_PREVIEW_LIMIT : SEARCH_PAGE_LIMIT;
  const wanted = preview ? (['players', 'trios', 'masterclass', 'coaching', 'pages'] as const) : [input.category as ResultCategory];
  const results = await Promise.all(wanted.map(async (category) => ({
    category,
    result: await runners[category](input.request, input.query, limit, preview ? '' : input.cursor),
  })));
  const available = new Map(results.map((item) => [item.category, item.result.available]));
  return {
    query: input.query,
    category: input.category,
    categories: searchCategories.map((item) => ({
      id: item.id,
      label: item.label,
      available: item.id === 'all' ? true : available.get(item.id) ?? (item.id === 'players' || item.id === 'masterclass'),
    })),
    groups: results
      .filter((item) => preview ? item.result.available && (item.result.hits.length > 0 || Boolean(item.result.error)) : item.result.available || Boolean(item.result.unavailable))
      .map((item) => toGroup(item.category, item.result, preview)),
  };
}


