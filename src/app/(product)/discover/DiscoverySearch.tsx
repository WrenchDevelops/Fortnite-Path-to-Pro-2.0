'use client';

import { Command, Plus, Search } from 'lucide-react';
import { useDiscoverySearch } from '../../../components/search/discovery-search';
import { preloadMasterclassArtwork } from '../../../lib/search/masterclass-artwork';

export function DiscoverySearch() {
  const { openSearch } = useDiscoverySearch();
  return (
    <div className="discovery-search">
      <button type="button" className="discover-search" aria-keyshortcuts="Control+K Meta+K" onPointerEnter={() => preloadMasterclassArtwork()} onFocus={() => preloadMasterclassArtwork()} onClick={() => openSearch()}>
        <Search size={18} strokeWidth={2} aria-hidden="true" />
        <span className="discover-search__placeholder">Search for creators, guides, sessions, and more…</span>
        <span className="discover-search__keys" aria-hidden="true">
          <Command size={14} strokeWidth={2} />
          <Plus size={12} strokeWidth={2} />
          <span className="discover-search__key">K</span>
        </span>
      </button>
    </div>
  );
}
