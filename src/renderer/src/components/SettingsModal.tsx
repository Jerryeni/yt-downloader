import React, { useState } from 'react';
import { AppSettings, BinaryStatus } from '../types';
import {
  X,
  Folder,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Sun,
  Moon,
  Sliders,
  Server,
} from 'lucide-react';
import { triggerHaptic } from '../services/nativeBridge';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (settings: Partial<AppSettings>) => void;
  onChangeFolder: () => void;
  binaryStatus: BinaryStatus | null;
  onUpdateYtDlp: () => Promise<void>;
  isUpdatingBinary: boolean;
  isElectron: boolean;
  onInstallFfmpeg: () => Promise<void>;
  isInstallingFfmpeg: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  onChangeFolder,
  binaryStatus,
  onUpdateYtDlp,
  isUpdatingBinary,
  isElectron,
  onInstallFfmpeg,
  isInstallingFfmpeg,
}) => {
  const [serverDraft, setServerDraft] = useState(settings.serverUrl || '');

  if (!isOpen) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="apple-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sliders size={18} color="var(--accent)" />
            <h3 style={{ fontSize: '18px' }}>Settings</h3>
          </div>
          <button className="circle-icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={16} />
          </button>
        </div>

        {/* Theme Switcher */}
        <div>
          <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '8px' }}>
            Appearance
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSaveSettings({ theme: 'dark' });
              }}
              className={`format-pill-card ${settings.theme === 'dark' ? 'selected' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <Moon size={16} color="var(--accent)" />
              <span style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>Obsidian Dark</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSaveSettings({ theme: 'light' });
              }}
              className={`format-pill-card ${settings.theme === 'light' ? 'selected' : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <Sun size={16} color="#f59e0b" />
              <span style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>Apple Light</span>
            </button>
          </div>
        </div>

        {/* Default Quality & Audio */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
              Default Video Quality
            </label>
            <select
              value={settings.preferredVideoQuality || '1080p'}
              onChange={(e) => onSaveSettings({ preferredVideoQuality: e.target.value })}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              <option value="best">Best (4K / 8K)</option>
              <option value="2160p">4K (2160p)</option>
              <option value="1440p">1440p QHD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="720p">720p HD</option>
              <option value="480p">480p Data Saver</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
              Default Audio Format
            </label>
            <select
              value={settings.preferredAudioFormat || 'mp3'}
              onChange={(e) => onSaveSettings({ preferredAudioFormat: e.target.value })}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              <option value="mp3">MP3 (320kbps)</option>
              <option value="m4a">M4A (Apple AAC)</option>
              <option value="flac">FLAC (Lossless)</option>
              <option value="wav">WAV (Studio)</option>
            </select>
          </div>
        </div>

        {/* Concurrency Slider (Desktop) */}
        {isElectron && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Parallel Downloads</span>
              <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>{settings.maxConcurrentDownloads}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              value={settings.maxConcurrentDownloads || 3}
              onChange={(e) => onSaveSettings({ maxConcurrentDownloads: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>
        )}

        {/* Cloud API Server URL (Mobile / Capacitor) */}
        {!isElectron && (
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <Server size={14} color="var(--accent)" />
              <span>Cloud Engine Server URL (Optional for Mobile App)</span>
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="url"
                placeholder="https://api.yourdomain.com (blank = current host)"
                value={serverDraft}
                onChange={(e) => setServerDraft(e.target.value)}
                style={{
                  flex: 1,
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-default)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                className="btn-accent-pill"
                style={{ padding: '8px 14px', fontSize: '12.5px' }}
                onClick={() => onSaveSettings({ serverUrl: serverDraft.trim() })}
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Download Location (Desktop) */}
        {isElectron && (
          <div>
            <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
              Download Folder
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border-default)' }}>
              <Folder size={15} color="var(--accent)" />
              <span style={{ flex: 1, fontSize: '12.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {settings.downloadFolder}
              </span>
              <button type="button" className="btn-ghost-pill" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={onChangeFolder}>
                Browse
              </button>
            </div>
          </div>
        )}

        {/* Engine Status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Cpu size={14} />
            <span>Media Engine Status</span>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border-default)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                {binaryStatus?.ytdlp?.available ? <CheckCircle2 size={15} color="var(--success)" /> : <AlertTriangle size={15} color="var(--warning)" />}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>yt-dlp</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {binaryStatus?.ytdlp?.version || 'Checking...'}
                  </div>
                </div>
              </div>
              {isElectron && (
                <button type="button" className="circle-icon-btn" style={{ width: '30px', height: '30px' }} onClick={onUpdateYtDlp} disabled={isUpdatingBinary} title="Update yt-dlp">
                  <RefreshCw size={12} className={isUpdatingBinary ? 'spin-animation' : ''} />
                </button>
              )}
            </div>

            <div style={{ padding: '10px 12px', borderRadius: '12px', background: 'var(--bg-subtle)', border: '1px solid var(--border-default)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                {binaryStatus?.ffmpeg?.available ? <CheckCircle2 size={15} color="var(--success)" /> : <AlertTriangle size={15} color="var(--warning)" />}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>FFmpeg</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {binaryStatus?.ffmpeg?.available ? binaryStatus.ffmpeg.version || 'Ready' : isInstallingFfmpeg ? 'Installing...' : 'Missing'}
                  </div>
                </div>
              </div>
              {isElectron && !binaryStatus?.ffmpeg?.available && (
                <button type="button" className="circle-icon-btn" style={{ width: '30px', height: '30px' }} onClick={onInstallFfmpeg} disabled={isInstallingFfmpeg} title="Install FFmpeg">
                  <RefreshCw size={12} className={isInstallingFfmpeg ? 'spin-animation' : ''} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.autoDetectClipboard}
              onChange={(e) => onSaveSettings({ autoDetectClipboard: e.target.checked })}
            />
            <span>Auto-detect video links from clipboard</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.embedThumbnailDefault}
              onChange={(e) => onSaveSettings({ embedThumbnailDefault: e.target.checked })}
            />
            <span>Embed cover art &amp; ID3 metadata by default</span>
          </label>
          {!isElectron && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.saveToOfflineLibraryDefault !== false}
                onChange={(e) => onSaveSettings({ saveToOfflineLibraryDefault: e.target.checked })}
              />
              <span>Auto-save downloads in Offline Vault for instant playback</span>
            </label>
          )}
        </div>

        <button type="button" className="btn-accent-pill" style={{ width: '100%', padding: '12px' }} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
};
