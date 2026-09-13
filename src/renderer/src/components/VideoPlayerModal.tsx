import React, { useEffect, useRef, useState } from 'react';
import { SearchResultItem } from '../types';
import {
  X,
  Video,
  Music,
  ExternalLink,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';

export type QuickQuality = 'best' | '2160p' | '1440p' | '1080p' | '720p' | '480p' | '360p';
export type QuickAudioFormat = 'mp3' | 'm4a' | 'flac' | 'wav';

interface VideoPlayerModalProps {
  item: SearchResultItem;
  /** Position within the result list, for the prev/next controls. */
  index: number;
  total: number;
  onNavigate: (direction: -1 | 1) => void;
  onClose: () => void;
  onQuickDownload: (item: SearchResultItem, formatType: 'video' | 'audio', quality: string) => void;
  onOpenInDownloader: (item: SearchResultItem) => void;
  onOpenExternal: (url: string) => void;
  defaultQuality: QuickQuality;
  defaultAudioFormat: QuickAudioFormat;
}

const VIDEO_QUALITIES: Array<{ id: QuickQuality; label: string }> = [
  { id: 'best', label: 'Best' },
  { id: '2160p', label: '4K' },
  { id: '1440p', label: '1440p' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
  { id: '480p', label: '480p' },
  { id: '360p', label: '360p' },
];

const AUDIO_FORMATS: Array<{ id: QuickAudioFormat; label: string }> = [
  { id: 'mp3', label: 'MP3 320k' },
  { id: 'm4a', label: 'M4A' },
  { id: 'flac', label: 'FLAC' },
  { id: 'wav', label: 'WAV' },
];

function formatViews(views?: number): string | null {
  if (!views || views <= 0) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;
  return `${views} views`;
}

/**
 * Watch-before-you-download preview.
 *
 * Plays the video through YouTube's privacy-enhanced embed rather than fetching
 * a stream, so opening a preview costs nothing and never touches the download
 * queue. Download buttons sit alongside the player so a video can be captured
 * the moment the user decides they want it.
 */
export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  item,
  index,
  total,
  onNavigate,
  onClose,
  onQuickDownload,
  onOpenInDownloader,
  onOpenExternal,
  defaultQuality,
  defaultAudioFormat,
}) => {
  const [quality, setQuality] = useState<QuickQuality>(defaultQuality);
  const [audioFormat, setAudioFormat] = useState<QuickAudioFormat>(defaultAudioFormat);
  const [showOptions, setShowOptions] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  // Keyboard: Esc closes, arrows move through the result list.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && index < total - 1) {
        onNavigate(1);
      } else if (e.key === 'ArrowLeft' && index > 0) {
        onNavigate(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onNavigate, index, total]);

  // Prevent the page behind the overlay from scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const views = formatViews(item.viewCount);
  const embedSrc = `https://www.youtube-nocookie.com/embed/${item.id}?autoplay=1&rel=0&modestbranding=1`;

  return (
    <div
      className="player-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview: ${item.title}`}
    >
      <div className="player-shell" onClick={(e) => e.stopPropagation()}>
        <div className="player-header">
          <div className="player-header-text">
            <h3 className="player-title" title={item.title}>
              {item.title}
            </h3>
            <div className="player-meta">
              <span className="player-channel">{item.uploader}</span>
              {views && (
                <>
                  <span>•</span>
                  <span className="player-meta-item">
                    <Eye size={13} />
                    {views}
                  </span>
                </>
              )}
              {item.durationFormatted && item.durationFormatted !== 'Playlist' && (
                <>
                  <span>•</span>
                  <span className="mono-text">{item.durationFormatted}</span>
                </>
              )}
            </div>
          </div>

          <button ref={closeRef} className="icon-btn" onClick={onClose} title="Close preview (Esc)" aria-label="Close preview">
            <X size={18} />
          </button>
        </div>

        <div className="player-frame">
          <iframe
            key={item.id}
            src={embedSrc}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />

          {total > 1 && (
            <>
              <button
                className="player-nav player-nav-prev"
                onClick={() => onNavigate(-1)}
                disabled={index <= 0}
                title="Previous result (←)"
                aria-label="Previous result"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                className="player-nav player-nav-next"
                onClick={() => onNavigate(1)}
                disabled={index >= total - 1}
                title="Next result (→)"
                aria-label="Next result"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>

        {showOptions && (
          <div className="player-options">
            <div className="player-option-row">
              <span className="player-option-label">Video quality</span>
              <div className="player-chip-group">
                {VIDEO_QUALITIES.map((q) => (
                  <button
                    key={q.id}
                    className={`player-chip ${quality === q.id ? 'active' : ''}`}
                    onClick={() => setQuality(q.id)}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="player-option-row">
              <span className="player-option-label">Audio format</span>
              <div className="player-chip-group">
                {AUDIO_FORMATS.map((a) => (
                  <button
                    key={a.id}
                    className={`player-chip ${audioFormat === a.id ? 'active' : ''}`}
                    onClick={() => setAudioFormat(a.id)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="player-actions">
          <div className="player-actions-left">
            <button
              className={`player-ghost-btn ${showOptions ? 'active' : ''}`}
              onClick={() => setShowOptions((v) => !v)}
              title="Choose quality and audio format"
            >
              <SlidersHorizontal size={15} />
              <span>{showOptions ? 'Hide options' : 'Options'}</span>
            </button>

            <button
              className="player-ghost-btn"
              onClick={() => onOpenInDownloader(item)}
              title="Open in the downloader for subtitles, cover art and full format list"
            >
              <ExternalLink size={15} />
              <span>Advanced</span>
            </button>

            <button
              className="player-ghost-btn"
              onClick={() => onOpenExternal(item.url)}
              title="Open on YouTube"
            >
              <span>Watch on YouTube</span>
            </button>
          </div>

          <div className="player-actions-right">
            <button
              className="player-secondary-btn"
              onClick={() => onQuickDownload(item, 'audio', audioFormat)}
              title={`Download audio as ${audioFormat.toUpperCase()}`}
            >
              <Music size={15} />
              <span>{audioFormat.toUpperCase()}</span>
            </button>

            <button
              className="btn-primary-action"
              onClick={() => onQuickDownload(item, 'video', quality)}
              title={`Download video (${quality})`}
            >
              <Video size={16} />
              <span>Download {quality === 'best' ? 'Best' : quality}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
