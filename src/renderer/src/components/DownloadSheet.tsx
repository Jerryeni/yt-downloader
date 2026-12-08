import React, { useState } from 'react';
import {
  X,
  Video,
  Music,
  Download,
  Play,
  Scissors,
  Image as ImageIcon,
  Subtitles,
  Folder,
  Eye,
  ChevronDown,
  ChevronUp,
  HardDrive,
  CheckCircle2,
} from 'lucide-react';
import { VideoMetadata, DownloadRequest } from '../types';
import { PLATFORMS, detectPlatform } from '../../../shared/platforms';
import { triggerHaptic } from '../services/nativeBridge';
import { SponsoredCard } from './SponsoredCard';

interface DownloadSheetProps {
  metadata: VideoMetadata;
  downloadFolder: string;
  defaultVideoQuality: string;
  defaultAudioFormat: string;
  embedThumbnailDefault: boolean;
  saveToOfflineLibraryDefault: boolean;
  isElectron: boolean;
  onChangeFolder: () => void;
  onStartDownload: (request: DownloadRequest) => void;
  onPlayNow: (metadata: VideoMetadata) => void;
  onOpenPricing?: () => void;
  onClose: () => void;
}

const FALLBACK_QUALITIES = [
  { id: '2160p', label: '4K · 2160p', sub: 'Ultra HD' },
  { id: '1440p', label: '1440p', sub: 'Quad HD' },
  { id: '1080p', label: '1080p', sub: 'Full HD' },
  { id: '720p', label: '720p', sub: 'HD' },
  { id: '480p', label: '480p', sub: 'Data Saver' },
];

const AUDIO_FORMATS: Array<{ id: 'mp3' | 'm4a' | 'flac' | 'wav'; label: string; sub: string }> = [
  { id: 'mp3', label: 'MP3 320k', sub: 'Universal' },
  { id: 'm4a', label: 'M4A AAC', sub: 'Apple Native' },
  { id: 'flac', label: 'FLAC', sub: 'Lossless' },
  { id: 'wav', label: 'WAV', sub: 'Studio Raw' },
];

function formatViews(views: number): string {
  if (!views) return '';
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;
  return `${views} views`;
}

function parseToSec(ts: string): number | null {
  const c = ts.trim();
  if (!c) return null;
  if (/^\d+(\.\d+)?$/.test(c)) return parseFloat(c);
  const parts = c.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export const DownloadSheet: React.FC<DownloadSheetProps> = ({
  metadata,
  downloadFolder,
  defaultVideoQuality,
  defaultAudioFormat,
  embedThumbnailDefault,
  saveToOfflineLibraryDefault,
  isElectron,
  onChangeFolder,
  onStartDownload,
  onPlayNow,
  onOpenPricing,
  onClose,
}) => {
  const platformInfo = metadata.platform ? PLATFORMS[metadata.platform] : detectPlatform(metadata.url);

  const [formatType, setFormatType] = useState<'video' | 'audio'>('video');
  const [selectedQuality, setSelectedQuality] = useState<string>(defaultVideoQuality || 'best');
  const [selectedAudioFormat, setSelectedAudioFormat] = useState<'mp3' | 'm4a' | 'flac' | 'wav'>(
    (['mp3', 'm4a', 'flac', 'wav'].includes(defaultAudioFormat) ? defaultAudioFormat : 'mp3') as any
  );
  const [embedThumbnail, setEmbedThumbnail] = useState<boolean>(embedThumbnailDefault);
  const [embedSubtitles, setEmbedSubtitles] = useState<boolean>(false);
  const [subtitleLang, setSubtitleLang] = useState<string>(metadata.subtitles?.[0]?.lang || 'en');
  const [saveToLibrary, setSaveToLibrary] = useState<boolean>(saveToOfflineLibraryDefault);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [trimEnabled, setTrimEnabled] = useState<boolean>(false);
  const [clipStart, setClipStart] = useState<string>('00:00');
  const [clipEnd, setClipEnd] = useState<string>('00:30');

  const startSec = parseToSec(clipStart);
  const endSec = parseToSec(clipEnd);
  const trimValid =
    trimEnabled &&
    ((startSec !== null && startSec > 0) ||
      (endSec !== null && (startSec === null || endSec > startSec)));
  const trimLengthSec =
    trimValid && startSec !== null && endSec !== null && endSec > startSec
      ? Math.round(endSec - startSec)
      : null;

  const availableVideoCards =
    metadata.videoFormats && metadata.videoFormats.length > 0
      ? metadata.videoFormats.slice(0, 6).map((f) => ({
          id: f.resolution || f.formatId,
          label: f.resolution || 'HD',
          sub:
            f.filesizeFormatted && f.filesizeFormatted !== 'Unknown size'
              ? f.filesizeFormatted
              : `${f.fps || 30} fps`,
        }))
      : FALLBACK_QUALITIES;

  const applyPreset = (start: string, end: string) => {
    triggerHaptic('light');
    setTrimEnabled(true);
    setClipStart(start);
    setClipEnd(end);
  };

  const handleConfirm = () => {
    triggerHaptic('success');
    const req: DownloadRequest = {
      id: `${metadata.id || 'media'}-${Date.now()}`,
      url: metadata.url,
      title: metadata.title,
      thumbnail: metadata.thumbnail,
      channel: metadata.uploader || metadata.channel,
      platform: platformInfo.id,
      formatType,
      quality: formatType === 'video' ? selectedQuality : selectedAudioFormat,
      audioFormat: selectedAudioFormat,
      outputPath: downloadFolder,
      embedSubtitles: formatType === 'video' && embedSubtitles,
      subtitleLang,
      embedThumbnail,
      clipStart: trimValid ? clipStart.trim() : undefined,
      clipEnd: trimValid ? clipEnd.trim() : undefined,
      saveToLibrary,
    };
    onStartDownload(req);
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="apple-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        {/* Media Header Card */}
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
          <div
            style={{
              width: '112px',
              aspectRatio: '16/9',
              borderRadius: '14px',
              overflow: 'hidden',
              background: '#000',
              position: 'relative',
              flexShrink: 0,
              cursor: 'pointer',
            }}
            onClick={() => {
              triggerHaptic('light');
              onPlayNow(metadata);
            }}
          >
            {metadata.thumbnail ? (
              <img
                src={metadata.thumbnail}
                alt={metadata.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : null}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.9)',
                  color: '#050507',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Play size={14} fill="currentColor" style={{ marginLeft: '1px' }} />
              </span>
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: platformInfo.bgSubtle,
                  color: platformInfo.color,
                }}
              >
                {platformInfo.name}
              </span>
              {platformInfo.supportsWatermarkFree && (
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: 'var(--accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                  }}
                >
                  <CheckCircle2 size={11} />
                  No Watermark
                </span>
              )}
              {metadata.isLive && (
                <span className="live-badge">
                  <span className="live-dot" />
                  LIVE
                </span>
              )}
            </div>

            <h3
              style={{
                fontSize: '15.5px',
                lineHeight: 1.3,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {metadata.title}
            </h3>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginTop: '4px',
                fontSize: '12px',
                color: 'var(--text-secondary)',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {metadata.uploader}
              </span>
              {metadata.durationFormatted && (
                <>
                  <span>·</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{metadata.durationFormatted}</span>
                </>
              )}
              {metadata.viewCount > 0 && (
                <>
                  <span>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <Eye size={11} />
                    {formatViews(metadata.viewCount)}
                  </span>
                </>
              )}
            </div>
          </div>

          <button className="circle-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Segmented Format Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div className="segmented-nav" style={{ flex: 1 }}>
            <button
              type="button"
              className={`segmented-btn ${formatType === 'video' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                triggerHaptic('light');
                setFormatType('video');
              }}
            >
              <Video size={14} />
              <span>Video (MP4)</span>
            </button>
            <button
              type="button"
              className={`segmented-btn ${formatType === 'audio' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                triggerHaptic('light');
                setFormatType('audio');
              }}
            >
              <Music size={14} />
              <span>Audio (MP3/FLAC)</span>
            </button>
          </div>

          <button
            type="button"
            className="btn-ghost-pill"
            onClick={() => {
              triggerHaptic('light');
              onPlayNow(metadata);
            }}
          >
            <Play size={13} fill="currentColor" />
            <span>Stream</span>
          </button>
        </div>

        {/* Quality / Audio Format Grid */}
        {formatType === 'video' ? (
          <div className="format-grid">
            <button
              type="button"
              className={`format-pill-card ${selectedQuality === 'best' ? 'selected' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setSelectedQuality('best');
              }}
            >
              <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Best Auto
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Max Quality
              </span>
            </button>

            {availableVideoCards.map((card) => (
              <button
                key={card.id}
                type="button"
                className={`format-pill-card ${selectedQuality === card.id ? 'selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedQuality(card.id);
                }}
              >
                <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {card.label}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  {card.sub}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="format-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            {AUDIO_FORMATS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`format-pill-card ${selectedAudioFormat === a.id ? 'selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedAudioFormat(a.id);
                }}
              >
                <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {a.label}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{a.sub}</span>
              </button>
            ))}
          </div>
        )}

        {/* Interactive Clip Trimmer & Pro Options */}
        <div
          style={{
            background: 'var(--bg-subtle)',
            border: trimValid ? '1px solid var(--accent)' : '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowAdvanced((v) => !v);
            }}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '11px 14px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Scissors size={14} color="var(--accent)" />
              <span>Trim Clip &amp; Options</span>
              {trimValid && (
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: 'var(--accent-subtle)',
                    color: 'var(--accent)',
                    fontWeight: 700,
                  }}
                >
                  {clipStart || '00:00'} → {clipEnd || 'End'}
                  {trimLengthSec ? ` (${trimLengthSec}s)` : ''}
                </span>
              )}
            </span>
            {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showAdvanced && (
            <div
              style={{
                padding: '12px 14px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                borderTop: '1px solid var(--border-default)',
              }}
            >
              {/* Toggle & Quick Presets */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={trimEnabled}
                    onChange={(e) => setTrimEnabled(e.target.checked)}
                  />
                  <span>Cut specific part only</span>
                </label>
                {metadata.durationFormatted && (
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    Total: {metadata.durationFormatted}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`filter-chip ${!trimEnabled ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '11.5px' }}
                  onClick={() => setTrimEnabled(false)}
                >
                  Full Video
                </button>
                <button
                  type="button"
                  className={`filter-chip ${trimEnabled && clipStart === '00:00' && clipEnd === '00:30' ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '11.5px' }}
                  onClick={() => applyPreset('00:00', '00:30')}
                >
                  First 30s
                </button>
                <button
                  type="button"
                  className={`filter-chip ${trimEnabled && clipStart === '00:00' && clipEnd === '01:00' ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '11.5px' }}
                  onClick={() => applyPreset('00:00', '01:00')}
                >
                  First 1m
                </button>
                <button
                  type="button"
                  className={`filter-chip ${trimEnabled && clipStart === '00:30' && clipEnd === '01:00' ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: '11.5px' }}
                  onClick={() => applyPreset('00:30', '01:00')}
                >
                  00:30–01:00
                </button>
              </div>

              {trimEnabled && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Start (MM:SS or HH:MM:SS)
                    </label>
                    <input
                      type="text"
                      placeholder="00:10"
                      value={clipStart}
                      onChange={(e) => setClipStart(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-default)',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      End (MM:SS or HH:MM:SS)
                    </label>
                    <input
                      type="text"
                      placeholder="00:45"
                      value={clipEnd}
                      onChange={(e) => setClipEnd(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-default)',
                        color: 'var(--text-primary)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                </div>
              )}

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={embedThumbnail}
                  onChange={(e) => setEmbedThumbnail(e.target.checked)}
                />
                <ImageIcon size={14} />
                <span>Embed cover artwork &amp; metadata</span>
              </label>

              {!isElectron && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={saveToLibrary}
                    onChange={(e) => setSaveToLibrary(e.target.checked)}
                  />
                  <HardDrive size={14} />
                  <span>Also save in Offline Library for instant playback</span>
                </label>
              )}

              {formatType === 'video' && metadata.subtitles && metadata.subtitles.length > 0 && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer', flexWrap: 'wrap' }}>
                  <input
                    type="checkbox"
                    checked={embedSubtitles}
                    onChange={(e) => setEmbedSubtitles(e.target.checked)}
                  />
                  <Subtitles size={14} />
                  <span>Embed Subtitles</span>
                  {embedSubtitles && (
                    <select
                      value={subtitleLang}
                      onChange={(e) => setSubtitleLang(e.target.value)}
                      style={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-default)',
                        color: 'var(--text-primary)',
                        padding: '4px 8px',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    >
                      {metadata.subtitles.map((s) => (
                        <option key={s.lang} value={s.lang}>
                          {s.name} ({s.lang})
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              )}

              {isElectron && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                    <Folder size={13} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {downloadFolder}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onChangeFolder}
                    style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Change
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Neat Compact Sponsored Strip */}
        <SponsoredCard variant="compact" onOpenPricing={onOpenPricing} />

        {/* Primary CTA */}
        <button
          type="button"
          className="btn-accent-pill"
          style={{ width: '100%', padding: '14px 20px', fontSize: '15px' }}
          onClick={handleConfirm}
        >
          {trimValid ? <Scissors size={18} /> : <Download size={18} />}
          <span>
            {trimValid
              ? `Download Clip (${clipStart || '00:00'}–${clipEnd || 'End'})`
              : `Download ${formatType === 'video' ? `MP4 (${selectedQuality === 'best' ? 'Best' : selectedQuality})` : selectedAudioFormat.toUpperCase()}`}
          </span>
        </button>
      </div>
    </div>
  );
};
