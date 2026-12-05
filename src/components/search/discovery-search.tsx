'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, Search, UserRound, UsersRound, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { AnimatedNavigationHighlight } from '../motion/SettingsMotion';
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { currentUser } from '../../lib/account/client';
import { preloadMasterclassArtwork, preloadSearchHitImages } from '../../lib/search/masterclass-artwork';
import type { SearchCategory, SearchGroup, SearchHit, SearchPayload } from '../../lib/search/types';
import { PremiumBadge } from '../premium/PremiumBadge';
import { OPEN_DISCOVERY_SEARCH } from './open-discovery-search';
import './discovery-search.css';

type Controller = {
  open: boolean;
  launchId: number;
  initialQuery: string;
  initialCategory: SearchCategory;
  openSearch: (query?: string, category?: SearchCategory) => void;
  closeSearch: () => void;
  restoreFocus: () => void;
};

const SearchContext = createContext<Controller | null>(null);
const fallbackCategories: SearchPayload['categories'] = [
  { id: 'all', label: 'All', available: true },
  { id: 'players', label: 'Players', available: true },
  { id: 'trios', label: 'Trios', available: false },
  { id: 'masterclass', label: 'Masterclass', available: true },
  { id: 'coaching', label: 'Coaching', available: false },
];

export function useDiscoverySearch() {
  const value = useContext(SearchContext);
  if (!value) throw new Error('Search is unavailable outside the product shell.');
  return value;
}

export function DiscoverySearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [launchId, setLaunchId] = useState(0);
  const [initialQuery, setInitialQuery] = useState('');
  const [initialCategory, setInitialCategory] = useState<SearchCategory>('all');
  const opener = useRef<HTMLElement | null>(null);

  const openSearch = useCallback((query = '', category: SearchCategory = 'all') => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setInitialQuery(query.slice(0, 80));
    setInitialCategory(category);
    setLaunchId((value) => value + 1);
    setOpen(true);
  }, []);

  const closeSearch = useCallback(() => setOpen(false), []);
  const restoreFocus = useCallback(() => {
    const target = opener.current;
    opener.current = null;
    target?.focus();
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined;
      const query = typeof detail?.query === 'string' ? detail.query : '';
      const category = detail?.category === 'all' || detail?.category === 'players' || detail?.category === 'trios' || detail?.category === 'masterclass' || detail?.category === 'coaching' ? detail.category : 'all';
      openSearch(query, category);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (open) closeSearch();
      else openSearch();
    };
    window.addEventListener(OPEN_DISCOVERY_SEARCH, onOpen);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(OPEN_DISCOVERY_SEARCH, onOpen);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, openSearch, closeSearch]);

  return (
    <SearchContext.Provider value={{ open, launchId, initialQuery, initialCategory, openSearch, closeSearch, restoreFocus }}>
      {children}
    </SearchContext.Provider>
  );
}

function Thumb({ hit, eager }: { hit: SearchHit; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const icon = hit.category === 'masterclass' ? <BookOpen size={16} aria-hidden="true" /> : hit.category === 'trios' ? <UsersRound size={16} aria-hidden="true" /> : <UserRound size={16} aria-hidden="true" />;
  const imgProps = eager
    ? { loading: 'eager' as const, decoding: 'async' as const, fetchPriority: 'high' as const }
    : { loading: 'lazy' as const, decoding: 'async' as const };
  if (hit.category === 'trios' && hit.images.length > 1 && !failed) {
    return <span className="search-result__stack">{hit.images.slice(0, 3).map((src) => <img key={src} src={src} alt="" {...imgProps} onError={() => setFailed(true)} />)}</span>;
  }
  const player = hit.category === 'players';
  const masterclass = hit.category === 'masterclass';
  return (
    <span className={`search-result__thumb${player ? ' search-result__thumb--player' : ''}${masterclass ? ' search-result__thumb--masterclass' : ''}`}>
      {hit.image && !failed ? <img src={hit.image} alt="" width={masterclass ? 72 : 28} height={masterclass ? 40 : 28} {...imgProps} onError={() => setFailed(true)} /> : icon}
    </span>
  );
}

function ResultRow({ hit, selected, optionId, onChoose, onHighlight, eagerImage }: { hit: SearchHit; selected: boolean; optionId: string; onChoose: (hit: SearchHit) => void; onHighlight: () => void; eagerImage?: boolean }) {
  const masterclass = hit.category === 'masterclass';
  return (
    <div
      id={optionId}
      role="option"
      aria-selected={selected}
      className={`search-result${hit.category === 'players' ? ' search-result--player' : ''}${masterclass ? ' search-result--masterclass' : ''}`}
      onMouseEnter={onHighlight}
    >
      <Link
        className="search-result__link"
        href={hit.href}
        prefetch={masterclass}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          onChoose(hit);
        }}
      >
        <Thumb hit={hit} eager={eagerImage} />
        <span className="search-result__copy">
          <span className="search-result__title">
            {hit.title}
            {hit.premium && hit.category === 'players' ? <PremiumBadge /> : null}
          </span>
          {hit.detail ? <span className="search-result__detail">{hit.detail}</span> : null}
        </span>
      </Link>
      {hit.actions.length ? <span className="search-result__actions">{hit.actions.map((action) => <button key={action.id} type="button" className="search-result__action" disabled={!action.enabled}>{action.label}</button>)}</span> : null}
    </div>
  );
}

export function DiscoverySearchOverlay() {
  const { open, launchId, initialQuery, initialCategory, closeSearch, restoreFocus } = useDiscoverySearch();
  const router = useRouter();
  const titleId = useId();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const launchSeen = useRef(launchId);
  const [present, setPresent] = useState(false);
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [payload, setPayload] = useState<SearchPayload | null>(null);
  const [extras, setExtras] = useState<Record<string, SearchHit[]>>({});
  const [cursors, setCursors] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(-1);
  const reduced = useRef(false);
  const reduceMotion = useReducedMotion() === true;

  if (launchSeen.current !== launchId) {
    launchSeen.current = launchId;
    setQuery(initialQuery);
    setCategory(initialCategory);
  }

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const schedule = window.requestIdleCallback ?? ((callback: IdleRequestCallback) => window.setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 0 }), 1));
    const handle = schedule(() => preloadMasterclassArtwork());
    return () => {
      if (typeof handle === 'number') window.clearTimeout(handle);
      else window.cancelIdleCallback(handle);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    preloadMasterclassArtwork();
  }, [open, launchId]);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      setPresent(true);
      setVisible(true);
      setPayload(null);
      setExtras({});
      setCursors({});
      setError('');
      return;
    }
    setVisible(false);
    if (wasOpen.current) {
      wasOpen.current = false;
      restoreFocus();
    }
    const timer = window.setTimeout(() => setPresent(false), reduced.current ? 0 : 120);
    return () => window.clearTimeout(timer);
  }, [open, launchId, restoreFocus]);

  useLayoutEffect(() => {
    if (!open || !present) return;
    input.current?.focus();
  }, [open, present, launchId]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError('');
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const headers = await authHeader();
        const params = new URLSearchParams({ q: query, category });
        const response = await fetch(`/api/search?${params}`, { signal: controller.signal, headers, cache: 'no-store' });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body && typeof body.error === 'string' ? body.error : 'Search failed');
        setPayload(body as SearchPayload);
        setExtras({});
        setCursors({});
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return;
        setError('Search is unavailable right now.');
        setPayload(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, category, attempt]);

  const categoryPending = Boolean(payload && payload.category !== category);
  const groups = useMemo(() => {
    const source = payload?.groups ?? [];
    const relevant = categoryPending ? (category === 'all' ? [] : source.filter(group => group.category === category)) : source;
    return relevant.map((group) => ({
      ...group,
      seeAll: categoryPending ? false : group.seeAll,
      hits: [...group.hits, ...(categoryPending ? [] : extras[group.category] ?? [])],
      nextCursor: categoryPending ? null : group.category in cursors ? cursors[group.category] : group.nextCursor,
    }));
  }, [payload, extras, cursors, category, categoryPending]);
  const hits = useMemo(() => groups.flatMap((group) => group.hits), [groups]);

  useEffect(() => {
    if (!payload || !hits.length) return;
    preloadSearchHitImages(hits);
  }, [payload, hits]);
  const categories = (payload?.categories ?? fallbackCategories).filter((item) => item.available);

  useEffect(() => {
    setActive((current) => (hits.length === 0 ? -1 : current < 0 || current >= hits.length ? 0 : current));
  }, [hits]);

  useEffect(() => {
    if (active < 0) return;
    document.getElementById(`${listId}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  const choose = useCallback((hit: SearchHit) => {
    closeSearch();
    router.push(hit.href);
  }, [closeSearch, router]);

  async function loadMore(group: SearchGroup) {
    if (!group.nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const headers = await authHeader();
      const params = new URLSearchParams({ q: query, category: group.category, cursor: group.nextCursor });
      const response = await fetch(`/api/search?${params}`, { headers, cache: 'no-store' });
      const body = await response.json() as SearchPayload;
      const next = body.groups.find((item) => item.category === group.category);
      if (!response.ok || !next) throw new Error('Search failed');
      setExtras((current) => ({ ...current, [group.category]: [...(current[group.category] ?? []), ...next.hits] }));
      setCursors((current) => ({ ...current, [group.category]: next.nextCursor }));
    } catch {
      setError('Search is unavailable right now.');
    } finally {
      setLoadingMore(false);
    }
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }
    const items = dialog.current ? [...dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input')] : [];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.key === 'Tab' && first && last) {
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if (document.activeElement !== input.current || !hits.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => {
        const next = event.key === 'ArrowDown' ? current + 1 : current - 1;
        return Math.min(Math.max(next, 0), hits.length - 1);
      });
    }
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && hits[active]) {
      event.preventDefault();
      choose(hits[active]);
    }
  }

  function onResultsScroll(event: React.UIEvent<HTMLDivElement>) {
    if (category === 'all' || loadingMore) return;
    const group = groups[0];
    const node = event.currentTarget;
    if (!group?.nextCursor || node.scrollTop + node.clientHeight < node.scrollHeight - 64) return;
    void loadMore(group);
  }

  if (!present) return null;
  const empty = !loading && !categoryPending && !error && hits.length === 0 && !groups.some((group) => group.unavailable || group.error);
  const status = loading || categoryPending ? 'Searching' : error ? error : `${hits.length} ${hits.length === 1 ? 'result' : 'results'}`;
  const directoryLink = <Link href="/players" className="search-overlay__see-all" onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); closeSearch(); router.push('/players'); }}>See all players</Link>;

  return (
    <div className="search-overlay" data-open={visible ? 'true' : 'false'} aria-hidden={visible ? undefined : true} onMouseDown={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
      <div
        ref={dialog}
        className="search-overlay__column"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="sr-only">Search Path to Pro</h2>
        <div className="search-bar search-overlay__field">
          <Search size={18} aria-hidden="true" />
          <label className="sr-only" htmlFor="discovery-search-input">Search Path to Pro</label>
          <input
            ref={input}
            id="discovery-search-input"
            role="combobox"
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search for players, trios, and masterclasses..."
            aria-expanded={present}
            aria-controls={listId}
            aria-activedescendant={active >= 0 && active < hits.length ? `${listId}-option-${active}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="button" className="search-overlay__clear" aria-label="Close search" onClick={closeSearch}><X size={16} aria-hidden="true" /></button>
        </div>
        <motion.div className="search-overlay__panel" layout="size" transition={reduceMotion ? { duration: 0 } : { duration: .24, ease: [0.2, 0.7, 0.2, 1] }}>
          <motion.div className="search-overlay__filters" layout="position" transition={reduceMotion ? { duration: 0 } : { duration: .24, ease: [0.2, 0.7, 0.2, 1] }} role="tablist" aria-label="Search categories">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className="search-overlay__filter"
                data-category={item.id}
                aria-selected={category === item.id}
                tabIndex={category === item.id ? 0 : -1}
                onClick={() => { setCategory(item.id); input.current?.focus(); }}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const index = categories.findIndex((entry) => entry.id === item.id);
                  const next = categories[(index + (event.key === 'ArrowRight' ? 1 : categories.length - 1)) % categories.length];
                  if (!next) return;
                  setCategory(next.id);
                  event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-category="${next.id}"]`)?.focus();
                }}
              >
                {category === item.id && <AnimatedNavigationHighlight layoutId={`search-category-${listId}`} className="search-overlay__filter-indicator" />}
                <span className="search-overlay__filter-label">{item.label}</span>
              </button>
            ))}
          </motion.div>
          <motion.div layout="position" transition={reduceMotion ? { duration: 0 } : { duration: .24, ease: [0.2, 0.7, 0.2, 1] }} id={listId} className="search-overlay__results" role="listbox" aria-label="Search results" aria-busy={loading || categoryPending} onScroll={onResultsScroll}>
            <p className="sr-only" aria-live="polite">{status}</p>
            <motion.div key={`${category}:${categoryPending ? 'pending' : 'ready'}`} className="search-overlay__result-transition" initial={reduceMotion ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : .18, ease: 'easeOut' }}>
            {(loading || categoryPending) && !hits.length ? <div className="search-overlay__skeleton" aria-hidden="true"><span /><span /><span /></div> : null}
            {error ? <p className="search-overlay__empty">{error}<button type="button" className="search-overlay__retry" onClick={() => setAttempt((value) => value + 1)}>Try again</button></p> : null}
            {groups.map((group) => (
              <section className="search-overlay__group" key={group.category} aria-label={group.title}>
                <div className="search-overlay__heading">
                  <p className="search-overlay__count">{group.title}</p>
                  {group.category === 'players' ? directoryLink : group.seeAll && group.category !== 'pages' ? <button type="button" className="search-overlay__see-all" onClick={() => { setCategory(group.category as SearchCategory); input.current?.focus(); }}>See all</button> : null}
                </div>
                {group.error ? <p className="search-overlay__note">{group.error}</p> : null}
                {group.unavailable ? <p className="search-overlay__note">{group.unavailable}</p> : null}
                {group.hits.map((hit) => {
                  const index = hits.indexOf(hit);
                  const eagerImage = hit.category === 'masterclass' || (hit.image?.includes('/masterclasses/') ?? false) || index < 8;
                  return <ResultRow key={hit.id} hit={hit} selected={index === active} optionId={`${listId}-option-${index}`} onChoose={choose} onHighlight={() => setActive(index)} eagerImage={eagerImage} />;
                })}
                {category !== 'all' && group.nextCursor ? <button type="button" className="search-overlay__more" onClick={() => void loadMore(group)}>{loadingMore ? 'Loading…' : 'Show more'}</button> : null}
              </section>
            ))}
            {empty ? <p className="search-overlay__empty">{query.trim() ? `No matches for “${query.trim()}”.` : 'Search players and masterclasses.'}</p> : null}
            {!loading && !categoryPending && (category === 'all' || category === 'players') && !groups.some((group) => group.category === 'players') ? <div className="search-overlay__heading">{directoryLink}</div> : null}
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

async function authHeader() {
  try {
    const user = currentUser();
    const token = user ? await user.getIdToken() : '';
    return token ? { Authorization: `Bearer ${token}` } : undefined;
  } catch {
    return undefined;
  }
}


