'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { SearchCategory } from '../../lib/search/types';
import { useDiscoverySearch } from './discovery-search';

export function SearchPage({ initialCategory }: { initialCategory: SearchCategory }) {
  const { openSearch } = useDiscoverySearch();
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    openSearch('', initialCategory);
  }, [initialCategory, openSearch]);
  return (
    <section className="app-page-frame search-page">
      <h1 className="sr-only">Search</h1>
      <div className="discovery-search">
        <button type="button" className="search-bar discovery-search__field" onClick={() => openSearch('', initialCategory)}>
          <Search size={18} aria-hidden="true" />
          <span>Search for players, trios, and masterclasses...</span>
          <span className="search-bar__close" aria-hidden="true"><X size={16} /></span>
        </button>
      </div>
    </section>
  );
}
