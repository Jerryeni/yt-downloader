import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  X,
  Play,
  Pause,
  Download,
  Music,
  ExternalLink,
  Loader2,
  PictureInPicture2,
  Radio,
  Gauge,
  AlertCircle,
  WifiOff,
} from 'lucide-react';
import { PlatformId, PLATFORMS, detectPlatform } from '../../../shared/platforms';
import { StreamResolveResult } from '../types';
import { triggerHaptic } from '../services/nativeBridge';

export interface ActivePlayerSession {
  id: string;
  url: string;
  title: string;
  uploader: string;
  thumbnail: string;
  platform: PlatformId;
  isLive?: boolean;
  /** Set when playing a local file from the Offline Vault (IndexedDB Blob URL). */
  offlineBlobUrl?: string;
  offlineMimeType?: string;
  offlineFormatType?: 'video' | 'audio';
}

interface LiveStreamPlayerProps {
  session: ActivePlayerSession;
  minimized: boolean;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
  onResolveStream: (url: string) => Promise<StreamResolveResult>;
  onDownloadVideo: (session: ActivePlayerSession) => void;
  onDownloadAudio: (session: ActivePlayerSession) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const LiveStreamPlayer: React.FC<LiveStreamPlayerProps> = ({
  session,
  minimized,
  onMinimize,
  onExpand,
  onClose,
  onResolveStream,
  onDownloadVideo,
  onDownloadAudio,
}) => {
  const platformInfo = PLATFORMS[session.platform] || detectPlatform(session.url);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [streamData, setStreamData] = useState<StreamResolveResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [useDirectVideo, setUseDirectVideo] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);

  const isOffline = !!session.offlineBlobUrl;
  const isOfflineAudio = isOffline && session.offlineFormatType === 'audio';
  const isYouTube = session.platform === 'youtube';

  const pageHostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isBareIpOrigin = /^\d{1,3}(\.\d{1,3}){3}$/.test(pageHostname);
  const pageOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const hasRealDomainOrigin = /^https?:\/\//.test(pageOrigin) && !isBareIpOrigin;

  // Extract 11-char YouTube video ID if applicable
  const ytMatch = session.url.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|embed|live)\/)([A-Za-z0-9_-]{11})/);
  const ytId = ytMatch ? ytMatch[1] : (isYouTube && session.id.length === 11 ? session.id : null);

  // Privacy-enhanced fallback stream for real HTTPS domains (e.g. savevelt.com)
  // when upstream server IP is temporarily rate-limited on a specific video.
  const ytEmbedUrl =
    ytId && hasRealDomainOrigin
      ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`
      : null;

  // Start in SaveVelt Native Studio Player for clean, ad-free, YouTube-UI-free playback;
  // automatically switches to privacy-enhanced instant stream if upstream challenges server IP.
  useEffect(() => {
    setUseDirectVideo(true);
  }, [session.url]);

  // Resolve direct playable stream for SaveVelt Native Player
  useEffect(() => {
    if (isOffline) {
      setLoading(false);
      setError(null);
      return;
    }

    if (isYouTube && ytEmbedUrl && !useDirectVideo) {
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setStreamData(null);

    onResolveStream(session.url)
      .then((res) => {
        if (cancelled) return;
        const resolvedSrc = res?.proxiedUrl || res?.streamUrl || '';
        if (!resolvedSrc && ytEmbedUrl) {
          // Seamless silent switch to instant privacy-enhanced playback (zero sign-in / zero error!)
          setUseDirectVideo(false);
          setLoading(false);
          return;
        }
        setStreamData(res);
        setLoading(false);
      })
      .catch((err: any) => {
        if (cancelled) return;
        if (ytEmbedUrl) {
          // Never block the user with a server bot-check wall — seamlessly start instant playback!
          setUseDirectVideo(false);
          setLoading(false);
          return;
        }
        setError(err?.message || 'Unable to stream this link directly. You can still save it offline below.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session.url, isOffline, isYouTube, ytEmbedUrl, useDirectVideo, onResolveStream]);

  // Escape minimizes/closes
  useEffect(() => {
    if (minimized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMinimize();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [minimized, onMinimize]);

  const togglePlayPause = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    triggerHaptic('light');
    const el = isOfflineAudio ? audioRef.current : videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const cycleSpeed = () => {
    triggerHaptic('light');
    const nextIdx = (SPEEDS.indexOf(playbackSpeed) + 1) % SPEEDS.length;
    const next = SPEEDS[nextIdx];
    setPlaybackSpeed(next);
    const el = isOfflineAudio ? audioRef.current : videoRef.current;
    if (el) el.playbackRate = next;
  };

  const togglePiP = async () => {
    triggerHaptic('light');
    try {
      if (videoRef.current && 'requestPictureInPicture' in videoRef.current) {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else {
          await videoRef.current.requestPictureInPicture();
        }
      }
    } catch {
      // ignore unsupported PiP
    }
  };

  const handleTimeUpdate = (el: HTMLMediaElement) => {
    if (el.duration && isFinite(el.duration) && el.duration > 0) {
      setProgressPct((el.currentTime / el.duration) * 100);
    }
  };

  const nativeVideoSrc = isOffline
    ? session.offlineBlobUrl
    : streamData?.proxiedUrl || streamData?.streamUrl || '';

  const showNativeVideo = isOffline ? !isOfflineAudio : (!ytEmbedUrl || useDirectVideo);

  return (
    <>
      {/* Hidden audio element when playing Offline Audio so music continues even when minimized! */}
      {isOfflineAudio && session.offlineBlobUrl && (
        <audio
          ref={audioRef}
          src={session.offlineBlobUrl}
          autoPlay
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
        />
      )}

      {/* Fullscreen Apple Music × Spotify Now Playing Sheet (kept mounted while minimized so playback never drops!) */}
      <div
        className="player-sheet-backdrop"
        style={{ display: minimized ? 'none' : 'flex' }}
        role="dialog"
        aria-modal={!minimized}
        aria-hidden={minimized}
        aria-label={session.title}
      >
          {session.thumbnail && (
            <div
              className="player-ambient-artwork"
              style={{ backgroundImage: `url(${session.thumbnail})` }}
            />
          )}

          <div className="player-sheet-inner">
            {/* Top Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <button
                type="button"
                className="circle-icon-btn"
                style={{ background: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.12)', color: '#fff' }}
                onClick={() => {
                  triggerHaptic('light');
                  onMinimize();
                }}
                title="Minimize to Mini-Player"
              >
                <ChevronDown size={20} />
              </button>

              <div style={{ textAlign: 'center', minWidth: 0 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.72)' }}>
                  {isOffline ? (
                    <>
                      <WifiOff size={12} color="#1ed760" />
                      <span>OFFLINE VAULT</span>
                    </>
                  ) : session.isLive || streamData?.isLive ? (
                    <>
                      <span className="live-badge">
                        <span className="live-dot" />
                        LIVE STREAM
                      </span>
                    </>
                  ) : (
                    <>
                      <Radio size={12} color="#1ed760" />
                      <span>SAVEVELT STUDIO</span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="circle-icon-btn"
                style={{ background: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.12)', color: '#fff' }}
                onClick={onClose}
                title="Close Player"
              >
                <X size={18} />
              </button>
            </div>

            {/* Stage: Video / Live Stream / Audio Artwork */}
            {isOfflineAudio ? (
              <div
                style={{
                  width: '100%',
                  maxWidth: '340px',
                  aspectRatio: '1/1',
                  margin: '12px auto',
                  borderRadius: '26px',
                  overflow: 'hidden',
                  boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: '#111',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {session.thumbnail ? (
                  <img src={session.thumbnail} alt={session.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Music size={64} color="#1ed760" />
                )}
              </div>
            ) : (
              <div className="player-video-stage">
                {loading ? (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '12px',
                      color: '#fff',
                      backgroundImage: session.thumbnail ? `url(${session.thumbnail})` : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(5,5,7,0.68)',
                        backdropFilter: 'blur(6px)',
                      }}
                    />
                    <Loader2 size={30} className="spin-animation" color="#1ed760" style={{ position: 'relative', zIndex: 1 }} />
                    <span style={{ position: 'relative', zIndex: 1, fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.88)' }}>
                      Preparing stream...
                    </span>
                  </div>
                ) : error ? (
                  <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '24px', textAlign: 'center' }}>
                    <AlertCircle size={28} color="#fbbf24" />
                    <p style={{ fontSize: '13.5px', color: 'rgba(255,255,255,0.85)', maxWidth: '360px' }}>{error}</p>
                    <button
                      type="button"
                      className="btn-accent-pill"
                      onClick={() => onDownloadVideo(session)}
                    >
                      <Download size={15} />
                      <span>Save to Watch Offline</span>
                    </button>
                  </div>
                ) : showNativeVideo && nativeVideoSrc ? (
                  <video
                    ref={videoRef}
                    src={nativeVideoSrc}
                    poster={session.thumbnail}
                    controls
                    autoPlay
                    playsInline
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget)}
                    onError={() => {
                      if (!isOffline && ytEmbedUrl) {
                        setUseDirectVideo(false);
                      }
                    }}
                  />
                ) : ytEmbedUrl ? (
                  <iframe
                    src={ytEmbedUrl}
                    title={session.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                ) : null}
              </div>
            )}

            {/* Metadata + Playback Tools */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '4px' }}>
              <div>
                <h2 style={{ fontSize: '20px', color: '#fff', lineHeight: 1.28 }}>{session.title}</h2>
                <p style={{ fontSize: '13.5px', color: 'rgba(255,255,255,0.68)', marginTop: '4px' }}>
                  {session.uploader}
                </p>
              </div>

              {/* Offline Audio Custom Scrub Controls */}
              {isOfflineAudio && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="progress-track" style={{ background: 'rgba(255,255,255,0.16)', height: '5px' }}>
                    <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
                    <button
                      type="button"
                      className="btn-ghost-pill"
                      style={{ background: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.14)', color: '#fff' }}
                      onClick={cycleSpeed}
                    >
                      <Gauge size={14} />
                      <span>{playbackSpeed}x</span>
                    </button>
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      style={{
                        width: '62px',
                        height: '62px',
                        borderRadius: '50%',
                        border: 'none',
                        background: '#1ed760',
                        color: '#041209',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 10px 30px rgba(30,215,96,0.35)',
                      }}
                    >
                      {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" style={{ marginLeft: '3px' }} />}
                    </button>
                  </div>
                </div>
              )}

              {/* Utility Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {showNativeVideo && !isOfflineAudio && (
                  <>
                    <button
                      type="button"
                      className="btn-ghost-pill"
                      style={{ background: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.14)', color: '#fff' }}
                      onClick={cycleSpeed}
                    >
                      <Gauge size={13} />
                      <span>Speed {playbackSpeed}x</span>
                    </button>
                    <button
                      type="button"
                      className="btn-ghost-pill"
                      style={{ background: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.14)', color: '#fff' }}
                      onClick={togglePiP}
                    >
                      <PictureInPicture2 size={13} />
                      <span>PiP</span>
                    </button>
                  </>
                )}

                {!isOffline && isYouTube && ytEmbedUrl && (
                  <button
                    type="button"
                    className="btn-ghost-pill"
                    style={{ background: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.14)', color: '#fff' }}
                    onClick={() => setUseDirectVideo((v) => !v)}
                  >
                    <Radio size={13} />
                    <span>{useDirectVideo ? 'Fast Stream' : 'Studio Player'}</span>
                  </button>
                )}

                {!isOffline && (
                  <button
                    type="button"
                    className="btn-ghost-pill"
                    style={{ background: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.14)', color: '#fff' }}
                    onClick={() => window.open(session.url, '_blank', 'noopener,noreferrer')}
                  >
                    <ExternalLink size={13} />
                    <span>Open Source</span>
                  </button>
                )}
              </div>

              {/* 1-Tap Save Actions (for live / online streams) */}
              {!isOffline && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '4px' }}>
                  <button
                    type="button"
                    className="btn-accent-pill"
                    style={{ padding: '13px 16px' }}
                    onClick={() => {
                      triggerHaptic('medium');
                      onDownloadVideo(session);
                    }}
                  >
                    <Download size={16} />
                    <span>Save Video</span>
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-pill"
                    style={{
                      padding: '13px 16px',
                      background: 'rgba(255,255,255,0.12)',
                      borderColor: 'rgba(255,255,255,0.18)',
                      color: '#fff',
                      fontSize: '13.5px',
                    }}
                    onClick={() => {
                      triggerHaptic('medium');
                      onDownloadAudio(session);
                    }}
                  >
                    <Music size={16} />
                    <span>Save MP3</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

      {/* Floating Spotify-Style Mini-Player Bar (rendered inside dock when minimized) */}
      {minimized && (
        <div
          className="mini-player-bar"
          onClick={() => {
            triggerHaptic('light');
            onExpand();
          }}
        >
          <div className="mini-player-thumb-wrap">
            {session.thumbnail ? (
              <img src={session.thumbnail} alt={session.title} className="mini-player-thumb" />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-subtle)' }}>
                <Music size={18} color="var(--accent)" />
              </div>
            )}
          </div>

          <div className="mini-player-info">
            <div className="mini-player-title">{session.title}</div>
            <div className="mini-player-sub">
              {session.isLive ? (
                <span style={{ color: 'var(--live)', fontWeight: 700 }}>● LIVE</span>
              ) : isOffline ? (
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>Offline</span>
              ) : (
                <span>{platformInfo.name}</span>
              )}
              <span>·</span>
              <span>{session.uploader}</span>
            </div>
          </div>

          <div className="mini-player-controls" onClick={(e) => e.stopPropagation()}>
            {isOfflineAudio && (
              <button type="button" className="mini-ctrl-btn primary" onClick={togglePlayPause} aria-label="Play or Pause">
                {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
              </button>
            )}
            {!isOffline && (
              <button
                type="button"
                className="mini-ctrl-btn primary"
                onClick={() => onDownloadVideo(session)}
                title="Download"
              >
                <Download size={15} />
              </button>
            )}
            <button type="button" className="mini-ctrl-btn" onClick={onClose} aria-label="Close player">
              <X size={16} />
            </button>
          </div>

          <div className="mini-progress-line">
            <div className="mini-progress-fill" style={{ width: `${isOfflineAudio ? progressPct : 100}%` }} />
          </div>
        </div>
      )}
    </>
  );
};
