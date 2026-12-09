import React, { useState } from 'react';
import {
  ArrowDownCircle,
  Layers,
  XCircle,
  RotateCw,
  Trash2,
  FolderOpen,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Download,
  Video,
  Music,
} from 'lucide-react';
import { DownloadProgress, DownloadRequest } from '../types';
import { detectPlatform, PLATFORMS } from '../../../shared/platforms';
import { triggerHaptic } from '../services/nativeBridge';

interface DownloadsHubProps {
  downloads: DownloadProgress[];
  initialSubTab?: 'queue' | 'batch';
  downloadFolder: string;
  isElectron: boolean;
  onCancelDownload: (id: string) => void;
  onRetryDownload: (id: string) => void;
  onRetryAllFailed: () => void;
  onClearCompleted: () => void;
  onOpenFile: (filePath: string) => void;
  onOpenFolder: (filePath?: string) => void;
  onChangeFolder: () => void;
  onEnqueueBatch: (requests: DownloadRequest[]) => void;
}

export const DownloadsHub: React.FC<DownloadsHubProps> = ({
  downloads,
  initialSubTab = 'queue',
  downloadFolder,
  isElectron,
  onCancelDownload,
  onRetryDownload,
  onRetryAllFailed,
  onClearCompleted,
  onOpenFile,
  onOpenFolder,
  onChangeFolder,
  onEnqueueBatch,
}) => {
  const [subTab, setSubTab] = useState<'queue' | 'batch'>(initialSubTab);
  const [urlsText, setUrlsText] = useState('');
  const [formatType, setFormatType] = useState<'video' | 'audio'>('video');
  const [quality, setQuality] = useState<'best' | '1080p' | '720p'>('1080p');

  const failedCount = downloads.filter((d) => d.status === 'error').length;
  const doneCount = downloads.filter(
    (d) => d.status === 'completed' || d.status === 'error' || d.status === 'cancelled'
  ).length;

  const parsedUrls = urlsText
    .split('\n')
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));

  const handleStartBatch = () => {
    if (parsedUrls.length === 0) return;
    triggerHaptic('success');
    const batchId = `batch-${Date.now()}`;
    const batchTitle = `SaveVelt Batch ${new Date().toLocaleDateString()}`;

    const requests: DownloadRequest[] = parsedUrls.map((url, idx) => {
      const plat = detectPlatform(url);
      return {
        id: `${batchId}-${idx}`,
        url,
        title: `${plat.name} Video #${idx + 1}`,
        thumbnail: '',
        platform: plat.id,
        formatType,
        quality: formatType === 'audio' ? 'mp3' : quality,
        audioFormat: 'mp3',
        outputPath: downloadFolder,
        embedThumbnail: true,
        batchId,
        batchTitle,
        itemIndex: idx + 1,
      };
    });

    onEnqueueBatch(requests);
    setUrlsText('');
    setSubTab('queue');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Top Apple Segmented Switch */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div className="segmented-nav">
          <button
            type="button"
            className={`segmented-btn ${subTab === 'queue' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setSubTab('queue');
            }}
          >
            <ArrowDownCircle size={14} />
            <span>Queue ({downloads.length})</span>
          </button>
          <button
            type="button"
            className={`segmented-btn ${subTab === 'batch' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setSubTab('batch');
            }}
          >
            <Layers size={14} />
            <span>Multi-Link Batch</span>
          </button>
        </div>

        {subTab === 'queue' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {failedCount > 0 && (
              <button type="button" className="btn-accent-pill" style={{ padding: '7px 13px', fontSize: '12px' }} onClick={onRetryAllFailed}>
                <RotateCw size={13} />
                <span>Retry All ({failedCount})</span>
              </button>
            )}
            {doneCount > 0 && (
              <button type="button" className="btn-ghost-pill" onClick={onClearCompleted}>
                <Trash2 size={13} />
                <span>Clear Done</span>
              </button>
            )}
          </div>
        )}
      </div>

      {subTab === 'batch' ? (
        <div className="solid-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h3 style={{ fontSize: '17px' }}>Multi-Platform Batch Grabber</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
              Paste multiple links (one per line) from YouTube, TikTok, Instagram, Facebook, X, Vimeo, or SoundCloud. Once finished, package everything into a clean ZIP archive!
            </p>
          </div>

          <textarea
            rows={6}
            value={urlsText}
            onChange={(e) => setUrlsText(e.target.value)}
            placeholder={'https://www.youtube.com/watch?v=...\nhttps://www.tiktok.com/@user/video/...\nhttps://www.instagram.com/reel/...'}
            style={{
              width: '100%',
              padding: '13px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '12.5px',
              resize: 'vertical',
              outline: 'none',
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div className="segmented-nav">
                <button
                  type="button"
                  className={`segmented-btn ${formatType === 'video' ? 'active' : ''}`}
                  onClick={() => setFormatType('video')}
                >
                  <Video size={13} />
                  <span>MP4</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${formatType === 'audio' ? 'active' : ''}`}
                  onClick={() => setFormatType('audio')}
                >
                  <Music size={13} />
                  <span>MP3</span>
                </button>
              </div>

              {formatType === 'video' && (
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as any)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '999px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-default)',
                    color: 'var(--text-primary)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                  }}
                >
                  <option value="best">Best (4K/HD)</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="720p">720p HD</option>
                </select>
              )}
            </div>

            {isElectron && (
              <button type="button" className="btn-ghost-pill" onClick={onChangeFolder}>
                <FolderOpen size={13} />
                <span>Folder</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn-accent-pill"
            style={{ width: '100%', padding: '13px 18px' }}
            disabled={parsedUrls.length === 0}
            onClick={handleStartBatch}
          >
            <Download size={16} />
            <span>Start Batch Download ({parsedUrls.length})</span>
          </button>
        </div>
      ) : downloads.length === 0 ? (
        <div className="solid-card" style={{ textAlign: 'center', padding: '44px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <ArrowDownCircle size={32} color="var(--text-muted)" />
          <h3 style={{ fontSize: '17px' }}>Your Download Queue is Empty</h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '340px' }}>
            Paste any link from Home or tap Save on any video in Search. Live speeds, progress, and retries appear right here.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {downloads.map((item) => {
            const plat = item.platform ? PLATFORMS[item.platform] : detectPlatform(item.url);
            const isActive = item.status === 'downloading' || item.status === 'processing';
            const isDone = item.status === 'completed';
            const isErr = item.status === 'error';

            return (
              <div key={item.id} className="media-list-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '72px',
                      height: '44px',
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
                    ) : (
                      <Download size={16} color="var(--text-muted)" />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 6px',
                          borderRadius: '999px',
                          background: plat.bgSubtle,
                          color: plat.color,
                          flexShrink: 0,
                        }}
                      >
                        {plat.shortName}
                      </span>
                      <span
                        style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={item.title}
                      >
                        {item.title}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                      <span className={`pill-status pill-${item.status}`}>{item.status}</span>
                      {item.status === 'queued' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} /> Waiting...
                        </span>
                      )}
                      {item.status === 'downloading' && (
                        <>
                          <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{item.speed}</span>
                          <span>ETA {item.eta}</span>
                          <span>{item.totalBytes}</span>
                        </>
                      )}
                      {item.status === 'processing' && (
                        <span style={{ color: 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Loader2 size={12} className="spin-animation" /> Merging HD...
                        </span>
                      )}
                      {isDone && (
                        <span style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={12} /> {item.totalBytes || 'Saved'}
                        </span>
                      )}
                      {isErr && (
                        <span style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'var(--font-body)' }}>
                          <AlertCircle size={12} /> {item.error || 'Failed'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {isErr && (
                      <button
                        type="button"
                        className="btn-ghost-pill"
                        style={{ padding: '6px 10px' }}
                        onClick={() => onRetryDownload(item.id)}
                      >
                        <RotateCw size={13} />
                        <span>Retry</span>
                      </button>
                    )}

                    {isDone && isElectron && item.filePath && (
                      <>
                        <button type="button" className="circle-icon-btn" onClick={() => onOpenFolder(item.filePath)} title="Show in Folder">
                          <FolderOpen size={15} />
                        </button>
                        <button type="button" className="circle-icon-btn" onClick={() => onOpenFile(item.filePath!)} title="Play File">
                          <ExternalLink size={15} />
                        </button>
                      </>
                    )}

                    {isDone && !isElectron && item.downloadUrl && (
                      <a
                        href={item.downloadUrl}
                        download={item.fileName || item.title}
                        className="btn-accent-pill"
                        style={{ padding: '7px 12px', fontSize: '12px', textDecoration: 'none' }}
                      >
                        <Download size={13} />
                        <span>Save</span>
                      </a>
                    )}

                    {(isActive || item.status === 'queued') && (
                      <button
                        type="button"
                        className="circle-icon-btn"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => onCancelDownload(item.id)}
                        title="Cancel"
                      >
                        <XCircle size={16} />
                      </button>
                    )}
                  </div>
                </div>

                {isActive && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.round(item.percent)}%`,
                          background: item.status === 'processing' ? 'var(--warning)' : 'var(--accent)',
                        }}
                      />
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', fontWeight: 700, minWidth: '36px', textAlign: 'right' }}>
                      {Math.round(item.percent)}%
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
