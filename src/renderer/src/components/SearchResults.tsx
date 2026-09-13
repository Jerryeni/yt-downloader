import React, { useState, useEffect, useRef } from 'react';
import { SearchResultItem } from '../types';
import { SearchState } from '../hooks/useSearchState';
import { useSuggestions } from '../hooks/useSuggestions';
import { SearchSuggestions } from './SearchSuggestions';
import { QuickQuality, QuickAudioFormat } from './VideoPlayerModal';
import {
  Search,
  Loader2,
  Video,
  Music,
  ListMusic,
  Sparkles,
  ArrowUpDown,
  Clock,
  DownloadCloud,
  X,
  Play,
  ChevronDown,
  AlertCircle,
  RotateCw,
  Eye,
} from 'lucide-react';

interface SearchResultsProps {
  search: SearchState;
  onFetchSuggestions: (query: string) => Promise<string[]>;
  onPreview: (item: SearchResultItem) => void;
  onOpenInDownloader: (item: SearchResultItem) => void;
  onQuickDownload: (item: SearchResultItem, formatType: 'video' | 'audio', quality: string) => void;
  defaultQuality: QuickQuality;
  defaultAudioFormat: QuickAudioFormat;
}

const VIDEO_QUALITIES: Array<{ id: QuickQuality; label: string; sub: string }> = [
  { id: 'best', label: 'Best available', sub: 'Highest resolution' },
  { id: '2160p', label: '4K · 2160p', sub: 'Ultra HD' },
  { id: '1440p', label: '1440p', sub: 'Quad HD' },
  { id: '1080p', label: '1080p', sub: 'Full HD' },
  { id: '720p', label: '720p', sub: 'HD' },
  { id: '480p', label: '480p', sub: 'Smaller file' },
  { id: '360p', label: '360p', sub: 'Smallest file' },
];

const AUDIO_FORMATS: Array<{ id: QuickAudioFormat; label: string; sub: string }> = [
  { id: 'mp3', label: 'MP3 · 320kbps', sub: 'Universal' },
  { id: 'm4a', label: 'M4A · AAC', sub: 'Apple / fast' },
  { id: 'flac', label: 'FLAC', sub: 'Lossless' },
  { id: 'wav', label: 'WAV', sub: 'Raw studio' },
];

function formatViews(views?: number): string | null {
  if (!views || views <= 0) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
}

export const SearchResults: React.FC<SearchResultsProps> = ({
  search,
  onFetchSuggestions,
  onPreview,
  onOpenInDownloader,
  onQuickDownload,
  defaultQuality,
  defaultAudioFormat,
}) => {
  const {
    query,
    setQuery,
    filterType,
    duration,
    sortBy,
    applyFilters,
    results,
    lastExecutedQuery,
    hasMore,
    isSearching,
    isLoadingMore,
    error,
    executeSearch,
    loadMore,
    clearSearch,
    retryLastSearch,
    recentSearches,
    removeRecentSearch,
    clearRecentSearches,
    scrollTopRef,
    setScrollTop,
    flushScrollTop,
  } = search;

  const [isFocused, setIsFocused] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  /** Card id whose quality menu is open, suffixed with the menu kind. */
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /** The app's `.main-view` element — the actual scroll container. */
  const scrollRef = useRef<HTMLElement | null>(null);

  const suggestions = useSuggestions(query, recentSearches, onFetchSuggestions, isFocused);
  const showSuggestions = isFocused && suggestions.length > 0;

  // Track and restore the scroll offset of the surrounding `.main-view`, so
  // leaving for the downloader and coming back lands on the same card.
  useEffect(() => {
    const el = rootRef.current?.closest('.main-view') as HTMLElement | null;
    scrollRef.current = el;
    if (!el) return;

    const target = scrollTopRef.current;
    // While restoring (and while tearing down) scroll events would otherwise
    // overwrite the saved offset with a stale 0.
    let recording = false;
    let frame = 0;
    let poll = 0;

    // A scroll event fired by real user input is always trustworthy, including
    // a deliberate scroll back to the top.
    const onScroll = () => {
      if (recording) setScrollTop(el.scrollTop);
    };

    // The sampler is the fallback for environments that do not fire scroll
    // events for programmatic scrolls. It must ignore a reading of exactly 0
    // while a non-zero offset is held, because that is the shared container
    // collapsing as this view unmounts rather than a scroll to the top.
    const sample = () => {
      if (!recording) return;
      const value = el.scrollTop;
      if (value === 0 && scrollTopRef.current > 0) return;
      setScrollTop(value);
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    poll = window.setInterval(sample, 400);

    if (target > 0) {
      // Images and cards settle over several frames, so the container may not
      // be tall enough to accept the offset yet. Retry until it sticks.
      let attempts = 0;
      const restore = () => {
        el.scrollTop = target;
        attempts++;
        if (Math.abs(el.scrollTop - target) > 1 && attempts < 40) {
          frame = requestAnimationFrame(restore);
        } else {
          recording = true;
        }
      };
      frame = requestAnimationFrame(restore);
    } else {
      recording = true;
    }

    return () => {
      // Stop recording first: the container is shared with the other tabs and
      // collapses to 0 as these results leave the DOM, which must not be
      // mistaken for the user scrolling to the top.
      recording = false;
      cancelAnimationFrame(frame);
      window.clearInterval(poll);
      el.removeEventListener('scroll', onScroll);
      flushScrollTop(scrollTopRef.current);
    };
  }, [scrollTopRef, setScrollTop, flushScrollTop]);

  // Infinite scroll.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore && !isSearching) {
          loadMore();
        }
      },
      { root: scrollRef.current, rootMargin: '400px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, isSearching, loadMore, results.length]);

  // Close any open card menu on an outside click.
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenu]);

  const runSearch = (term: string) => {
    setQuery(term);
    setIsFocused(false);
    setHighlightedIndex(-1);
    inputRef.current?.blur();
    executeSearch(term, { page: 1, append: false });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;

    // Enter with a suggestion highlighted searches that suggestion instead.
    if (showSuggestions && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
      runSearch(suggestions[highlightedIndex].term);
      return;
    }
    runSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions) {
      if (e.key === 'Escape' && query) {
        e.currentTarget.blur();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsFocused(false);
      setHighlightedIndex(-1);
    } else if (e.key === 'Tab' && highlightedIndex >= 0) {
      e.preventDefault();
      setQuery(suggestions[highlightedIndex].term);
      setHighlightedIndex(-1);
    }
  };

  const handleClear = () => {
    clearSearch();
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const handleItemActivate = (item: SearchResultItem) => {
    // Playlists have nothing to preview — send them straight to the batch view.
    if (item.isPlaylist) {
      onOpenInDownloader(item);
    } else {
      onPreview(item);
    }
  };

  const hasSession = results.length > 0 || !!lastExecutedQuery;

  return (
    <div className="search-view" ref={rootRef}>
      {/* Sticky search + filters so the query stays reachable while scrolling. */}
      <div className="search-sticky-head">
        <form onSubmit={handleSubmit} className="search-bar-wrapper" autoComplete="off">
          <Search size={18} color="var(--text-muted)" style={{ marginRight: '10px', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            placeholder="Search YouTube for videos, music, podcasts, or playlists..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightedIndex(-1);
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              setHighlightedIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded={showSuggestions}
            aria-controls="search-suggestion-list"
            aria-autocomplete="list"
          />

          {query && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={handleClear}
              title="Clear search"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}

          <button type="submit" className="btn-primary-action" disabled={!query.trim() || isSearching}>
            {isSearching ? <Loader2 size={16} className="spin-animation" /> : 'Search'}
          </button>

          {showSuggestions && (
            <div id="search-suggestion-list">
              <SearchSuggestions
                suggestions={suggestions}
                highlightedIndex={highlightedIndex}
                query={query}
                onSelect={runSearch}
                onRemoveRecent={removeRecentSearch}
                onClearRecents={clearRecentSearches}
                onHighlight={setHighlightedIndex}
              />
            </div>
          )}
        </form>

        <div className="search-toolbar">
          <div className="search-filter-group">
            <button
              type="button"
              className={`search-filter-pill ${filterType === 'all' ? 'active' : ''}`}
              onClick={() => applyFilters({ filterType: 'all' })}
            >
              <Sparkles size={14} />
              <span>All</span>
            </button>
            <button
              type="button"
              className={`search-filter-pill ${filterType === 'playlist' ? 'active' : ''}`}
              onClick={() => applyFilters({ filterType: 'playlist' })}
            >
              <ListMusic size={14} />
              <span>Playlists</span>
            </button>
            <button
              type="button"
              className={`search-filter-pill ${filterType === 'video' ? 'active' : ''}`}
              onClick={() => applyFilters({ filterType: 'video' })}
            >
              <Video size={14} />
              <span>Videos</span>
            </button>
          </div>

          <div className="search-filter-group">
            {filterType !== 'playlist' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={14} color="var(--text-muted)" />
                <select
                  className="search-select"
                  value={duration}
                  onChange={(e) => applyFilters({ duration: e.target.value as any })}
                  aria-label="Filter by duration"
                >
                  <option value="any">Any Duration</option>
                  <option value="short">Short (&lt; 4 min)</option>
                  <option value="medium">Medium (4–20 min)</option>
                  <option value="long">Long (&gt; 20 min)</option>
                </select>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ArrowUpDown size={14} color="var(--text-muted)" />
              <select
                className="search-select"
                value={sortBy}
                onChange={(e) => applyFilters({ sortBy: e.target.value as any })}
                aria-label="Sort search results"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="date">Sort: Upload Date</option>
                <option value="views">Sort: View Count</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Retained-session summary line */}
      {hasSession && !isSearching && (
        <div className="search-summary">
          <span>
            {results.length > 0 ? (
              <>
                <strong>{results.length}</strong> result{results.length === 1 ? '' : 's'} for{' '}
                <strong>"{lastExecutedQuery}"</strong>
              </>
            ) : (
              <>No results for <strong>"{lastExecutedQuery}"</strong></>
            )}
          </span>
          <button className="search-summary-clear" onClick={handleClear}>
            <X size={13} />
            <span>Clear search</span>
          </button>
        </div>
      )}

      {isSearching && results.length === 0 ? (
        <div className="search-results-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="search-card skeleton-card">
              <div className="skeleton-block skeleton-thumb" />
              <div className="search-card-content">
                <div className="skeleton-block skeleton-line" />
                <div className="skeleton-block skeleton-line short" />
                <div className="skeleton-block skeleton-actions" />
              </div>
            </div>
          ))}
        </div>
      ) : error && results.length === 0 ? (
        <div className="solid-card search-empty-state">
          <AlertCircle size={30} color="var(--danger)" />
          <h3 style={{ fontSize: '17px' }}>Search couldn't complete</h3>
          <p className="search-empty-copy">{error}</p>
          <button className="load-more-btn" onClick={retryLastSearch}>
            <RotateCw size={15} />
            <span>Try again</span>
          </button>
        </div>
      ) : results.length > 0 ? (
        <>
          <div className={`search-results-grid ${isSearching ? 'is-refining' : ''}`}>
            {results.map((item, idx) => {
              const isPlaylist = !!item.isPlaylist;
              const cardKey = `${item.id}-${isPlaylist ? 'pl' : 'vid'}`;
              const views = formatViews(item.viewCount);

              return (
                <div key={cardKey} className="search-card">
                  <div className="search-card-media" onClick={() => handleItemActivate(item)}>
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="search-card-thumb"
                      loading="lazy"
                      onError={(e) => {
                        // Some search entries return a thumbnail host that 404s.
                        (e.currentTarget as HTMLImageElement).src = `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`;
                      }}
                    />

                    {!isPlaylist && (
                      <div className="search-card-play-overlay">
                        <span className="search-card-play-btn">
                          <Play size={20} fill="currentColor" />
                        </span>
                        <span className="search-card-play-label">Preview</span>
                      </div>
                    )}

                    {isPlaylist ? (
                      <>
                        <div className="search-card-badge-playlist">
                          <ListMusic size={12} />
                          <span>Playlist</span>
                        </div>
                        <div className="search-card-playlist-banner">
                          <ListMusic size={20} />
                          <span style={{ fontSize: '12px' }}>
                            {item.itemCount ? `${item.itemCount} items` : 'Playlist'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <span className="search-card-duration">{item.durationFormatted}</span>
                    )}
                  </div>

                  <div className="search-card-content">
                    <div>
                      <h4 className="search-card-title" title={item.title} onClick={() => handleItemActivate(item)}>
                        {item.title}
                      </h4>
                      <div className="search-card-submeta">
                        <span className="search-card-channel">{item.uploader}</span>
                        {views && (
                          <span className="search-card-views">
                            <Eye size={11} />
                            {views}
                          </span>
                        )}
                      </div>
                    </div>

                    {isPlaylist ? (
                      <button className="card-btn card-btn-primary" onClick={() => onOpenInDownloader(item)}>
                        <DownloadCloud size={14} />
                        <span>Inspect & Batch Download</span>
                      </button>
                    ) : (
                      <div className="search-card-actions">
                        <button
                          className="card-btn card-btn-ghost"
                          onClick={() => onPreview(item)}
                          title="Watch a preview before downloading"
                        >
                          <Play size={13} />
                          <span>Play</span>
                        </button>

                        {/* Split button: quick MP4, or a menu for a specific resolution. */}
                        <div className="card-split">
                          <button
                            className="card-btn card-btn-primary card-split-main"
                            onClick={() => onQuickDownload(item, 'video', defaultQuality)}
                            title={`Download MP4 (${defaultQuality})`}
                          >
                            <Video size={13} />
                            <span>MP4</span>
                          </button>
                          <button
                            className="card-btn card-btn-primary card-split-toggle"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenu(openMenu === `${cardKey}-v` ? null : `${cardKey}-v`);
                            }}
                            title="Choose video quality"
                            aria-label="Choose video quality"
                          >
                            <ChevronDown size={13} />
                          </button>

                          {openMenu === `${cardKey}-v` && (
                            <div
                              className={`card-menu ${idx % 4 >= 2 ? 'align-right' : ''}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="card-menu-head">Video quality</span>
                              {VIDEO_QUALITIES.map((q) => (
                                <button
                                  key={q.id}
                                  className="card-menu-item"
                                  onClick={() => {
                                    setOpenMenu(null);
                                    onQuickDownload(item, 'video', q.id);
                                  }}
                                >
                                  <span>{q.label}</span>
                                  <span className="card-menu-sub">{q.sub}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="card-split">
                          <button
                            className="card-btn card-btn-soft card-split-main"
                            onClick={() => onQuickDownload(item, 'audio', defaultAudioFormat)}
                            title={`Download audio (${defaultAudioFormat.toUpperCase()})`}
                          >
                            <Music size={13} />
                            <span>{defaultAudioFormat.toUpperCase()}</span>
                          </button>
                          <button
                            className="card-btn card-btn-soft card-split-toggle"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenu(openMenu === `${cardKey}-a` ? null : `${cardKey}-a`);
                            }}
                            title="Choose audio format"
                            aria-label="Choose audio format"
                          >
                            <ChevronDown size={13} />
                          </button>

                          {openMenu === `${cardKey}-a` && (
                            <div
                              className={`card-menu ${idx % 4 >= 2 ? 'align-right' : ''}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="card-menu-head">Audio format</span>
                              {AUDIO_FORMATS.map((a) => (
                                <button
                                  key={a.id}
                                  className="card-menu-item"
                                  onClick={() => {
                                    setOpenMenu(null);
                                    onQuickDownload(item, 'audio', a.id);
                                  }}
                                >
                                  <span>{a.label}</span>
                                  <span className="card-menu-sub">{a.sub}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div ref={sentinelRef} className="search-sentinel">
            {isLoadingMore ? (
              <span className="search-sentinel-text">
                <Loader2 size={16} className="spin-animation" />
                Loading more results...
              </span>
            ) : hasMore ? (
              <button type="button" className="load-more-btn" onClick={loadMore}>
                <span>Load More Results</span>
              </button>
            ) : (
              <span className="search-sentinel-text">That's every result for this search.</span>
            )}
          </div>
        </>
      ) : (
        <div className="solid-card search-empty-state">
          <Search size={30} color="var(--text-muted)" />
          <h3 style={{ fontSize: '18px' }}>
            {lastExecutedQuery ? 'No matches found' : 'Search YouTube from inside the app'}
          </h3>
          <p className="search-empty-copy">
            {lastExecutedQuery
              ? 'Try different keywords, or reset the duration and type filters above.'
              : 'Find any video, playlist, track or podcast without opening a browser. Preview it first, then download the exact quality you want.'}
          </p>

          {!lastExecutedQuery && recentSearches.length > 0 && (
            <div className="recent-chips">
              <span className="recent-chips-label">Recent searches</span>
              <div className="recent-chips-row">
                {recentSearches.slice(0, 8).map((term) => (
                  <button key={term} className="recent-chip" onClick={() => runSearch(term)}>
                    <Clock size={12} />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
