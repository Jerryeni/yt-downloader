import React, { useState } from 'react';
import {
  Play,
  Share2,
  Trash2,
  Search,
  Video,
  Music,
  HardDrive,
  FolderOpen,
  WifiOff,
  Clock,
  Download,
} from 'lucide-react';
import { DownloadHistoryItem } from '../types';
import { OfflineMediaRecord } from '../services/offlineLibrary';
import { PLATFORMS } from '../../../shared/platforms';
import { triggerHaptic } from '../services/nativeBridge';

interface OfflineLibraryViewProps {
  offlineItems: Omit<OfflineMediaRecord, 'blob'>[];
  history: DownloadHistoryItem[];
  storageUsedBytes: number;
  isElectron: boolean;
  onPlayOfflineItem: (id: string) => void;
  onExportOfflineItem: (id: string, share?: boolean) => void;
  onDeleteOfflineItem: (id: string) => void;
  onClearOfflineAll: () => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath?: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const OfflineLibraryView: React.FC<OfflineLibraryViewProps> = ({
  offlineItems,
  history,
  storageUsedBytes,
  isElectron,
  onPlayOfflineItem,
  onExportOfflineItem,
  onDeleteOfflineItem,
  onClearOfflineAll,
  onOpenFile,
  onOpenFolder,
  onDeleteHistoryItem,
  onClearHistory,
}) => {
  const [filter, setFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [query, setQuery] = useState('');

  const offlineIds = new Set(offlineItems.map((i) => i.id));
  const filteredOffline = offlineItems.filter((item) => {
    if (filter !== 'all' && item.formatType !== filter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return item.title.toLowerCase().includes(q) || item.channel.toLowerCase().includes(q);
  });

  const filteredHistory = history.filter((item) => {
    if (!isElectron && offlineIds.has(item.id)) return false;
    if (filter !== 'all' && item.formatType !== filter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return item.title.toLowerCase().includes(q) || item.channel.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Storage Vault Summary Card */}
      <div
        className="solid-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'var(--accent-subtle)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <HardDrive size={22} />
          </div>
          <div>
            <h3 style={{ fontSize: '16px' }}>
              {isElectron ? 'Downloaded Library' : 'Offline Media Vault'}
            </h3>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {isElectron
                ? `${history.length} saved files ready on your computer`
                : `${offlineItems.length} playable offline · ${formatSize(storageUsedBytes)} cached on device`}
            </p>
          </div>
        </div>

        {(offlineItems.length > 0 || history.length > 0) && (
          <button
            type="button"
            className="btn-ghost-pill"
            style={{ color: 'var(--danger)' }}
            onClick={() => {
              triggerHaptic('medium');
              if (isElectron) onClearHistory();
              else {
                onClearOfflineAll();
                onClearHistory();
              }
            }}
          >
            <Trash2 size={13} />
            <span>Clear All</span>
          </button>
        )}
      </div>

      {/* Search + Type Filter */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <div className="pill-input-bar" style={{ flex: '1 1 220px', padding: '4px 12px' }}>
          <Search size={15} color="var(--text-muted)" />
          <input
            type="text"
            className="pill-input"
            style={{ fontSize: '13.5px', padding: '6px 0' }}
            placeholder="Filter your library..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="segmented-nav">
          {(['all', 'video', 'audio'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`segmented-btn ${filter === f ? 'active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setFilter(f);
              }}
            >
              {f === 'video' && <Video size={13} />}
              {f === 'audio' && <Music size={13} />}
              <span style={{ textTransform: 'capitalize' }}>{f}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Playable Offline Items (Web/PWA/Capacitor) */}
      {!isElectron && filteredOffline.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            <WifiOff size={13} />
            <span>Available Offline ({filteredOffline.length})</span>
          </div>

          {filteredOffline.map((item) => {
            const plat = PLATFORMS[item.platform] || PLATFORMS.other;
            return (
              <div
                key={item.id}
                className="media-list-card"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  triggerHaptic('light');
                  onPlayOfflineItem(item.id);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '44px',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      background: 'var(--bg-subtle)',
                      position: 'relative',
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {item.thumbnail ? (
                      <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : item.formatType === 'audio' ? (
                      <Music size={18} color="var(--accent)" />
                    ) : (
                      <Video size={18} color="var(--accent)" />
                    )}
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
                      <Play size={16} color="#fff" fill="#fff" />
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '3px', flexWrap: 'wrap' }}>
                      <span style={{ color: plat.color, fontWeight: 700 }}>{plat.name}</span>
                      <span>·</span>
                      <span style={{ textTransform: 'uppercase', fontWeight: 700, color: 'var(--accent)' }}>{item.quality}</span>
                      <span>·</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{formatSize(item.fileSizeBytes)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      onClick={() => onExportOfflineItem(item.id, false)}
                      title="Save to Device Storage"
                    >
                      <Download size={15} />
                    </button>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      onClick={() => onExportOfflineItem(item.id, true)}
                      title="Share Media"
                    >
                      <Share2 size={15} />
                    </button>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => onDeleteOfflineItem(item.id)}
                      title="Remove from Vault"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Download History / Desktop Files */}
      {filteredHistory.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {!isElectron && filteredOffline.length > 0 && (
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Recent Download History
            </div>
          )}

          {filteredHistory.map((item) => (
            <div key={item.id} className="media-list-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '64px',
                    height: '42px',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    background: 'var(--bg-subtle)',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {item.thumbnail ? (
                    <img src={item.thumbnail} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : item.formatType === 'audio' ? (
                    <Music size={16} color="var(--text-muted)" />
                  ) : (
                    <Video size={16} color="var(--text-muted)" />
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '3px', flexWrap: 'wrap' }}>
                    <span>{item.channel}</span>
                    <span>·</span>
                    <span style={{ color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase' }}>{item.quality}</span>
                    <span>·</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Clock size={11} />
                      {formatDate(item.completedAt)}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {isElectron && (
                    <>
                      <button type="button" className="circle-icon-btn" onClick={() => onOpenFolder(item.filePath)} title="Reveal in Finder / Explorer">
                        <FolderOpen size={15} />
                      </button>
                      <button type="button" className="circle-icon-btn" onClick={() => onOpenFile(item.filePath)} title="Play">
                        <Play size={15} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="circle-icon-btn"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => onDeleteHistoryItem(item.id)}
                    title="Remove"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {filteredOffline.length === 0 && filteredHistory.length === 0 && (
        <div className="solid-card" style={{ textAlign: 'center', padding: '44px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <HardDrive size={32} color="var(--text-muted)" />
          <h3 style={{ fontSize: '17px' }}>Your Library is Empty</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '340px' }}>
            Downloaded videos and Hi-Fi MP3s appear here automatically for offline playback and quick sharing to your phone storage.
          </p>
        </div>
      )}
    </div>
  );
};
