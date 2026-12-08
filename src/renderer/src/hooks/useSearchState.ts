import { useCallback, useEffect, useRef, useState } from 'react';
import { SearchResultItem, SearchFilterOptions, SearchResponse } from '../types';

export type SearchFilterType = 'all' | 'video' | 'playlist' | 'live' | 'movie' | 'music';
export type SearchDuration = 'any' | 'short' | 'medium' | 'long';
export type SearchSortBy = 'relevance' | 'date' | 'views' | 'longest';
export type SearchUploadDate = 'any' | 'today' | 'week' | 'month';

const PAGE_SIZE = 16;
const SESSION_KEY = 'novadl_search_session';
const RECENTS_KEY = 'novadl_search_recents';
const MAX_RECENTS = 12;
/** Results beyond this are dropped when persisting, to stay well inside quota. */
const MAX_PERSISTED_RESULTS = 60;

interface PersistedSession {
  query: string;
  filterType: SearchFilterType;
  duration: SearchDuration;
  sortBy: SearchSortBy;
  uploadDate?: SearchUploadDate;
  results: SearchResultItem[];
  lastExecutedQuery: string;
  hasMore: boolean;
  currentPage: number;
  scrollTop: number;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or private-mode failures must not break searching.
  }
}

const emptySession: PersistedSession = {
  query: '',
  filterType: 'all',
  duration: 'any',
  sortBy: 'relevance',
  results: [],
  lastExecutedQuery: '',
  hasMore: false,
  currentPage: 1,
  scrollTop: 0,
};

/**
 * Owns the entire YouTube-search session.
 *
 * Lives above the tab switcher so results, filters, paging position and scroll
 * offset all survive navigating away to the downloader or queue and back. The
 * same state is mirrored to localStorage so it also survives an app restart —
 * it is only discarded when the user explicitly clears the search.
 */
export function useSearchState(performSearch: (options: SearchFilterOptions) => Promise<SearchResponse>) {
  const restored = useRef<PersistedSession>(readJSON(SESSION_KEY, emptySession)).current;

  const [query, setQuery] = useState(restored.query);
  const [filterType, setFilterType] = useState<SearchFilterType>(restored.filterType);
  const [duration, setDuration] = useState<SearchDuration>(restored.duration);
  const [sortBy, setSortBy] = useState<SearchSortBy>(restored.sortBy);
  const [uploadDate, setUploadDate] = useState<SearchUploadDate>(restored.uploadDate || 'any');

  const [results, setResults] = useState<SearchResultItem[]>(restored.results);
  const [lastExecutedQuery, setLastExecutedQuery] = useState(restored.lastExecutedQuery);
  const [hasMore, setHasMore] = useState(restored.hasMore);
  const [currentPage, setCurrentPage] = useState(restored.currentPage);

  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recentSearches, setRecentSearches] = useState<string[]>(() => readJSON<string[]>(RECENTS_KEY, []));

  // Restored on mount by the search view, then kept current as the user scrolls.
  const scrollTopRef = useRef<number>(restored.scrollTop);

  // Guards against a slow earlier request overwriting a newer one's results.
  const requestSeq = useRef(0);

  // Mirrors the persisted session so the scroll offset can be written on its
  // own without re-running the effect below on every scroll event.
  const sessionRef = useRef<PersistedSession>(restored);

  // Persist the session whenever anything meaningful settles.
  useEffect(() => {
    const session: PersistedSession = {
      query,
      filterType,
      duration,
      sortBy,
      uploadDate,
      results: results.slice(0, MAX_PERSISTED_RESULTS),
      lastExecutedQuery,
      hasMore,
      currentPage,
      scrollTop: scrollTopRef.current,
    };
    sessionRef.current = session;
    writeJSON(SESSION_KEY, session);
  }, [query, filterType, duration, sortBy, uploadDate, results, lastExecutedQuery, hasMore, currentPage]);

  /**
   * Records the current scroll offset.
   *
   * Kept out of the effect above because scrolling must not re-serialise the
   * whole result list on every frame; the view calls this as the user scrolls
   * and the offset is flushed to storage on a short debounce.
   */
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setScrollTop = useCallback((value: number) => {
    if (scrollTopRef.current === value) return;
    scrollTopRef.current = value;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      sessionRef.current = { ...sessionRef.current, scrollTop: scrollTopRef.current };
      writeJSON(SESSION_KEY, sessionRef.current);
    }, 150);
  }, []);

  /** Writes the offset immediately — used as the search view unmounts. */
  const flushScrollTop = useCallback((value: number) => {
    scrollTopRef.current = value;
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }
    sessionRef.current = { ...sessionRef.current, scrollTop: value };
    writeJSON(SESSION_KEY, sessionRef.current);
  }, []);

  useEffect(() => () => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
  }, []);

  const rememberSearch = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;

    setRecentSearches((prev) => {
      const deduped = prev.filter((t) => t.toLowerCase() !== trimmed.toLowerCase());
      const next = [trimmed, ...deduped].slice(0, MAX_RECENTS);
      writeJSON(RECENTS_KEY, next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t !== term);
      writeJSON(RECENTS_KEY, next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    writeJSON(RECENTS_KEY, []);
  }, []);

  const executeSearch = useCallback(
    async (
      targetQuery: string,
      overrides?: {
        filterType?: SearchFilterType;
        duration?: SearchDuration;
        sortBy?: SearchSortBy;
        uploadDate?: SearchUploadDate;
        page?: number;
        append?: boolean;
      }
    ) => {
      const trimmed = targetQuery.trim();
      if (!trimmed) return;

      const targetType = overrides?.filterType ?? filterType;
      const targetDuration = overrides?.duration ?? duration;
      const targetSort = overrides?.sortBy ?? sortBy;
      const targetUploadDate = overrides?.uploadDate ?? uploadDate;
      const page = overrides?.page ?? 1;
      const append = overrides?.append ?? false;

      const seq = ++requestSeq.current;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsSearching(true);
        setError(null);
        // Results are kept on screen during a refine so the view does not flash
        // empty; they are replaced atomically when the response lands.
        scrollTopRef.current = 0;
      }

      try {
        const resp = await performSearch({
          query: trimmed,
          filterType: targetType,
          duration: targetDuration,
          sortBy: targetSort,
          uploadDate: targetUploadDate,
          page,
          pageSize: PAGE_SIZE,
        });

        if (seq !== requestSeq.current) return; // A newer search superseded this one.

        if (append) {
          setResults((prev) => {
            const existingIds = new Set(prev.map((r) => `${r.id}-${r.isPlaylist ? 'pl' : 'vid'}`));
            const uniqueNew = resp.results.filter(
              (r) => !existingIds.has(`${r.id}-${r.isPlaylist ? 'pl' : 'vid'}`)
            );
            return [...prev, ...uniqueNew];
          });
        } else {
          setResults(resp.results);
          setLastExecutedQuery(trimmed);
          rememberSearch(trimmed);
          if (resp.results.length === 0) {
            setError(`No results for "${trimmed}". Try different keywords or loosen the filters.`);
          }
        }

        setHasMore(resp.hasMore);
        setCurrentPage(page);
      } catch (err: any) {
        if (seq !== requestSeq.current) return;
        setError(err?.message || 'Search failed. Check your connection and try again.');
        if (!append) setResults([]);
        setHasMore(false);
      } finally {
        if (seq === requestSeq.current) {
          setIsSearching(false);
          setIsLoadingMore(false);
        }
      }
    },
    [performSearch, filterType, duration, sortBy, uploadDate, rememberSearch]
  );

  const loadMore = useCallback(() => {
    if (isLoadingMore || isSearching || !hasMore || !lastExecutedQuery) return;
    executeSearch(lastExecutedQuery, { page: currentPage + 1, append: true });
  }, [isLoadingMore, isSearching, hasMore, lastExecutedQuery, currentPage, executeSearch]);

  /** Re-runs the active query against a changed filter, keeping the term intact. */
  const applyFilters = useCallback(
    (next: {
      filterType?: SearchFilterType;
      duration?: SearchDuration;
      sortBy?: SearchSortBy;
      uploadDate?: SearchUploadDate;
    }) => {
      if (next.filterType !== undefined) setFilterType(next.filterType);
      if (next.duration !== undefined) setDuration(next.duration);
      if (next.sortBy !== undefined) setSortBy(next.sortBy);
      if (next.uploadDate !== undefined) setUploadDate(next.uploadDate);

      const term = lastExecutedQuery || query;
      if (term.trim()) {
        executeSearch(term, { ...next, page: 1, append: false });
      }
    },
    [lastExecutedQuery, query, executeSearch]
  );

  /** Explicit user action — the only path that throws the retained session away. */
  const clearSearch = useCallback(() => {
    requestSeq.current++;
    setQuery('');
    setResults([]);
    setLastExecutedQuery('');
    setHasMore(false);
    setCurrentPage(1);
    setError(null);
    setIsSearching(false);
    setIsLoadingMore(false);
    scrollTopRef.current = 0;
    sessionRef.current = emptySession;
    writeJSON(SESSION_KEY, emptySession);
  }, []);

  const retryLastSearch = useCallback(() => {
    const term = lastExecutedQuery || query;
    if (term.trim()) executeSearch(term, { page: 1, append: false });
  }, [lastExecutedQuery, query, executeSearch]);

  return {
    // Inputs
    query,
    setQuery,
    filterType,
    duration,
    sortBy,
    uploadDate,
    applyFilters,

    // Results
    results,
    lastExecutedQuery,
    hasMore,
    isSearching,
    isLoadingMore,
    error,

    // Actions
    executeSearch,
    loadMore,
    clearSearch,
    retryLastSearch,

    // Recents
    recentSearches,
    removeRecentSearch,
    clearRecentSearches,

    // Scroll restoration
    scrollTopRef,
    setScrollTop,
    flushScrollTop,
  };
}

export type SearchState = ReturnType<typeof useSearchState>;
