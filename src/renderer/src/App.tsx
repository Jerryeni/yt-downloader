import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Home,
  Search,
  ArrowDownCircle,
  Library,
  Settings,
  Sun,
  Moon,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Info,
  Loader2,
  Wifi,
  Crown,
} from 'lucide-react';
import {
  VideoMetadata,
  DownloadProgress,
  DownloadHistoryItem,
  AppSettings,
  BinaryStatus,
  DownloadRequest,
  SearchResultItem,
  PlaylistMetadata,
  ZipFileItem,
} from './types';
import { isSupportedVideoUrl, detectPlatform } from '../../shared/platforms';
import { clientService, isElectron } from './services/api';
import { offlineLibrary, OfflineMediaRecord } from './services/offlineLibrary';
import { saveBlobToDevice, triggerHaptic } from './services/nativeBridge';
import { HomeView } from './components/HomeView';
import { MobileSearchView } from './components/MobileSearchView';
import { DownloadsHub } from './components/DownloadsHub';
import { OfflineLibraryView } from './components/OfflineLibraryView';
import { DownloadSheet } from './components/DownloadSheet';
import { LiveStreamPlayer, ActivePlayerSession } from './components/LiveStreamPlayer';
import { PlaylistView } from './components/PlaylistView';
import { BatchZipModal } from './components/BatchZipModal';
import { SettingsModal } from './components/SettingsModal';
import { LandingPage } from './components/LandingPage';
import { SaveVeltLogo } from './components/SaveVeltLogo';
import { useSearchState } from './hooks/useSearchState';
import { isNativeMobile } from './services/nativeBridge';
import { formatProperFileName } from './utils/sanitize';

type MainTab = 'home' | 'search' | 'downloads' | 'library';

interface Toast {
  id: string;
  message: string;
  type?: 'info' | 'success' | 'error';
}

export const App: React.FC = () => {
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any).standalone === true);

  // Show the high-converting Landing Page on first visit to '/' in a normal browser;
  // Electron Desktop, Capacitor Native Mobile, Installed PWA, and '/app' open straight into the app!
  const [viewMode, setViewMode] = useState<'landing' | 'app'>(() => {
    if (isElectron || isNativeMobile() || isStandalonePwa) return 'app';
    if (typeof window !== 'undefined') {
      const p = window.location.pathname;
      if (p.startsWith('/app') || window.location.search.includes('app=1')) return 'app';
    }
    return 'landing';
  });
  const [landingSection, setLandingSection] = useState<'top' | 'download' | 'pricing'>('top');

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [downloadsInitialSubTab, setDownloadsInitialSubTab] = useState<'queue' | 'batch'>('queue');

  const [url, setUrl] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [sheetMetadata, setSheetMetadata] = useState<VideoMetadata | null>(null);
  const [playlistMetadata, setPlaylistMetadata] = useState<PlaylistMetadata | null>(null);

  const [downloads, setDownloads] = useState<DownloadProgress[]>([]);
  const [history, setHistory] = useState<DownloadHistoryItem[]>([]);
  const [offlineItems, setOfflineItems] = useState<Omit<OfflineMediaRecord, 'blob'>[]>([]);
  const [storageUsedBytes, setStorageUsedBytes] = useState<number>(0);

  const [binaryStatus, setBinaryStatus] = useState<BinaryStatus | null>(null);
  const [clipboardUrl, setClipboardUrl] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isUpdatingBinary, setIsUpdatingBinary] = useState<boolean>(false);
  const [isInstallingFfmpeg, setIsInstallingFfmpeg] = useState<boolean>(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Live Stream / Offline Now Playing Session
  const [playerSession, setPlayerSession] = useState<ActivePlayerSession | null>(null);
  const [playerMinimized, setPlayerMinimized] = useState<boolean>(false);
  const activeBlobUrlRef = useRef<string | null>(null);

  // Batch ZIP prompt
  const [batchZipPrompt, setBatchZipPrompt] = useState<{
    isOpen: boolean;
    batchTitle: string;
    files: ZipFileItem[];
    outputFolder: string;
  } | null>(null);

  const activeBatchesRef = useRef<
    Map<
      string,
      {
        batchId: string;
        batchTitle: string;
        totalCount: number;
        completedFiles: ZipFileItem[];
        processedIds: Set<string>;
      }
    >
  >(new Map());

  const [settings, setSettings] = useState<AppSettings>({
    downloadFolder: isElectron ? '' : 'Device Storage & Offline Vault',
    maxConcurrentDownloads: 3,
    theme: 'dark',
    autoDetectClipboard: true,
    preferredVideoQuality: '1080p',
    preferredAudioFormat: 'mp3',
    embedThumbnailDefault: true,
    autoCheckBinaryUpdates: true,
    saveToOfflineLibraryDefault: true,
  });

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const search = useSearchState(useCallback((opts) => clientService.searchYouTube(opts), []));

  const handleFetchDiscover = useCallback(
    (cat: string, genre = 'all', sort = 'popular') => clientService.fetchDiscover(cat, genre, sort),
    []
  );
  const handleReadClipboard = useCallback(() => clientService.readClipboard(), []);
  const handleFetchSuggestions = useCallback((q: string) => clientService.searchSuggestions(q), []);
  const handleResolveStream = useCallback((u: string) => clientService.resolveStream(u), []);

  const openLanding = useCallback((section: 'top' | 'download' | 'pricing' = 'top') => {
    setLandingSection(section);
    setViewMode('landing');
    try {
      window.history.pushState({}, '', '/');
    } catch {}
  }, []);

  const enterApp = useCallback(() => {
    setViewMode('app');
    try {
      window.history.pushState({}, '', '/app');
    } catch {}
  }, []);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshOfflineLibrary = useCallback(async () => {
    if (isElectron) return;
    const items = await offlineLibrary.listMetadata();
    setOfflineItems(items);
    setStorageUsedBytes(items.reduce((sum, i) => sum + (i.fileSizeBytes || 0), 0));
  }, []);

  const applyTheme = (theme: 'light' | 'dark') => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#050507' : '#f5f5f7');
    }
  };

  // Boot: settings, history, offline library, binary status, live progress
  useEffect(() => {
    clientService.getSettings().then((res) => {
      setSettings(res);
      applyTheme(res.theme || 'dark');
    });
    clientService.getHistory().then(setHistory);
    clientService.getBinaryStatus().then(setBinaryStatus);
    refreshOfflineLibrary();

    const unsubscribe = clientService.onDownloadProgress((prog) => {
      setDownloads((prev) => {
        const idx = prev.findIndex((d) => d.id === prog.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = prog;
          return next;
        }
        return [prog, ...prev];
      });

      if (prog.status === 'completed') {
        triggerHaptic('success');
        showToast(`Saved: ${prog.title}`, 'success');
        setTimeout(() => {
          clientService.getHistory().then(setHistory);
          refreshOfflineLibrary();
        }, 500);
      } else if (prog.status === 'error') {
        triggerHaptic('error');
        showToast(prog.error || 'Download failed', 'error');
      }

      // Batch ZIP tracker (works on BOTH Desktop & Web/Mobile!)
      if (prog.batchId && activeBatchesRef.current.has(prog.batchId)) {
        const batch = activeBatchesRef.current.get(prog.batchId)!;
        if (!batch.processedIds.has(prog.id)) {
          if (prog.status === 'completed') {
            batch.processedIds.add(prog.id);
            const rawExt =
              prog.fileName?.split('.').pop() ||
              prog.filePath?.split('.').pop() ||
              (prog.formatType === 'audio' ? 'mp3' : 'mp4');
            const properName = formatProperFileName(prog.itemIndex, prog.title, rawExt);
            batch.completedFiles.push({
              filePath: prog.filePath || '',
              entryName: properName,
              jobId: prog.id,
              url: prog.url,
              formatType: prog.formatType,
              quality: prog.quality,
            });
          } else if (prog.status === 'error' || prog.status === 'cancelled') {
            batch.processedIds.add(prog.id);
          }

          if (batch.processedIds.size >= batch.totalCount) {
            if (batch.completedFiles.length > 0) {
              setBatchZipPrompt({
                isOpen: true,
                batchTitle: batch.batchTitle,
                files: [...batch.completedFiles],
                outputFolder: settingsRef.current.downloadFolder,
              });
            }
            activeBatchesRef.current.delete(prog.batchId);
          }
        }
      }
    });

    const unsubBinary = clientService.onBinaryStatus(setBinaryStatus);
    return () => {
      unsubscribe();
      unsubBinary();
    };
  }, [refreshOfflineLibrary, showToast]);

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  // Multi-Platform Clipboard Auto-Detect (YouTube, TikTok, IG, FB, X, Twitch, Vimeo, SoundCloud, Reddit)
  useEffect(() => {
    if (!settings.autoDetectClipboard) return;
    let lastChecked = '';

    const checkClipboard = async () => {
      try {
        const text = (await clientService.readClipboard()).trim();
        if (text && text !== lastChecked && text !== url && isSupportedVideoUrl(text)) {
          lastChecked = text;
          setClipboardUrl(text);
        }
      } catch {
        // ignore clipboard denial on mobile web until user taps Paste
      }
    };

    if (isElectron) {
      const timer = setInterval(checkClipboard, 2500);
      return () => clearInterval(timer);
    }

    const onFocus = () => void checkClipboard();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [settings.autoDetectClipboard, url]);

  const closePlayer = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    setPlayerSession(null);
    setPlayerMinimized(false);
  }, []);

  // Analyze ANY platform link -> opens Apple DownloadSheet or PlaylistView
  const handleAnalyze = useCallback(
    async (targetUrl?: string) => {
      const inputUrl = (targetUrl ?? url).trim();
      if (!inputUrl) return;

      setIsAnalyzing(true);
      setClipboardUrl(null);

      try {
        const result = await clientService.analyzeUrl(inputUrl);
        if (result.isPlaylist && result.playlist) {
          setPlaylistMetadata(result.playlist);
          showToast(`Playlist ready: ${result.playlist.title}`, 'info');
        } else if (result.metadata) {
          setSheetMetadata(result.metadata);
          triggerHaptic('light');
        }
      } catch (err: any) {
        triggerHaptic('error');
        showToast(err.message || 'Could not analyze that link', 'error');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [url, showToast]
  );

  // Start Download
  const handleStartDownload = useCallback(
    async (req: DownloadRequest, opts?: { switchToQueue?: boolean; silent?: boolean }) => {
      try {
        await clientService.startDownload(req);
        if (!opts?.silent) {
          showToast(`Downloading: ${req.title}`, 'info');
        }
        if (opts?.switchToQueue) {
          setDownloadsInitialSubTab('queue');
          setActiveTab('downloads');
        }
      } catch (err: any) {
        showToast(err.message || 'Failed to start download', 'error');
      }
    },
    [showToast]
  );

  const handleEnqueueBatch = useCallback(
    (requests: DownloadRequest[]) => {
      if (requests.length === 0) return;
      const first = requests[0];
      if (first.batchId) {
        activeBatchesRef.current.set(first.batchId, {
          batchId: first.batchId,
          batchTitle: first.batchTitle || 'Batch Download',
          totalCount: requests.length,
          completedFiles: [],
          processedIds: new Set(),
        });
      }
      for (const req of requests) {
        handleStartDownload(req, { silent: true });
      }
      showToast(`Queued ${requests.length} downloads`, 'success');
      setDownloadsInitialSubTab('queue');
      setActiveTab('downloads');
    },
    [handleStartDownload, showToast]
  );

  // Open Live Stream / Preview Player for any search/discover item or analyzed video
  const handlePlayItem = useCallback((item: SearchResultItem) => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    const plat = item.platform || detectPlatform(item.url).id;
    setPlayerSession({
      id: item.id,
      url: item.url,
      title: item.title,
      uploader: item.uploader,
      thumbnail: item.thumbnail,
      platform: plat,
      isLive: item.isLive,
    });
    setPlayerMinimized(false);
  }, []);

  const handlePlayFromMetadata = useCallback((meta: VideoMetadata) => {
    setSheetMetadata(null);
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    setPlayerSession({
      id: meta.id,
      url: meta.url,
      title: meta.title,
      uploader: meta.uploader,
      thumbnail: meta.thumbnail,
      platform: meta.platform || detectPlatform(meta.url).id,
      isLive: meta.isLive,
    });
    setPlayerMinimized(false);
  }, []);

  // Play a saved file directly from IndexedDB Offline Vault!
  const handlePlayOfflineItem = useCallback(
    async (id: string) => {
      const record = await offlineLibrary.getItem(id);
      if (!record || !record.blob) {
        showToast('Offline media file not found', 'error');
        return;
      }
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
      const blobUrl = URL.createObjectURL(record.blob);
      activeBlobUrlRef.current = blobUrl;

      setPlayerSession({
        id: record.id,
        url: record.url,
        title: record.title,
        uploader: record.channel,
        thumbnail: record.thumbnail,
        platform: record.platform,
        offlineBlobUrl: blobUrl,
        offlineMimeType: record.mimeType,
        offlineFormatType: record.formatType,
      });
      setPlayerMinimized(false);
    },
    [showToast]
  );

  const handleExportOfflineItem = useCallback(
    async (id: string, share = false) => {
      const record = await offlineLibrary.getItem(id);
      if (!record || !record.blob) {
        showToast('File not found in Offline Vault', 'error');
        return;
      }
      await saveBlobToDevice(record.blob, record.fileName, { share });
      showToast(share ? 'Opened share sheet' : `Saved ${record.fileName}`, 'success');
    },
    [showToast]
  );

  const handleDeleteOfflineItem = useCallback(
    async (id: string) => {
      await offlineLibrary.deleteItem(id);
      await clientService.deleteHistoryItem(id);
      refreshOfflineLibrary();
      clientService.getHistory().then(setHistory);
      showToast('Removed from Offline Vault', 'info');
    },
    [refreshOfflineLibrary, showToast]
  );

  const handleClearOfflineAll = useCallback(async () => {
    await offlineLibrary.clearAll();
    refreshOfflineLibrary();
    showToast('Offline Vault cleared', 'info');
  }, [refreshOfflineLibrary, showToast]);

  const handleQuickAudio = useCallback(
    (item: SearchResultItem) => {
      const audioFormat = (settings.preferredAudioFormat || 'mp3') as 'mp3' | 'm4a' | 'flac' | 'wav';
      handleStartDownload({
        id: `${item.id}-${Date.now()}`,
        url: item.url,
        title: item.title,
        thumbnail: item.thumbnail,
        channel: item.uploader,
        platform: item.platform || detectPlatform(item.url).id,
        formatType: 'audio',
        quality: audioFormat,
        audioFormat,
        outputPath: settings.downloadFolder,
        embedThumbnail: settings.embedThumbnailDefault,
        saveToLibrary: settings.saveToOfflineLibraryDefault !== false,
      });
    },
    [settings, handleStartDownload]
  );

  const handleSaveSettings = async (updates: Partial<AppSettings>) => {
    const updated = await clientService.saveSettings(updates);
    setSettings(updated);
    showToast('Settings updated', 'info');
  };

  const handleChangeFolder = async () => {
    const folder = await clientService.selectFolder();
    if (folder) {
      await handleSaveSettings({ downloadFolder: folder });
    }
  };

  const handleUpdateYtDlp = async () => {
    setIsUpdatingBinary(true);
    try {
      const res = await clientService.updateYtDlp();
      showToast(res.message, res.success ? 'success' : 'error');
      clientService.getBinaryStatus().then(setBinaryStatus);
    } finally {
      setIsUpdatingBinary(false);
    }
  };

  const handleInstallFfmpeg = async () => {
    setIsInstallingFfmpeg(true);
    try {
      const res = await clientService.installFfmpeg();
      showToast(res.message, res.success ? 'success' : 'error');
      clientService.getBinaryStatus().then(setBinaryStatus);
    } finally {
      setIsInstallingFfmpeg(false);
    }
  };

  const activeDownloadsCount = downloads.filter(
    (d) => d.status === 'downloading' || d.status === 'processing' || d.status === 'queued'
  ).length;

  const isMacElectron = isElectron && navigator.userAgent.includes('Mac');
  const engineOnline = binaryStatus?.ytdlp?.available;

  const pageTitles: Record<MainTab, string> = {
    home: 'Discover',
    search: 'Search',
    downloads: 'Downloads',
    library: 'Library',
  };

  const navItems: Array<{ id: MainTab; label: string; icon: React.ComponentType<any>; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'downloads', label: 'Downloads', icon: ArrowDownCircle, badge: activeDownloadsCount },
    { id: 'library', label: 'Library', icon: Library },
  ];

  if (viewMode === 'landing') {
    return (
      <LandingPage
        theme={settings.theme}
        onToggleTheme={() =>
          handleSaveSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onLaunchApp={enterApp}
        initialSection={landingSection}
      />
    );
  }

  return (
    <div className="nova-shell">
      <div className="nova-ambient-bg" />

      {/* Desktop Spotify × Apple Music Sidebar */}
      <aside className={`desktop-sidebar ${isMacElectron ? 'mac-electron' : ''}`}>
        <div className="sidebar-brand">
          <SaveVeltLogo size={36} />
          <div>
            <div className="brand-title">SaveVelt</div>
            <div className="brand-sub">Media Studio &amp; Vault</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${active ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(item.id);
                }}
              >
                <span className="sidebar-item-left">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="sidebar-badge">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn-accent-pill"
            style={{ width: '100%', padding: '10px 14px', fontSize: '12.5px' }}
            onClick={() => openLanding('download')}
          >
            <Crown size={14} />
            <span>Apps &amp; Pro Pass</span>
          </button>

          <div className="sidebar-status-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Wifi size={13} color={engineOnline ? 'var(--accent)' : 'var(--warning)'} />
                <span>{engineOnline ? 'Engine Online' : 'Connecting...'}</span>
              </span>
              <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                1,000+ sites
              </span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              YouTube · TikTok · IG · FB · X · Twitch
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn-ghost-pill"
              style={{ flex: 1 }}
              onClick={() => handleSaveSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
            >
              {settings.theme === 'dark' ? <Sun size={14} color="#fbbf24" /> : <Moon size={14} />}
              <span>{settings.theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              className="btn-ghost-pill"
              style={{ flex: 1 }}
              onClick={() => setIsSettingsOpen(true)}
            >
              <Settings size={14} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Stage */}
      <div className="nova-stage">
        {/* Translucent Apple Top Bar */}
        <header className="mobile-topbar">
          <div className="topbar-title-group">
            <span className="mobile-only-brand">
              <SaveVeltLogo size={32} />
            </span>
            <h1 className="topbar-page-title">{pageTitles[activeTab]}</h1>
          </div>

          <div className="topbar-actions">
            {!isElectron && (
              <button
                type="button"
                className="btn-ghost-pill"
                style={{ padding: '7px 11px', fontSize: '12px', borderColor: 'var(--accent)', color: 'var(--accent)' }}
                onClick={() => {
                  triggerHaptic('light');
                  openLanding('pricing');
                }}
              >
                <Crown size={13} />
                <span>Pro</span>
              </button>
            )}
            {isElectron && (
              <button
                type="button"
                className="circle-icon-btn"
                onClick={() => clientService.openFolder(settings.downloadFolder)}
                title="Open Downloads Folder"
              >
                <FolderOpen size={17} />
              </button>
            )}
            <button
              type="button"
              className="circle-icon-btn"
              onClick={() => {
                triggerHaptic('light');
                handleSaveSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
              }}
              title="Toggle Theme"
            >
              {settings.theme === 'dark' ? <Sun size={17} color="#fbbf24" /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="circle-icon-btn"
              onClick={() => {
                triggerHaptic('light');
                setIsSettingsOpen(true);
              }}
              title="Settings"
            >
              <Settings size={17} />
            </button>
          </div>
        </header>

        {/* Scrollable Screen Body */}
        <main className="main-view">
          {activeTab === 'home' && (
            <HomeView
              url={url}
              setUrl={setUrl}
              isAnalyzing={isAnalyzing}
              clipboardUrl={clipboardUrl}
              onAnalyze={handleAnalyze}
              onUseClipboardUrl={(u) => {
                setUrl(u);
                handleAnalyze(u);
              }}
              onDismissClipboard={() => setClipboardUrl(null)}
              onPlayItem={handlePlayItem}
              onOpenDownloadForItem={(item) => handleAnalyze(item.url)}
              onQuickAudio={handleQuickAudio}
              onOpenBatchTab={() => {
                setDownloadsInitialSubTab('batch');
                setActiveTab('downloads');
              }}
              onOpenPricing={() => openLanding('pricing')}
              onFetchDiscover={handleFetchDiscover}
              onReadClipboard={handleReadClipboard}
            />
          )}

          {activeTab === 'search' && (
            <MobileSearchView
              search={search}
              onFetchSuggestions={handleFetchSuggestions}
              onAnalyzeDirectUrl={(directUrl) => {
                setUrl(directUrl);
                handleAnalyze(directUrl);
              }}
              onPlayItem={handlePlayItem}
              onOpenDownloadForItem={(item) => handleAnalyze(item.url)}
              onQuickAudio={handleQuickAudio}
              onOpenPricing={() => openLanding('pricing')}
            />
          )}

          {activeTab === 'downloads' && (
            <DownloadsHub
              key={downloadsInitialSubTab}
              downloads={downloads}
              initialSubTab={downloadsInitialSubTab}
              downloadFolder={settings.downloadFolder}
              isElectron={isElectron}
              onCancelDownload={(id) => clientService.cancelDownload(id)}
              onRetryDownload={(id) => clientService.retryDownload(id)}
              onRetryAllFailed={() => clientService.retryAllFailed()}
              onClearCompleted={() =>
                setDownloads((prev) =>
                  prev.filter((d) => d.status === 'downloading' || d.status === 'processing' || d.status === 'queued')
                )
              }
              onOpenFile={(p) => clientService.openFile(p)}
              onOpenFolder={(p) => clientService.openFolder(p || settings.downloadFolder)}
              onChangeFolder={handleChangeFolder}
              onEnqueueBatch={handleEnqueueBatch}
            />
          )}

          {activeTab === 'library' && (
            <OfflineLibraryView
              offlineItems={offlineItems}
              history={history}
              storageUsedBytes={storageUsedBytes}
              isElectron={isElectron}
              onPlayOfflineItem={handlePlayOfflineItem}
              onExportOfflineItem={handleExportOfflineItem}
              onDeleteOfflineItem={handleDeleteOfflineItem}
              onClearOfflineAll={handleClearOfflineAll}
              onOpenFile={(p) => clientService.openFile(p)}
              onOpenFolder={(p) => clientService.openFolder(p || settings.downloadFolder)}
              onDeleteHistoryItem={async (id) => {
                await clientService.deleteHistoryItem(id);
                setHistory((prev) => prev.filter((h) => h.id !== id));
              }}
              onClearHistory={async () => {
                await clientService.clearHistory();
                setHistory([]);
              }}
            />
          )}
        </main>
      </div>

      {/* Floating Bottom Dock: Apple Frosted Mobile Tab Bar */}
      <div className="mobile-dock-wrap">
        <nav className="mobile-tab-bar" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobile-tab-btn ${active ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setActiveTab(item.id);
                }}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="tab-dot-badge">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Single Persistent Live Stream / Offline Player (never unmounts on minimize/expand!) */}
      {playerSession && (
        <LiveStreamPlayer
          session={playerSession}
          minimized={playerMinimized}
          onMinimize={() => setPlayerMinimized(true)}
          onExpand={() => setPlayerMinimized(false)}
          onClose={closePlayer}
          onResolveStream={handleResolveStream}
          onDownloadVideo={(sess) => {
            setPlayerMinimized(true);
            handleAnalyze(sess.url);
          }}
          onDownloadAudio={(sess) => {
            handleStartDownload({
              id: `${sess.id}-${Date.now()}`,
              url: sess.url,
              title: sess.title,
              thumbnail: sess.thumbnail,
              channel: sess.uploader,
              platform: sess.platform,
              formatType: 'audio',
              quality: settings.preferredAudioFormat || 'mp3',
              audioFormat: (settings.preferredAudioFormat || 'mp3') as any,
              outputPath: settings.downloadFolder,
              embedThumbnail: settings.embedThumbnailDefault,
              saveToLibrary: settings.saveToOfflineLibraryDefault !== false,
            });
          }}
        />
      )}

      {/* Analyzing Loader Overlay */}
      {isAnalyzing && (
        <div className="sheet-backdrop">
          <div className="apple-sheet" style={{ maxWidth: '380px', alignItems: 'center', textAlign: 'center', padding: '28px 24px' }}>
            <Loader2 size={32} className="spin-animation" color="var(--accent)" />
            <h3 style={{ fontSize: '17px' }}>Fetching Formats &amp; Streams...</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Extracting HD video, audio, and watermark-free sources.
            </p>
          </div>
        </div>
      )}

      {/* Apple Bottom Sheet Format Picker */}
      {sheetMetadata && (
        <DownloadSheet
          metadata={sheetMetadata}
          downloadFolder={settings.downloadFolder}
          defaultVideoQuality={settings.preferredVideoQuality || '1080p'}
          defaultAudioFormat={settings.preferredAudioFormat || 'mp3'}
          embedThumbnailDefault={settings.embedThumbnailDefault}
          saveToOfflineLibraryDefault={settings.saveToOfflineLibraryDefault !== false}
          isElectron={isElectron}
          onChangeFolder={handleChangeFolder}
          onStartDownload={(req) => handleStartDownload(req, { switchToQueue: true })}
          onPlayNow={handlePlayFromMetadata}
          onOpenPricing={() => {
            setSheetMetadata(null);
            openLanding('pricing');
          }}
          onClose={() => setSheetMetadata(null)}
        />
      )}

      {/* Playlist Sheet */}
      {playlistMetadata && (
        <div className="sheet-backdrop" onClick={() => setPlaylistMetadata(null)}>
          <div className="apple-sheet" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <PlaylistView
              playlist={playlistMetadata}
              downloadFolder={settings.downloadFolder}
              onEnqueueBatch={handleEnqueueBatch}
              onClose={() => setPlaylistMetadata(null)}
            />
          </div>
        </div>
      )}

      {/* Batch ZIP Modal */}
      {batchZipPrompt && (
        <BatchZipModal
          isOpen={batchZipPrompt.isOpen}
          batchTitle={batchZipPrompt.batchTitle}
          files={batchZipPrompt.files}
          outputFolder={batchZipPrompt.outputFolder}
          onClose={() => setBatchZipPrompt(null)}
          onCreateZip={(req) => clientService.createZip(req)}
          onOpenFolder={() => clientService.openFolder(settings.downloadFolder)}
          isElectron={isElectron}
        />
      )}

      {/* Settings Sheet */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        onChangeFolder={handleChangeFolder}
        binaryStatus={binaryStatus}
        onUpdateYtDlp={handleUpdateYtDlp}
        isUpdatingBinary={isUpdatingBinary}
        isElectron={isElectron}
        onInstallFfmpeg={handleInstallFfmpeg}
        isInstallingFfmpeg={isInstallingFfmpeg}
      />

      {/* Dynamic-Island Style Floating Toasts */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast-msg">
            {t.type === 'success' && <CheckCircle2 size={16} color="var(--success)" />}
            {t.type === 'error' && <AlertCircle size={16} color="var(--danger)" />}
            {t.type === 'info' && <Info size={16} color="var(--accent)" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
