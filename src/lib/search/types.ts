export const searchCategories = [
  { id: 'all', label: 'All' },
  { id: 'players', label: 'Players' },
  { id: 'trios', label: 'Trios' },
  { id: 'masterclass', label: 'Masterclass' },
  { id: 'coaching', label: 'Coaching' },
] as const;

export type SearchCategory = (typeof searchCategories)[number]['id'];
export type ResultCategory = Exclude<SearchCategory, 'all'> | 'pages';

/** Future row actions. Invite stays disabled until trio membership exists. */
export type SearchAction = {
  id: 'invite-trio';
  label: string;
  enabled: boolean;
};

export type SearchHit = {
  id: string;
  category: ResultCategory;
  title: string;
  href: string;
  image: string | null;
  images: string[];
  detail: string;
  actions: SearchAction[];
  /** Path to Pro Premium membership — optional until entitlement sync lands. */
  premium?: boolean;
};

export type SearchGroup = {
  category: ResultCategory;
  title: string;
  seeAll: boolean;
  hits: SearchHit[];
  nextCursor: string | null;
  error: string | null;
  unavailable: string | null;
};

export type SearchCategoryState = { id: SearchCategory; label: string; available: boolean };

export type SearchPayload = {
  query: string;
  category: SearchCategory;
  categories: SearchCategoryState[];
  groups: SearchGroup[];
};

export type ProviderResult = {
  available: boolean;
  unavailable: string | null;
  error: string | null;
  hits: SearchHit[];
  total: number | null;
  nextCursor: string | null;
  /** Overrides the default category noun in the group title (e.g. lesson clips vs courses). */
  noun?: { singular: string; plural: string };
};

export const SEARCH_PREVIEW_LIMIT = 3;
export const SEARCH_PAGE_LIMIT = 20;
export const SEARCH_QUERY_LIMIT = 80;

export function parseSearchCategory(value: string | null): SearchCategory {
  return searchCategories.some((item) => item.id === value) ? value as SearchCategory : 'all';
}
