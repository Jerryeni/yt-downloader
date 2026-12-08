import { PlatformId } from './platforms';

export interface VideoFormat {
  formatId: string;
  formatNote?: string;
  resolution?: string;
  ext: string;
  filesize?: number;
  filesizeFormatted?: string;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  isAudioOnly: boolean;
  isVideoOnly: boolean;
  qualityRank: number;
}

export interface VideoMetadata {
  id: string;
  url: string;
  title: string;
  uploader: string;
  uploaderUrl?: string;
  channel?: string;
  duration: number;
  durationFormatted: string;
  viewCount: number;
  uploadDate?: string;
  thumbnail: string;
  description?: string;
  platform?: PlatformId;
  isLive?: boolean;
  directStreamUrl?: string;
  videoFormats: VideoFormat[];
  audioFormats: VideoFormat[];
  subtitles: Array<{ lang: string; name: string }>;
}

export interface SearchResultItem {
  id: string;
  url: string;
  title: string;
  uploader: string;
  durationFormatted: string;
  duration?: number;
  thumbnail: string;
  viewCount?: number;
  isPlaylist?: boolean;
  isLive?: boolean;
  platform?: PlatformId;
  itemCount?: number;
}

/** Autocomplete term returned by the YouTube suggestion endpoint. */
export interface SearchSuggestion {
  term: string;
  /** 'recent' terms come from the user's own saved history, 'youtube' from the remote suggest API. */
  source: 'recent' | 'youtube';
}

export interface SearchFilterOptions {
  query: string;
  filterType?: 'all' | 'video' | 'playlist' | 'live' | 'movie' | 'music';
  duration?: 'any' | 'short' | 'medium' | 'long';
  sortBy?: 'relevance' | 'date' | 'views' | 'longest';
  uploadDate?: 'any' | 'today' | 'week' | 'month';
  page?: number;
  pageSize?: number;
}

export interface SearchResponse {
  results: SearchResultItem[];
  hasMore: boolean;
  page: number;
}

export interface DiscoverSection {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  items: SearchResultItem[];
}

export interface PlaylistItem {
  id: string;
  url: string;
  title: string;
  durationFormatted: string;
  thumbnail: string;
  index: number;
}

export interface PlaylistMetadata {
  id: string;
  title: string;
  uploader: string;
  platform?: PlatformId;
  itemCount: number;
  items: PlaylistItem[];
}

export interface DownloadRequest {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  channel?: string;
  platform?: PlatformId;
  formatType: 'video' | 'audio';
  quality: string; // 'best', '2160p', '1440p', '1080p', '720p', '480p', '360p', 'mp3', 'm4a', 'flac', 'wav'
  formatId?: string;
  audioFormat?: 'mp3' | 'm4a' | 'flac' | 'wav';
  outputPath: string;
  embedSubtitles?: boolean;
  subtitleLang?: string;
  embedThumbnail?: boolean;
  clipStart?: string; // e.g. "00:15"
  clipEnd?: string;   // e.g. "01:30"
  saveToLibrary?: boolean;
  batchId?: string;
  batchTitle?: string;
  itemIndex?: number;
}

export type DownloadStatus = 'queued' | 'downloading' | 'processing' | 'completed' | 'error' | 'cancelled';

export interface DownloadProgress {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  channel?: string;
  platform?: PlatformId;
  formatType?: 'video' | 'audio';
  quality?: string;
  percent: number;
  speed: string;
  eta: string;
  downloadedBytes: string;
  totalBytes: string;
  status: DownloadStatus;
  filePath?: string;
  downloadUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  error?: string;
  startedAt: number;
  completedAt?: number;
  batchId?: string;
  batchTitle?: string;
  itemIndex?: number;
}

export interface DownloadHistoryItem {
  id: string;
  url?: string;
  title: string;
  channel: string;
  thumbnail: string;
  platform?: PlatformId;
  completedAt: number;
  filePath: string;
  fileSize: string;
  fileSizeBytes?: number;
  formatType: 'video' | 'audio';
  quality: string;
  offlineSaved?: boolean;
  mimeType?: string;
  durationFormatted?: string;
}

export interface StreamResolveResult {
  streamUrl: string;
  proxiedUrl: string;
  mimeType: string;
  isHls: boolean;
  isLive: boolean;
  title: string;
  uploader: string;
  thumbnail: string;
  duration: number;
  platform: PlatformId;
  embedUrl?: string;
}

export interface AppSettings {
  downloadFolder: string;
  maxConcurrentDownloads: number;
  theme: 'light' | 'dark';
  autoDetectClipboard: boolean;
  preferredVideoQuality: string;
  preferredAudioFormat: string;
  embedThumbnailDefault: boolean;
  autoCheckBinaryUpdates: boolean;
  serverUrl?: string;
  saveToOfflineLibraryDefault?: boolean;
}

export interface BinaryStatus {
  ytdlp: {
    available: boolean;
    version?: string;
    path?: string;
  };
  ffmpeg: {
    available: boolean;
    version?: string;
    path?: string;
    installing?: boolean;
  };
}

export interface ElectronAPI {
  analyzeUrl: (url: string) => Promise<VideoMetadata>;
  searchYouTube: (options: SearchFilterOptions) => Promise<SearchResponse>;
  searchSuggestions: (query: string) => Promise<string[]>;
  extractPlaylist: (url: string) => Promise<PlaylistMetadata>;
  startDownload: (request: DownloadRequest) => Promise<{ success: boolean; id: string }>;
  cancelDownload: (id: string) => Promise<boolean>;
  retryDownload: (id: string) => Promise<boolean>;
  retryAllFailed: () => Promise<number>;
  selectFolder: () => Promise<string | null>;
  openFolder: (folderPath?: string) => Promise<boolean>;
  openFile: (filePath: string) => Promise<boolean>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  getHistory: () => Promise<DownloadHistoryItem[]>;
  clearHistory: () => Promise<boolean>;
  deleteHistoryItem: (id: string) => Promise<boolean>;
  getBinaryStatus: () => Promise<BinaryStatus>;
  updateYtDlp: () => Promise<{ success: boolean; message: string; version?: string }>;
  installFfmpeg: () => Promise<{ success: boolean; message: string; path?: string }>;
  onDownloadProgress: (callback: (progress: DownloadProgress) => void) => () => void;
  onBinaryStatus: (callback: (status: BinaryStatus) => void) => () => void;
  readClipboard: () => Promise<string>;
  createZip: (request: CreateZipRequest) => Promise<CreateZipResult>;
}

export interface ZipFileItem {
  filePath: string;
  entryName: string;
  jobId?: string;
  url?: string;
  formatType?: 'video' | 'audio';
  quality?: string;
}

export interface CreateZipRequest {
  archiveName: string;
  outputFolder: string;
  files: ZipFileItem[];
  deleteOriginals?: boolean;
}

export interface CreateZipResult {
  success: boolean;
  zipPath: string;
  error?: string;
}
