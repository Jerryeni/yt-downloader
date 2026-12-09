import {
  VideoMetadata,
  PlaylistMetadata,
  DownloadRequest,
  AppSettings,
  DownloadHistoryItem,
  BinaryStatus,
  DownloadProgress,
  SearchFilterOptions,
  SearchResponse,
  CreateZipRequest,
  CreateZipResult,
  DiscoverSection,
  StreamResolveResult,
} from '../types';
import { detectPlatform } from '../../../shared/platforms';
import {
  resolveApiUrl,
  readNativeClipboard,
  saveBlobToDevice,
  getServerBaseUrl,
  setServerBaseUrl,
} from './nativeBridge';
import { offlineLibrary } from './offlineLibrary';

export const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

// Shared SSE connection for web/PWA/Capacitor live download progress
type ProgressListener = (progress: DownloadProgress) => void;
const progressListeners = new Set<ProgressListener>();
let sseSource: EventSource | null = null;
const autoHandledCompletedIds = new Set<string>();
const pendingMetaByJobId = new Map<string, DownloadRequest>();

function ensureWebSse(): void {
  if (isElectron || typeof EventSource === 'undefined') return;
  if (sseSource && sseSource.readyState !== EventSource.CLOSED) return;

  try {
    sseSource = new EventSource(resolveApiUrl('/api/events'));
    sseSource.addEventListener('progress', (event) => {
      try {
        const prog: DownloadProgress = JSON.parse((event as MessageEvent).data);
        if (prog.downloadUrl) {
          prog.downloadUrl = resolveApiUrl(prog.downloadUrl);
        }
        handleWebJobUpdate(prog);
        progressListeners.forEach((cb) => cb(prog));
      } catch {
        // ignore malformed event
      }
    });

    sseSource.addEventListener('snapshot', (event) => {
      try {
        const list: DownloadProgress[] = JSON.parse((event as MessageEvent).data);
        for (const prog of list) {
          if (prog.downloadUrl) prog.downloadUrl = resolveApiUrl(prog.downloadUrl);
          progressListeners.forEach((cb) => cb(prog));
        }
      } catch {
        // ignore
      }
    });

    sseSource.onerror = () => {
      // EventSource auto-reconnects; keep quiet when server is offline.
    };
  } catch {
    // ignore
  }
}

async function handleWebJobUpdate(prog: DownloadProgress): Promise<void> {
  if (prog.status !== 'completed' || !prog.downloadUrl) return;
  if (autoHandledCompletedIds.has(prog.id)) return;
  autoHandledCompletedIds.add(prog.id);

  const req = pendingMetaByJobId.get(prog.id);
  const fileName = prog.fileName || `${prog.title}.${prog.formatType === 'audio' ? 'mp3' : 'mp4'}`;

  // Record in local history immediately
  const historyItem: DownloadHistoryItem = {
    id: prog.id,
    url: prog.url,
    title: prog.title,
    channel: prog.channel || 'Creator',
    thumbnail: prog.thumbnail || '',
    platform: prog.platform || detectPlatform(prog.url).id,
    completedAt: prog.completedAt || Date.now(),
    filePath: prog.downloadUrl,
    fileSize: prog.totalBytes || 'Ready',
    fileSizeBytes: prog.fileSizeBytes,
    formatType: prog.formatType || 'video',
    quality: prog.quality || 'HD',
    offlineSaved: false,
    mimeType: prog.mimeType,
  };

  try {
    // If single download (not part of a batch ZIP) or user wants offline library, fetch blob
    const shouldFetchBlob =
      !prog.batchId &&
      (req?.saveToLibrary !== false) &&
      (!prog.fileSizeBytes || prog.fileSizeBytes <= 250 * 1024 * 1024);

    if (shouldFetchBlob) {
      const res = await fetch(prog.downloadUrl);
      if (res.ok) {
        const blob = await res.blob();
        // Save to Offline Library (IndexedDB) for instant offline playback!
        try {
          await offlineLibrary.saveItem({
            id: prog.id,
            url: prog.url,
            title: prog.title,
            channel: prog.channel || 'Creator',
            thumbnail: prog.thumbnail || '',
            platform: prog.platform || detectPlatform(prog.url).id,
            formatType: prog.formatType || 'video',
            quality: prog.quality || 'HD',
            fileName,
            mimeType: blob.type || prog.mimeType || (prog.formatType === 'audio' ? 'audio/mpeg' : 'video/mp4'),
            fileSizeBytes: blob.size,
            savedAt: Date.now(),
            blob,
          });
          historyItem.offlineSaved = true;
        } catch {
          // Quota exceeded -> still deliver directly to device storage
        }

        // Also trigger save to phone / browser storage
        await saveBlobToDevice(blob, fileName);
      }
    } else if (!prog.batchId) {
      // Very large file (>250MB): stream directly via browser download
      const a = document.createElement('a');
      a.href = prog.downloadUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch {
    // Fallback link download if blob fetch fails
    if (!prog.batchId && prog.downloadUrl) {
      window.open(prog.downloadUrl, '_blank');
    }
  }

  // Persist to web history
  const existing = await clientService.getHistory();
  const next = [historyItem, ...existing.filter((h) => h.id !== historyItem.id)].slice(0, 200);
  try {
    localStorage.setItem('novadl_history', JSON.stringify(next));
  } catch {
    // ignore
  }
}

export const clientService = {
  isElectron,

  reconnectEvents(): void {
    if (sseSource) {
      sseSource.close();
      sseSource = null;
    }
    ensureWebSse();
  },

  async fetchDiscover(category = 'all', genre = 'all', sort = 'popular'): Promise<DiscoverSection[]> {
    if (isElectron) {
      const defs =
        category === 'movies'
          ? [{ id: 'movies', title: 'Featured Full Movies', subtitle: 'Full-length HD cinema', badge: 'MOVIES', query: `${genre === 'all' ? 'latest action' : genre} full movie hd 2026`, filterType: 'movie' as const }]
          : category === 'live'
          ? [{ id: 'live', title: 'Live Streams', subtitle: 'Streaming right now', badge: 'LIVE', query: 'live music news radio', filterType: 'live' as const }]
          : category === 'music'
          ? [{ id: 'music', title: 'Top Music & Mixes', subtitle: 'Official releases in 4K & 320k MP3', badge: 'MUSIC', query: `${genre === 'all' ? 'afrobeats pop' : genre} official music video 2026`, filterType: 'music' as const }]
          : [
              { id: 'trending', title: 'Trending Today', subtitle: 'Most watched right now', badge: 'HOT', query: 'trending music videos 2026', filterType: 'all' as const },
              { id: 'movies', title: 'Featured Full Movies', subtitle: 'Watch or save offline', badge: 'MOVIES', query: 'latest full action movie hd 2026', filterType: 'movie' as const },
              { id: 'live', title: 'Live Streams', subtitle: 'Watch live or capture', badge: 'LIVE', query: 'lofi radio live stream', filterType: 'live' as const },
            ];
      const settled = await Promise.allSettled(
        defs.map(async (d): Promise<DiscoverSection> => {
          const resp = await window.electronAPI.searchYouTube({
            query: d.query,
            filterType: d.filterType,
            sortBy: sort === 'newest' ? 'date' : sort === 'longest' ? 'longest' : 'relevance',
            page: 1,
            pageSize: 8,
          });
          return { id: d.id, title: d.title, subtitle: d.subtitle, badge: d.badge, items: resp.results };
        })
      );
      return settled
        .filter((r): r is PromiseFulfilledResult<DiscoverSection> => r.status === 'fulfilled' && r.value.items.length > 0)
        .map((r) => r.value);
    }

    try {
      const params = new URLSearchParams({ category, genre, sort });
      const res = await fetch(resolveApiUrl(`/api/discover?${params.toString()}`));
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.sections) ? data.sections : [];
    } catch {
      return [];
    }
  },

  async resolveStream(url: string): Promise<StreamResolveResult> {
    const platform = detectPlatform(url);
    if (isElectron) {
      const meta = await window.electronAPI.analyzeUrl(url);
      const embedUrl =
        platform.id === 'youtube' && meta.id
          ? `https://www.youtube-nocookie.com/embed/${meta.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`
          : undefined;
      return {
        streamUrl: meta.directStreamUrl || '',
        proxiedUrl: meta.directStreamUrl || '',
        mimeType: 'video/mp4',
        isHls: false,
        isLive: !!meta.isLive,
        title: meta.title,
        uploader: meta.uploader,
        thumbnail: meta.thumbnail,
        duration: meta.duration,
        platform: platform.id,
        embedUrl,
      };
    }

    const res = await fetch(resolveApiUrl('/api/stream'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Could not open stream' }));
      throw new Error(err.error || 'Could not open stream');
    }
    const data: StreamResolveResult = await res.json();
    if (data.proxiedUrl) {
      data.proxiedUrl = resolveApiUrl(data.proxiedUrl);
    }
    return data;
  },

  async createZip(req: CreateZipRequest): Promise<CreateZipResult> {
    if (isElectron) {
      return await window.electronAPI.createZip(req);
    }

    try {
      const res = await fetch(resolveApiUrl('/api/create-zip'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'ZIP creation failed' }));
        return { success: false, zipPath: '', error: err.error || 'Failed to create ZIP' };
      }

      const blob = await res.blob();
      const fileName = req.archiveName.endsWith('.zip') ? req.archiveName : `${req.archiveName}.zip`;
      await saveBlobToDevice(blob, fileName);
      return { success: true, zipPath: fileName };
    } catch (err: any) {
      return { success: false, zipPath: '', error: err.message || 'Failed to create ZIP' };
    }
  },

  async searchYouTube(options: SearchFilterOptions): Promise<SearchResponse> {
    if (isElectron) {
      return await window.electronAPI.searchYouTube(options);
    }
    const params = new URLSearchParams({
      q: options.query,
      filterType: options.filterType || 'all',
      duration: options.duration || 'any',
      sortBy: options.sortBy || 'relevance',
      uploadDate: options.uploadDate || 'any',
      page: String(options.page || 1),
      pageSize: String(options.pageSize || 16),
    });
    const res = await fetch(resolveApiUrl(`/api/search?${params.toString()}`));
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Search failed' }));
      throw new Error(err.error || 'Failed to search');
    }
    const data = await res.json();
    return {
      results: data.results || [],
      hasMore: !!data.hasMore,
      page: data.page || 1,
    };
  },

  async searchSuggestions(query: string): Promise<string[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    try {
      if (isElectron) {
        return await window.electronAPI.searchSuggestions(trimmed);
      }
      const res = await fetch(resolveApiUrl(`/api/suggest?q=${encodeURIComponent(trimmed)}`));
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.suggestions) ? data.suggestions : [];
    } catch {
      return [];
    }
  },

  async analyzeUrl(url: string): Promise<{ isPlaylist: boolean; metadata?: VideoMetadata; playlist?: PlaylistMetadata }> {
    const platform = detectPlatform(url);
    if (isElectron) {
      const isPlaylist =
        (url.includes('list=') && !url.includes('watch?v=')) ||
        url.includes('/playlist?');
      if (isPlaylist) {
        const playlist = await window.electronAPI.extractPlaylist(url);
        return { isPlaylist: true, playlist: { ...playlist, platform: platform.id } };
      }
      const metadata = await window.electronAPI.analyzeUrl(url);
      return { isPlaylist: false, metadata: { ...metadata, platform: platform.id } };
    }

    const res = await fetch(resolveApiUrl('/api/analyze'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Analysis failed' }));
      throw new Error(err.error || 'Failed to analyze URL');
    }
    return await res.json();
  },

  async startDownload(req: DownloadRequest): Promise<{ success: boolean; id: string }> {
    if (isElectron) {
      return await window.electronAPI.startDownload(req);
    }

    ensureWebSse();
    pendingMetaByJobId.set(req.id, req);

    const res = await fetch(resolveApiUrl('/api/jobs'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to start download' }));
      throw new Error(err.error || 'Failed to start download');
    }
    const data = await res.json();
    return { success: true, id: data.id || req.id };
  },

  async cancelDownload(id: string): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.cancelDownload(id);
    }
    const res = await fetch(resolveApiUrl(`/api/jobs/${encodeURIComponent(id)}/cancel`), {
      method: 'POST',
    });
    return res.ok;
  },

  async retryDownload(id: string): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.retryDownload(id);
    }
    autoHandledCompletedIds.delete(id);
    const res = await fetch(resolveApiUrl(`/api/jobs/${encodeURIComponent(id)}/retry`), {
      method: 'POST',
    });
    return res.ok;
  },

  async retryAllFailed(): Promise<number> {
    if (isElectron) {
      return await window.electronAPI.retryAllFailed();
    }
    const res = await fetch(resolveApiUrl('/api/jobs/retry-all'), { method: 'POST' });
    if (!res.ok) return 0;
    const data = await res.json();
    return data.count || 0;
  },

  async selectFolder(): Promise<string | null> {
    if (isElectron) {
      return await window.electronAPI.selectFolder();
    }
    return null;
  },

  async openFolder(folderPath?: string): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.openFolder(folderPath);
    }
    return false;
  },

  async openFile(filePath: string): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.openFile(filePath);
    }
    window.open(filePath, '_blank');
    return true;
  },

  async getSettings(): Promise<AppSettings> {
    if (isElectron) {
      return await window.electronAPI.getSettings();
    }
    const saved = localStorage.getItem('novadl_settings');
    const defaults: AppSettings = {
      downloadFolder: 'Device Storage & Offline Vault',
      maxConcurrentDownloads: 3,
      theme: 'dark',
      autoDetectClipboard: true,
      preferredVideoQuality: '1080p',
      preferredAudioFormat: 'mp3',
      embedThumbnailDefault: true,
      autoCheckBinaryUpdates: true,
      serverUrl: getServerBaseUrl(),
      saveToOfflineLibraryDefault: true,
    };
    if (saved) {
      try {
        return { ...defaults, ...JSON.parse(saved), serverUrl: getServerBaseUrl() };
      } catch {
        return defaults;
      }
    }
    return defaults;
  },

  async saveSettings(updates: Partial<AppSettings>): Promise<AppSettings> {
    if (typeof updates.serverUrl === 'string') {
      setServerBaseUrl(updates.serverUrl);
      this.reconnectEvents();
    }
    if (isElectron) {
      return await window.electronAPI.saveSettings(updates);
    }
    const current = await this.getSettings();
    const updated = { ...current, ...updates };
    localStorage.setItem('novadl_settings', JSON.stringify(updated));
    return updated;
  },

  async getHistory(): Promise<DownloadHistoryItem[]> {
    if (isElectron) {
      return await window.electronAPI.getHistory();
    }
    const saved = localStorage.getItem('novadl_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  },

  async clearHistory(): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.clearHistory();
    }
    localStorage.removeItem('novadl_history');
    return true;
  },

  async deleteHistoryItem(id: string): Promise<boolean> {
    if (isElectron) {
      return await window.electronAPI.deleteHistoryItem(id);
    }
    const history = await this.getHistory();
    const filtered = history.filter((h) => h.id !== id);
    localStorage.setItem('novadl_history', JSON.stringify(filtered));
    return true;
  },

  async getBinaryStatus(): Promise<BinaryStatus> {
    if (isElectron) {
      return await window.electronAPI.getBinaryStatus();
    }
    try {
      const res = await fetch(resolveApiUrl('/api/health'));
      if (res.ok) {
        const data = await res.json();
        return (
          data.binaries || {
            ytdlp: { available: true, version: 'Cloud Engine' },
            ffmpeg: { available: true, version: 'Cloud Transcoder' },
          }
        );
      }
    } catch {
      // server offline
    }
    return {
      ytdlp: { available: false, version: 'Offline' },
      ffmpeg: { available: false, version: 'Offline' },
    };
  },

  async updateYtDlp(): Promise<{ success: boolean; message: string; version?: string }> {
    if (isElectron) {
      return await window.electronAPI.updateYtDlp();
    }
    return { success: true, message: 'Managed automatically on your SaveVelt server' };
  },

  onBinaryStatus(callback: (status: BinaryStatus) => void): () => void {
    if (isElectron) {
      return window.electronAPI.onBinaryStatus(callback);
    }
    return () => {};
  },

  async installFfmpeg(): Promise<{ success: boolean; message: string; path?: string }> {
    if (isElectron) {
      return await window.electronAPI.installFfmpeg();
    }
    return { success: true, message: 'Managed automatically on your SaveVelt server' };
  },

  async readClipboard(): Promise<string> {
    if (isElectron) {
      return await window.electronAPI.readClipboard();
    }
    return readNativeClipboard();
  },

  onDownloadProgress(callback: (progress: DownloadProgress) => void): () => void {
    if (isElectron) {
      return window.electronAPI.onDownloadProgress(callback);
    }
    ensureWebSse();
    progressListeners.add(callback);
    return () => {
      progressListeners.delete(callback);
    };
  },
};
