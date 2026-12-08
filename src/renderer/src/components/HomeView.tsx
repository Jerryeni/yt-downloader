import React, { useEffect, useState } from 'react';
import {
  Link2,
  ClipboardPaste,
  ArrowRight,
  Loader2,
  X,
  Play,
  Download,
  Radio,
  Flame,
  Film,
  Music2,
  Mic,
  Gamepad2,
  Sparkles,
  CheckCircle2,
  ListMusic,
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import { DiscoverSection, SearchResultItem } from '../types';
import { FEATURED_PLATFORMS, detectPlatform, looksLikeUrl } from '../../../shared/platforms';
import { triggerHaptic } from '../services/nativeBridge';
import { SponsoredCard } from './SponsoredCard';

interface HomeViewProps {
  url: string;
  setUrl: (url: string) => void;
  isAnalyzing: boolean;
  clipboardUrl: string | null;
  onAnalyze: (targetUrl?: string) => void;
  onUseClipboardUrl: (url: string) => void;
  onDismissClipboard: () => void;
  onPlayItem: (item: SearchResultItem) => void;
  onOpenDownloadForItem: (item: SearchResultItem) => void;
  onQuickAudio: (item: SearchResultItem) => void;
  onOpenBatchTab: () => void;
  onOpenPricing?: () => void;
  onFetchDiscover: (category: string, genre: string, sort: string) => Promise<DiscoverSection[]>;
  onReadClipboard: () => Promise<string>;
}

const CATEGORIES = [
  { id: 'all', label: 'For You', icon: Flame },
  { id: 'movies', label: 'Movies', icon: Film },
  { id: 'music', label: 'Music', icon: Music2 },
  { id: 'live', label: 'Live Now', icon: Radio },
  { id: 'podcasts', label: 'Podcasts', icon: Mic },
  { id: 'gaming', label: 'Gaming', icon: Gamepad2 },
];

const SUB_GENRES: Record<string, Array<{ id: string; label: string }>> = {
  movies: [
    { id: 'all', label: 'All Movies' },
    { id: 'action', label: 'Action' },
    { id: 'nollywood', label: 'Nollywood' },
    { id: 'scifi', label: 'Sci-Fi' },
    { id: 'comedy', label: 'Comedy' },
    { id: 'documentary', label: 'Docs' },
    { id: 'trailers', label: '4K Trailers' },
  ],
  music: [
    { id: 'all', label: 'All Music' },
    { id: 'afrobeats', label: 'Afrobeats' },
    { id: 'amapiano', label: 'Amapiano' },
    { id: 'hiphop', label: 'Hip-Hop' },
    { id: 'rnb', label: 'R&B & Soul' },
    { id: 'gospel', label: 'Gospel' },
    { id: 'djmix', label: 'DJ Mixes' },
    { id: 'lofi', label: 'Lo-Fi' },
  ],
};

function formatViews(views?: number): string | null {
  if (!views || views <= 0) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
}

export const HomeView: React.FC<HomeViewProps> = ({
  url,
  setUrl,
  isAnalyzing,
  clipboardUrl,
  onAnalyze,
  onUseClipboardUrl,
  onDismissClipboard,
  onPlayItem,
  onOpenDownloadForItem,
  onQuickAudio,
  onOpenBatchTab,
  onOpenPricing,
  onFetchDiscover,
  onReadClipboard,
}) => {
  const [category, setCategory] = useState<string>('all');
  const [genre, setGenre] = useState<string>('all');
  const [sort, setSort] = useState<'popular' | 'newest' | 'longest'>('popular');
  const [sections, setSections] = useState<DiscoverSection[]>([]);
  const [loadingFeed, setLoadingFeed] = useState<boolean>(true);

  const detectedPlatform = looksLikeUrl(url) ? detectPlatform(url) : null;
  const clipboardPlatform = clipboardUrl ? detectPlatform(clipboardUrl) : null;
  const activeSubGenres = SUB_GENRES[category];

  useEffect(() => {
    let active = true;
    setLoadingFeed(true);
    onFetchDiscover(category, genre, sort)
      .then((data) => {
        if (active) setSections(data);
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [category, genre, sort, onFetchDiscover]);

  const handleCategoryChange = (nextCat: string) => {
    triggerHaptic('light');
    setCategory(nextCat);
    setGenre('all');
    setSort(nextCat === 'movies' ? 'longest' : 'popular');
  };

  const handlePaste = async () => {
    triggerHaptic('light');
    const text = await onReadClipboard();
    if (text?.trim()) {
      setUrl(text.trim());
      if (looksLikeUrl(text.trim())) {
        onAnalyze(text.trim());
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || isAnalyzing) return;
    triggerHaptic('medium');
    onAnalyze(url.trim());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Hero Universal Link Grabber */}
      <section className="hero-grabber">
        <div className="hero-headline">
          <div>
            <h1 className="hero-title">Save &amp; Stream Anything.</h1>
            <p className="hero-subtitle">
              Paste any link from YouTube, TikTok, Instagram, Facebook, X, Twitch, or 1,000+ sites in 4K, trimmed clips &amp; Hi-Fi Audio.
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost-pill"
            onClick={() => {
              triggerHaptic('light');
              onOpenBatchTab();
            }}
            title="Batch paste multiple links"
          >
            <Layers size={14} />
            <span>Batch</span>
          </button>
        </div>

        {/* Clipboard Auto-Detect Pill */}
        {clipboardUrl && clipboardPlatform && (
          <div className="clipboard-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
              <span
                style={{
                  padding: '3px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  background: clipboardPlatform.bgSubtle,
                  color: clipboardPlatform.color,
                  flexShrink: 0,
                }}
              >
                {clipboardPlatform.name}
              </span>
              <span
                style={{
                  fontSize: '12.5px',
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {clipboardUrl}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className="btn-accent-pill"
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={() => {
                  triggerHaptic('medium');
                  onUseClipboardUrl(clipboardUrl);
                }}
              >
                Grab
              </button>
              <button
                type="button"
                className="circle-icon-btn"
                style={{ width: '28px', height: '28px' }}
                onClick={onDismissClipboard}
                aria-label="Dismiss clipboard link"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Unified Link Input */}
        <form onSubmit={handleSubmit} className="pill-input-bar">
          {detectedPlatform ? (
            <span
              style={{
                padding: '4px 9px',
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
            <Link2 size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
          )}

          <input
            type="url"
            inputMode="url"
            className="pill-input"
            placeholder="Paste video, reel, short, movie, or playlist link..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={isAnalyzing}
          />

          {url ? (
            <button
              type="button"
              onClick={() => setUrl('')}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                padding: '6px',
                cursor: 'pointer',
                display: 'flex',
              }}
              aria-label="Clear URL"
            >
              <X size={16} />
            </button>
          ) : (
            <button type="button" className="btn-ghost-pill" onClick={handlePaste}>
              <ClipboardPaste size={13} />
              <span>Paste</span>
            </button>
          )}

          <button type="submit" className="btn-accent-pill" disabled={!url.trim() || isAnalyzing}>
            {isAnalyzing ? (
              <Loader2 size={16} className="spin-animation" />
            ) : (
              <>
                <span>Go</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>

        {/* Supported Platforms Strip */}
        <div className="platform-strip no-scrollbar">
          {FEATURED_PLATFORMS.map((p) => (
            <div key={p.id} className="platform-chip">
              <span className="platform-dot" style={{ backgroundColor: p.color }} />
              <span>{p.name}</span>
              {p.supportsWatermarkFree && <CheckCircle2 size={11} color="var(--accent)" />}
            </div>
          ))}
        </div>
      </section>

      {/* Primary Category Strip (Minimal Apple × Spotify) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="category-chips-row no-scrollbar">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`filter-chip ${active ? 'active' : ''}`}
                onClick={() => handleCategoryChange(c.id)}
              >
                <Icon size={14} />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sleek Sub-Genre + Sort Bar (ONLY shown inside Movies or Music — keeps Home super clean!) */}
        {activeSubGenres && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div className="category-chips-row no-scrollbar" style={{ flex: 1 }}>
              {activeSubGenres.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`subgenre-pill ${genre === g.id ? 'active' : ''}`}
                  onClick={() => {
                    triggerHaptic('light');
                    setGenre(g.id);
                  }}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
              <ArrowUpDown size={13} color="var(--text-muted)" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
                aria-label="Sort category"
                className="sleek-select-pill"
              >
                <option value="popular">Popular</option>
                <option value="newest">Newest</option>
                <option value="longest">Full Length</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Discovery Carousels + Neat Sponsored Card */}
      {loadingFeed ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {[1, 2].map((s) => (
            <div key={s} className="section-block">
              <div className="skeleton-shimmer" style={{ width: '180px', height: '22px' }} />
              <div className="media-carousel no-scrollbar">
                {[1, 2, 3, 4].map((card) => (
                  <div key={card} className="media-card" style={{ pointerEvents: 'none' }}>
                    <div className="skeleton-shimmer" style={{ width: '100%', aspectRatio: '16/9', borderRadius: 0 }} />
                    <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div className="skeleton-shimmer" style={{ height: '14px', width: '90%' }} />
                      <div className="skeleton-shimmer" style={{ height: '12px', width: '55%' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : sections.length > 0 ? (
        sections.map((section, sectionIdx) => (
          <React.Fragment key={section.id}>
            <section className="section-block">
              <div className="section-header">
                <div>
                  <div className="section-title-row">
                    <h2 className="section-title">{section.title}</h2>
                    {section.badge === 'LIVE' ? (
                      <span className="live-badge">
                        <span className="live-dot" />
                        LIVE
                      </span>
                    ) : section.badge ? (
                      <span className="genre-micro-badge">{section.badge}</span>
                    ) : null}
                  </div>
                  <p className="section-sub">{section.subtitle}</p>
                </div>
              </div>

              <div className="media-carousel no-scrollbar">
                {section.items.map((item) => {
                  const views = formatViews(item.viewCount);
                  return (
                    <article
                      key={`${section.id}-${item.id}`}
                      className="media-card"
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

                        {item.isLive ? (
                          <div className="thumb-pill-tl">
                            <span className="live-badge">
                              <span className="live-dot" />
                              LIVE
                            </span>
                          </div>
                        ) : item.isPlaylist ? (
                          <div className="thumb-pill-tl">
                            <span className="thumb-tag-dark">
                              <ListMusic size={11} />
                              PLAYLIST
                            </span>
                          </div>
                        ) : category === 'movies' ? (
                          <div className="thumb-pill-tl">
                            <span className="thumb-tag-dark">
                              <Film size={11} />
                              HD
                            </span>
                          </div>
                        ) : null}

                        {!item.isLive && (
                          <span className="thumb-pill-br">{item.durationFormatted}</span>
                        )}
                      </div>

                      <div className="media-card-body">
                        <div>
                          <h3 className="media-card-title">{item.title}</h3>
                          <div className="media-card-meta" style={{ marginTop: '4px' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.uploader}
                            </span>
                            {views && <span style={{ flexShrink: 0 }}>{views}</span>}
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
                            <span>Save</span>
                          </button>
                          {!item.isPlaylist && (
                            <button
                              type="button"
                              className="mini-action-btn"
                              onClick={() => {
                                triggerHaptic('light');
                                onQuickAudio(item);
                              }}
                              title="Quick extract 320kbps MP3"
                            >
                              <Music2 size={13} />
                              <span>MP3</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Neat, single non-intrusive Sponsored Card placed cleanly after the first carousel */}
            {sectionIdx === 0 && (
              <SponsoredCard
                variant="inline"
                slotId={category === 'movies' ? 'desktop-bundle' : 'creator-pro'}
                onOpenPricing={onOpenPricing}
              />
            )}
          </React.Fragment>
        ))
      ) : (
        <div className="solid-card" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <Sparkles size={26} color="var(--accent)" style={{ marginBottom: '10px' }} />
          <h3 style={{ fontSize: '17px' }}>Ready to Grab Any Video</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '380px', marginInline: 'auto' }}>
            Paste a link from YouTube, TikTok, Instagram, Facebook, X, or Twitch above — or tap Search to discover movies, music &amp; live streams.
          </p>
        </div>
      )}
    </div>
  );
};
