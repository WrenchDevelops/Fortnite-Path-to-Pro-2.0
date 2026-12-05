import type { SearchCategory } from '../../lib/search/types';

export const OPEN_DISCOVERY_SEARCH = 'ptp-open-discovery-search';

/** Opens the shared search overlay. Future screens, including Trio Finder, can call this without mounting their own search UI. */
export function openDiscoverySearch(query = '', category: SearchCategory = 'all') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_DISCOVERY_SEARCH, { detail: { query: query.slice(0, 80), category } }));
}
