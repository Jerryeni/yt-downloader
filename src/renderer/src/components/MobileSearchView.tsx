import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Loader2,
  Play,
  Download,
  Music2,
  ListMusic,
  Radio,
  Sparkles,
  Video,
  Film,
  Clock,
  Eye,
  RotateCw,
  AlertCircle,
  Link2,
  SlidersHorizontal,
} from 'lucide-react';
import { SearchResultItem } from '../types';
import { SearchState } from '../hooks/useSearchState';
import { useSuggestions } from '../hooks/useSuggestions';
import { looksLikeUrl, detectPlatform } from '../../../shared/platforms';
import { triggerHaptic } from '../services/nativeBridge';
import { SponsoredCard } from './SponsoredCard';

interface MobileSearchViewProps {
  search: SearchState;
  onFetchSuggestions: (query: string) => Promise<string[]>;
  onAnalyzeDirectUrl: (url: string) => void;
  onPlayItem: (item: SearchResultItem) => void;
  onOpenDownloadForItem: (item: SearchResultItem) => void;
  onQuickAudio: (item: SearchResultItem) => void;
  onOpenPricing?: () => void;
}

const SMART_QUICK_PICKS = [
  { label: 'Latest Nollywood Full Movie', type: 'movie' as const },
  { label: 'Afrobeats 2026 Hits', type: 'music' as const },
  { label: '4K Action Full Movie', type: 'movie' as const },
  { label: 'Amapiano DJ Mix', type: 'music' as const },
  { label: 'Gospel Worship Live', type: 'music' as const },
  { label: 'Live Music Radio', type: 'live' as const },
];

function formatViews(views?: number): string | null {
  if (!views || views <= 0) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
}

export const MobileSearchView: React.FC<MobileSearchViewProps> = ({
  search,
  onFetchSuggestions,
  onAnalyzeDirectUrl,
  onPlayItem,
  onOpenDownloadForItem,
  onQuickAudio,
  onOpenPricing,
}) => {
  const {
    query,
    setQuery,
    filterType,
    duration,
    sortBy,
    uploadDate,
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
  } = search;

  const [focused, setFocused] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [showFiltersTray, setShowFiltersTray] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isUrlInput = looksLikeUrl(query);
  const detectedPlatform = isUrlInput ? detectPlatform(query) : null;
  const suggestions = useSuggestions(isUrlInput ? '' : query, recentSearches, onFetchSuggestions, focused);
  const showDropdown = focused && !isUrlInput && suggestions.length > 0;

  const activeAdvancedCount =
    (sortBy !== 'relevance' ? 1 : 0) +
    (duration !== 'any' ? 1 : 0) +
    (uploadDate !== 'any' ? 1 : 0);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore && !isSearching) {
          loadMore();
        }
      },
      { rootMargin: '360px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, isLoadingMore, isSearching, loadMore, results.length]);

  const runSearch = (term: string, forcedType?: SearchState['filterType']) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setFocused(false);
    setHighlighted(-1);
    inputRef.current?.blur();

    if (looksLikeUrl(trimmed)) {
      triggerHaptic('medium');
      onAnalyzeDirectUrl(trimmed);
      return;
    }

    triggerHaptic('light');
    setQuery(trimmed);
    if (forcedType) {
      applyFilters({ filterType: forcedType });
      executeSearch(trimmed, { filterType: forcedType, page: 1, append: false });
    } else {
      executeSearch(trimmed, { page: 1, append: false });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showDropdown && highlighted >= 0 && suggestions[highlighted]) {
      runSearch(suggestions[highlighted].term);
      return;
    }
    runSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setFocused(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
      {/* Spotlight Search Input */}
      <div style={{ position: 'relative' }}>
        <form onSubmit={handleSubmit} className="pill-input-bar" autoComplete="off">
          {detectedPlatform ? (
            <span
              style={{
                padding: '3px 8px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 800,
                background: detectedPlatform.bgSubtle,
                color: detectedPlatform.color,
                flexShrink: 0,
              }}
            >
              {detectedPlatform.shortName}
            </span>
          ) : (
            <Search size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          )}

          <input
            ref={inputRef}
            type="text"
            className="pill-input"
            placeholder="Search movies, songs, artists, live streams, or paste any link..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlighted(-1);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 140)}
            onKeyDown={handleKeyDown}
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                clearSearch();
                inputRef.current?.focus();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                padding: '6px',
                cursor: 'pointer',
                display: 'flex',
              }}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}

          <button type="submit" className="btn-accent-pill" disabled={!query.trim() || isSearching}>
            {isSearching ? (
              <Loader2 size={15} className="spin-animation" />
            ) : isUrlInput ? (
              <>
                <Link2 size={14} />
                <span>Grab</span>
              </>
            ) : (
              <span>Search</span>
            )}
          </button>
        </form>

        {/* Live Autocomplete */}
        {showDropdown && (
          <div className="suggestions-dropdown">
            {suggestions.map((s, idx) => (
              <div
                key={`${s.source}-${s.term}`}
                className={`suggestion-row ${idx === highlighted ? 'highlighted' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  runSearch(s.term);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  {s.source === 'recent' ? (
                    <Clock size={14} color="var(--text-muted)" />
                  ) : (
                    <Search size={14} color="var(--text-muted)" />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.term}
                  </span>
                </div>
                {s.source === 'recent' && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeRecentSearch(s.term);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      padding: '2px',
                      cursor: 'pointer',
                    }}
                    aria-label="Remove recent search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Smart Mode Pills + Single Clean Filters Toggle (Zero Clutter!) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div className="category-chips-row no-scrollbar" style={{ flex: 1 }}>
          {[
            { id: 'all', label: 'All', icon: Sparkles },
            { id: 'movie', label: 'Movies', icon: Film },
            { id: 'music', label: 'Music', icon: Music2 },
            { id: 'video', label: 'Videos', icon: Video },
            { id: 'live', label: 'Live', icon: Radio },
            { id: 'playlist', label: 'Playlists', icon: ListMusic },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <button
                key={f.id}
                type="button"
                className={`filter-chip ${filterType === f.id ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  applyFilters({ filterType: f.id as any });
                }}
              >
                <Icon size={13} />
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className={`filter-chip ${showFiltersTray || activeAdvancedCount > 0 ? 'active' : ''}`}
          style={{ flexShrink: 0 }}
          onClick={() => {
            triggerHaptic('light');
            setShowFiltersTray((v) => !v);
          }}
        >
          <SlidersHorizontal size={13} />
          <span>Sort{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}</span>
        </button>
      </div>

      {/* Collapsible Apple Glass Smart Sort & Filter Tray */}
      {showFiltersTray && (
        <div className="solid-card" style={{ padding: '14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '5px', textTransform: 'uppercase' }}>
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => applyFilters({ sortBy: e.target.value as any })}
              className="sleek-select-pill"
              style={{ width: '100%' }}
            >
              <option value="relevance">Best Match</option>
              <option value="views">Most Popular</option>
              <option value="date">Newest First</option>
              <option value="longest">Longest (Full Movies)</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '5px', textTransform: 'uppercase' }}>
              Duration
            </label>
            <select
              value={duration}
              onChange={(e) => applyFilters({ duration: e.target.value as any })}
              className="sleek-select-pill"
              style={{ width: '100%' }}
            >
              <option value="any">Any Length</option>
              <option value="short">Short (&lt; 4 min)</option>
              <option value="medium">Medium (4–20 min)</option>
              <option value="long">Full Length (&gt; 20 min)</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '5px', textTransform: 'uppercase' }}>
              Uploaded
            </label>
            <select
              value={uploadDate}
              onChange={(e) => applyFilters({ uploadDate: e.target.value as any })}
              className="sleek-select-pill"
              style={{ width: '100%' }}
            >
              <option value="any">Any Time</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
          </div>
        </div>
      )}

      {/* Results / Loading / Empty States */}
      {isSearching && results.length === 0 ? (
        <div className="search-results-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="media-card grid-fluid" style={{ pointerEvents: 'none' }}>
              <div className="skeleton-shimmer" style={{ width: '100%', aspectRatio: '16/9', borderRadius: 0 }} />
              <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className="skeleton-shimmer" style={{ height: '14px', width: '88%' }} />
                <div className="skeleton-shimmer" style={{ height: '12px', width: '50%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : error && results.length === 0 ? (
        <div className="solid-card" style={{ textAlign: 'center', padding: '36px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <AlertCircle size={28} color="var(--danger)" />
          <h3 style={{ fontSize: '16px' }}>Search couldn&apos;t complete</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '340px' }}>{error}</p>
          <button type="button" className="btn-ghost-pill" onClick={retryLastSearch}>
            <RotateCw size={14} />
            <span>Try Again</span>
          </button>
        </div>
      ) : results.length > 0 ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            <span>
              <strong>{results.length}</strong> results for &ldquo;{lastExecutedQuery}&rdquo;
            </span>
            <button
              type="button"
              onClick={clearSearch}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer', fontSize: '12.5px' }}
            >
              Clear
            </button>
          </div>

          <div className="search-results-grid">
            {results.map((item, idx) => {
              const views = formatViews(item.viewCount);
              return (
                <React.Fragment key={`${item.id}-${item.isPlaylist ? 'pl' : 'v'}`}>
                  <article
                    className="media-card grid-fluid"
                    onClick={() => {
                      triggerHaptic('light');
                      if (item.isPlaylist) onOpenDownloadForItem(item);
                      else onPlayItem(item);
                    }}
                  >
                    <div className="media-thumb-box">
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        className="media-thumb-img"
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`;
                        }}
                      />
                      <div className="media-thumb-overlay">
                        <span className="play-fab">
                          <Play size={18} fill="currentColor" style={{ marginLeft: '2px' }} />
                        </span>
                      </div>

                      {item.isLive && (
                        <div className="thumb-pill-tl">
                          <span className="live-badge">
                            <span className="live-dot" />
                            LIVE
                          </span>
                        </div>
                      )}

                      {item.isPlaylist && (
                        <div className="thumb-pill-tl">
                          <span className="thumb-tag-dark">
                            <ListMusic size={11} />
                            {item.itemCount ? `${item.itemCount} tracks` : 'PLAYLIST'}
                          </span>
                        </div>
                      )}

                      {!item.isLive && <span className="thumb-pill-br">{item.durationFormatted}</span>}
                    </div>

                    <div className="media-card-body">
                      <div>
                        <h3 className="media-card-title">{item.title}</h3>
                        <div className="media-card-meta" style={{ marginTop: '4px' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.uploader}
                          </span>
                          {views && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                              <Eye size={11} />
                              {views}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="media-card-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="mini-action-btn accent"
                          onClick={() => {
                            triggerHaptic('medium');
                            onOpenDownloadForItem(item);
                          }}
                        >
                          <Download size={13} />
                          <span>{item.isPlaylist ? 'Open Playlist' : 'Download'}</span>
                        </button>

                        {!item.isPlaylist && (
                          <>
                            <button
                              type="button"
                              className="mini-action-btn"
                              onClick={() => {
                                triggerHaptic('light');
                                onPlayItem(item);
                              }}
                            >
                              <Play size={13} />
                              <span>Watch</span>
                            </button>
                            <button
                              type="button"
                              className="mini-action-btn"
                              style={{ flex: '0 0 auto', paddingInline: '10px' }}
                              onClick={() => {
                                triggerHaptic('light');
                                onQuickAudio(item);
                              }}
                              title="Quick MP3"
                            >
                              <Music2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>

                  {idx === 5 && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <SponsoredCard variant="inline" slotId="creator-pro" onOpenPricing={onOpenPricing} />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div ref={sentinelRef} style={{ display: 'flex', justifyContent: 'center', padding: '14px 0' }}>
            {isLoadingMore ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                <Loader2 size={16} className="spin-animation" color="var(--accent)" />
                Loading more...
              </span>
            ) : hasMore ? (
              <button type="button" className="btn-ghost-pill" onClick={loadMore}>
                Load More Results
              </button>
            ) : (
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>End of results</span>
            )}
          </div>
        </>
      ) : (
        <div className="solid-card" style={{ padding: '28px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '14px' }}>
          <Search size={30} color="var(--accent)" />
          <div>
            <h3 style={{ fontSize: '18px' }}>Smart Search for Movies, Music &amp; Clips</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '400px', lineHeight: 1.5, marginTop: '5px' }}>
              Pick <strong>Movies</strong> for full-length cinema, <strong>Music</strong> for official tracks &amp; DJ mixes, or paste any TikTok, Instagram, Facebook, or YouTube URL.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}>
            {SMART_QUICK_PICKS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="btn-ghost-pill"
                onClick={() => runSearch(p.label, p.type)}
              >
                {p.type === 'movie' ? <Film size={12} color="var(--accent)" /> : p.type === 'live' ? <Radio size={12} color="var(--live)" /> : <Music2 size={12} color="var(--accent)" />}
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          {recentSearches.length > 0 && (
            <div style={{ width: '100%', paddingTop: '12px', borderTop: '1px solid var(--border-default)' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Recent Searches
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '7px' }}>
                {recentSearches.slice(0, 6).map((term) => (
                  <button key={term} type="button" className="subgenre-pill" onClick={() => runSearch(term)}>
                    <Clock size={11} style={{ marginRight: '5px' }} />
                    {term}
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
