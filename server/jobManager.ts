import { spawn, exec, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { promisify } from 'util';
import {
  getCommonNetworkArgs,
  getYouTubeArgs,
  isYouTubeBotOrAuthError,
  YtClientProfile,
} from './ytArgs';

const execAsync = promisify(exec);

export type ServerDownloadStatus =
  | 'queued'
  | 'downloading'
  | 'processing'
  | 'completed'
  | 'error'
  | 'cancelled';

export interface ServerJobRequest {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  channel?: string;
  platform?: string;
  formatType: 'video' | 'audio';
  quality: string;
  audioFormat?: 'mp3' | 'm4a' | 'flac' | 'wav';
  embedThumbnail?: boolean;
  embedSubtitles?: boolean;
  subtitleLang?: string;
  clipStart?: string;
  clipEnd?: string;
  batchId?: string;
  batchTitle?: string;
  itemIndex?: number;
}

export interface ServerJobProgress {
  id: string;
  url: string;
  title: string;
  thumbnail: string;
  channel?: string;
  platform?: string;
  formatType: 'video' | 'audio';
  quality: string;
  percent: number;
  speed: string;
  eta: string;
  downloadedBytes: string;
  totalBytes: string;
  status: ServerDownloadStatus;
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

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.zip': 'application/zip',
};

export function sanitizeFilename(raw: string): string {
  return (raw || 'media')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140) || 'media';
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export function parseTimestampToSeconds(ts?: string): number | null {
  if (!ts) return null;
  const cleaned = ts.trim();
  if (!cleaned) return null;
  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    const val = parseFloat(cleaned);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }
  const parts = cleaned.split(':');
  if (parts.length < 2 || parts.length > 3) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (nums.length === 2) return nums[0] * 60 + nums[1];
  return nums[0] * 3600 + nums[1] * 60 + nums[2];
}

export function formatSecondsToHms(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function isValidTimestamp(ts?: string): boolean {
  return parseTimestampToSeconds(ts) !== null;
}

export function detectPlatformId(rawUrl: string): string {
  const lower = (rawUrl || '').toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) return 'instagram';
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com')) return 'facebook';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'twitter';
  if (lower.includes('twitch.tv')) return 'twitch';
  if (lower.includes('soundcloud.com')) return 'soundcloud';
  if (lower.includes('vimeo.com')) return 'vimeo';
  if (lower.includes('reddit.com') || lower.includes('redd.it')) return 'reddit';
  if (lower.includes('pinterest.com') || lower.includes('pin.it')) return 'pinterest';
  if (lower.includes('dailymotion.com') || lower.includes('dai.ly')) return 'dailymotion';
  if (lower.includes('kick.com')) return 'kick';
  return 'other';
}

export function assertSafePublicUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new Error('Please enter a valid video URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS video links are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^\[?(fc|fd|fe80)/i.test(host)
  ) {
    throw new Error('Private or local network URLs are not allowed.');
  }
  return parsed.toString();
}

export class BinaryLocator {
  private ytDlpCache: string | null = null;
  private ffmpegCache: string | null = null;
  private statusCache: {
    expiresAt: number;
    value: {
      ytdlp: { available: boolean; version: string | undefined };
      ffmpeg: { available: boolean; version: string | undefined };
    };
  } | null = null;

  public async getYtDlp(): Promise<string> {
    if (this.ytDlpCache && fs.existsSync(this.ytDlpCache)) return this.ytDlpCache;

    const candidates = [
      process.env.YTDLP_PATH || '',
      path.join(process.env.APPDATA || '', 'nova-downloader/bin/yt-dlp.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs/yt-dlp/yt-dlp.exe'),
      path.join(__dirname, '../../bin/yt-dlp.exe'),
      path.join(__dirname, '../../bin/yt-dlp'),
      path.join(process.env.HOME || '', '.local/bin/yt-dlp'),
      path.join(process.env.HOME || '', 'Library/Application Support/nova-downloader/bin/yt-dlp'),
      '/usr/local/bin/yt-dlp',
      '/opt/homebrew/bin/yt-dlp',
      '/usr/bin/yt-dlp',
    ];

    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        this.ytDlpCache = p;
        return p;
      }
    }

    try {
      const cmd = process.platform === 'win32' ? 'where yt-dlp' : 'which yt-dlp';
      const { stdout } = await execAsync(cmd);
      const found = stdout.trim().split(/\r?\n/)[0]?.trim();
      if (found) {
        this.ytDlpCache = found;
        return found;
      }
    } catch {
      // fallback
    }

    return process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  }

  public async getFfmpeg(): Promise<string | null> {
    if (this.ffmpegCache && fs.existsSync(this.ffmpegCache)) return this.ffmpegCache;

    const candidates = [
      process.env.FFMPEG_PATH || '',
      path.join(process.env.HOME || '', '.local/bin/ffmpeg'),
      path.join(process.env.HOME || '', 'Library/Application Support/nova-downloader/bin/ffmpeg'),
      path.join(process.env.APPDATA || '', 'nova-downloader/bin/ffmpeg.exe'),
      '/opt/homebrew/bin/ffmpeg',
      '/usr/local/bin/ffmpeg',
      '/usr/bin/ffmpeg',
    ];

    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        this.ffmpegCache = p;
        return p;
      }
    }

    try {
      const cmd = process.platform === 'win32' ? 'where ffmpeg' : 'which ffmpeg';
      const { stdout } = await execAsync(cmd);
      const found = stdout.trim().split(/\r?\n/)[0]?.trim();
      if (found) {
        this.ffmpegCache = found;
        return found;
      }
    } catch {
      // not installed
    }

    return null;
  }

  public async getStatus() {
    if (this.statusCache && this.statusCache.expiresAt > Date.now()) {
      return this.statusCache.value;
    }

    const status = {
      ytdlp: { available: false, version: undefined as string | undefined },
      ffmpeg: { available: false, version: undefined as string | undefined },
    };

    try {
      const ytdlp = await this.getYtDlp();
      const { stdout } = await execAsync(`"${ytdlp}" --version`, { timeout: 25000 });
      status.ytdlp = { available: true, version: stdout.trim() };
    } catch {
      status.ytdlp = { available: false, version: undefined };
    }

    try {
      const ffmpeg = await this.getFfmpeg();
      if (ffmpeg) {
        const { stdout } = await execAsync(`"${ffmpeg}" -version`, { timeout: 15000 });
        const match = stdout.split('\n')[0]?.match(/version\s+([^\s]+)/i);
        status.ffmpeg = { available: true, version: match ? match[1] : 'installed' };
      }
    } catch {
      status.ffmpeg = { available: false, version: undefined };
    }

    if (status.ytdlp.available) {
      this.statusCache = { expiresAt: Date.now() + 5 * 60 * 1000, value: status };
    }

    return status;
  }
}

export class ServerJobManager extends EventEmitter {
  private locator: BinaryLocator;
  private workRoot: string;
  private maxConcurrent: number;
  private fileTtlMs: number;

  private jobs: Map<string, ServerJobProgress> = new Map();
  private requests: Map<string, ServerJobRequest> = new Map();
  private queue: ServerJobRequest[] = [];
  private activeProcs: Map<string, ChildProcess> = new Map();
  private cancelledIds: Set<string> = new Set();
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor(locator: BinaryLocator) {
    super();
    this.locator = locator;
    this.maxConcurrent = Math.min(Math.max(Number(process.env.MAX_CONCURRENT_JOBS) || 3, 1), 8);
    this.fileTtlMs = (Number(process.env.JOB_TTL_MINUTES) || 45) * 60 * 1000;
    this.workRoot = path.join(os.tmpdir(), 'savevelt-jobs');
    fs.mkdirSync(this.workRoot, { recursive: true });

    // Periodic temp-file cleanup so server storage never fills up.
    this.cleanupTimer = setInterval(() => this.cleanupExpiredJobs(), 5 * 60 * 1000);
    this.cleanupTimer.unref?.();
  }

  public getJob(id: string): ServerJobProgress | undefined {
    return this.jobs.get(id);
  }

  public listJobs(): ServerJobProgress[] {
    return Array.from(this.jobs.values()).sort((a, b) => b.startedAt - a.startedAt);
  }

  public getActiveCount(): number {
    return this.activeProcs.size;
  }

  public enqueue(req: ServerJobRequest): ServerJobProgress {
    const safeUrl = assertSafePublicUrl(req.url);
    const normalized: ServerJobRequest = {
      ...req,
      url: safeUrl,
      platform: req.platform || detectPlatformId(safeUrl),
      formatType: req.formatType === 'audio' ? 'audio' : 'video',
      quality: req.quality || (req.formatType === 'audio' ? 'mp3' : '1080p'),
    };

    this.requests.set(normalized.id, normalized);
    this.cancelledIds.delete(normalized.id);

    const progress: ServerJobProgress = {
      id: normalized.id,
      url: normalized.url,
      title: normalized.title || 'Preparing download...',
      thumbnail: normalized.thumbnail || '',
      channel: normalized.channel,
      platform: normalized.platform,
      formatType: normalized.formatType,
      quality: normalized.quality,
      percent: 0,
      speed: 'Queued',
      eta: 'Waiting...',
      downloadedBytes: '0 MB',
      totalBytes: 'Pending',
      status: 'queued',
      startedAt: Date.now(),
      batchId: normalized.batchId,
      batchTitle: normalized.batchTitle,
      itemIndex: normalized.itemIndex,
    };

    this.jobs.set(normalized.id, progress);
    this.emitProgress(progress);

    if (this.activeProcs.size < this.maxConcurrent) {
      void this.runJob(normalized);
    } else {
      this.queue.push(normalized);
    }

    return progress;
  }

  public cancel(id: string): boolean {
    this.cancelledIds.add(id);
    const queuedIdx = this.queue.findIndex((q) => q.id === id);
    if (queuedIdx >= 0) {
      this.queue.splice(queuedIdx, 1);
    }

    const proc = this.activeProcs.get(id);
    if (proc) {
      try {
        proc.kill('SIGTERM');
      } catch {
        // ignore
      }
      this.activeProcs.delete(id);
    }

    const job = this.jobs.get(id);
    if (job) {
      job.status = 'cancelled';
      job.speed = 'Cancelled';
      job.eta = '--:--';
      this.emitProgress(job);
      this.removeJobDir(id);
      this.drainQueue();
      return true;
    }
    return false;
  }

  public retry(id: string): boolean {
    const req = this.requests.get(id);
    if (!req) return false;
    this.removeJobDir(id);
    this.enqueue(req);
    return true;
  }

  public retryAllFailed(): number {
    let count = 0;
    for (const [id, job] of this.jobs.entries()) {
      if (job.status === 'error' && this.requests.has(id)) {
        this.retry(id);
        count++;
      }
    }
    return count;
  }

  private emitProgress(progress: ServerJobProgress): void {
    const copy = { ...progress };
    this.jobs.set(copy.id, copy);
    this.emit('progress', copy);
  }

  private drainQueue(): void {
    while (this.activeProcs.size < this.maxConcurrent && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) break;
      if (this.cancelledIds.has(next.id)) continue;
      void this.runJob(next);
    }
  }

  private getJobDir(id: string): string {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.workRoot, safeId);
  }

  private removeJobDir(id: string): void {
    try {
      fs.rmSync(this.getJobDir(id), { recursive: true, force: true });
    } catch {
      // ignore
    }
  }

  private cleanupExpiredJobs(): void {
    const now = Date.now();
    for (const [id, job] of this.jobs.entries()) {
      const doneAt = job.completedAt || job.startedAt;
      if (
        (job.status === 'completed' || job.status === 'error' || job.status === 'cancelled') &&
        now - doneAt > this.fileTtlMs
      ) {
        this.removeJobDir(id);
        this.jobs.delete(id);
        this.requests.delete(id);
      }
    }
  }

  private sanitizeError(raw: string): string {
    if (!raw) return 'Download failed. Please try again.';
    if (/Sign in to confirm|not a bot|cookies/i.test(raw)) {
      return 'Platform requested verification for this link. Try again or use another video.';
    }
    if (/Private video|login required|This video is private/i.test(raw)) {
      return 'This video is private or requires login on the source platform.';
    }
    if (/Video unavailable|not available/i.test(raw)) {
      return 'This video is unavailable or geo-restricted.';
    }
    if (/Unsupported URL/i.test(raw)) {
      return 'Unsupported link. Paste a direct video or playlist URL.';
    }
    if (/timed out|getaddrinfo|nodename/i.test(raw)) {
      return 'Network timeout while fetching stream. Tap Retry.';
    }
    const errLine = raw.split('\n').find((l) => l.trim().startsWith('ERROR:'));
    if (errLine) return errLine.replace(/^ERROR:\s*/i, '').trim().slice(0, 160);
    return raw.replace(/WARNING:.*?\n/g, '').trim().slice(0, 160) || 'Download failed.';
  }

  private async runJob(req: ServerJobRequest, ytProfile: YtClientProfile = 'default'): Promise<void> {
    const job = this.jobs.get(req.id);
    if (!job || this.cancelledIds.has(req.id)) return;

    const jobDir = this.getJobDir(req.id);
    fs.mkdirSync(jobDir, { recursive: true });

    const ytDlp = await this.locator.getYtDlp();
    const ffmpeg = await this.locator.getFfmpeg();

    const outputTemplate = path.join(jobDir, '%(title).120B [%(id)s].%(ext)s');
    const platform = req.platform || detectPlatformId(req.url);

    const startSec = parseTimestampToSeconds(req.clipStart);
    const endSec = parseTimestampToSeconds(req.clipEnd);
    const isTrimmedClip =
      !!ffmpeg &&
      ((startSec !== null && startSec > 0) ||
        (endSec !== null && (startSec === null || endSec > startSec)));

    const args: string[] = [
      '--newline',
      '--no-playlist',
      '--socket-timeout', '25',
      '--retries', '6',
      '--fragment-retries', '6',
      '--buffer-size', '64K',
      '--max-filesize', process.env.MAX_FILESIZE || '1500M',
      '--progress-template',
      'NOVAPROGRESS|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress._total_bytes_estimate_str)s|%(progress._downloaded_bytes_str)s',
      '-o', outputTemplate,
    ];

    // Concurrent fragment flags conflict with --download-sections on YouTube DASH;
    // only enable multi-fragment acceleration on full downloads.
    if (!isTrimmedClip) {
      args.push('--concurrent-fragments', '4', '-N', '4');
    }

    args.push(...getCommonNetworkArgs());

    if (platform === 'youtube') {
      args.push(...getYouTubeArgs(ytProfile));
    } else if (platform === 'tiktok') {
      // Request watermark-free TikTok streams when available.
      args.push('--extractor-args', 'tiktok:api_hostname=api22-normal-c-useast2a.tiktokv.com');
    }

    if (ffmpeg) {
      args.push('--ffmpeg-location', ffmpeg);
    }

    // Reliable clip trimming via yt-dlp --download-sections + exact keyframe cut.
    if (isTrimmedClip) {
      const startStr = formatSecondsToHms(startSec ?? 0);
      const endStr = endSec !== null ? formatSecondsToHms(endSec) : 'inf';
      args.push('--download-sections', `*${startStr}-${endStr}`, '--force-keyframes-at-cuts');
    }

    if (req.formatType === 'audio') {
      if (ffmpeg) {
        const audioFormat = req.audioFormat || (['mp3', 'm4a', 'flac', 'wav'].includes(req.quality) ? req.quality : 'mp3');
        args.push('-x', '--audio-format', audioFormat, '--audio-quality', '0', '--add-metadata');
        if (req.embedThumbnail !== false && audioFormat !== 'wav') {
          args.push('--embed-thumbnail');
        }
      } else {
        args.push('-f', 'bestaudio[ext=m4a]/bestaudio/best');
      }
    } else {
      const parsedHeight = req.quality?.includes('p') ? parseInt(req.quality.replace(/\D/g, ''), 10) : NaN;
      const height = Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : null;

      if (ffmpeg) {
        if (height) {
          args.push(
            '-f',
            `bestvideo[height<=${height}][vcodec^=avc1]+bestaudio[ext=m4a]/bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${height}]+bestaudio/best[height<=${height}]/best`,
            '--merge-output-format',
            'mp4'
          );
        } else {
          args.push(
            '-f',
            'bestvideo[vcodec^=avc1]+bestaudio[ext=m4a]/bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best',
            '--merge-output-format',
            'mp4'
          );
        }
        // Enable fast-start moov atom so mobile iOS/Android video players start immediately.
        args.push('--postprocessor-args', 'Merger+ffmpeg:-movflags +faststart');
        if (req.embedThumbnail) {
          args.push('--embed-thumbnail');
        }
        if (req.embedSubtitles && req.subtitleLang) {
          args.push('--write-sub', '--sub-lang', req.subtitleLang, '--embed-subs');
        }
      } else {
        args.push(
          '-f',
          height
            ? `best[height<=${height}][acodec!=none][vcodec!=none]/best[height<=${height}]/best`
            : 'best[acodec!=none][vcodec!=none]/best'
        );
      }
    }

    // End-of-options marker prevents any URL starting with '-' from being interpreted as a flag.
    args.push('--', req.url);

    job.status = 'downloading';
    job.speed = '0 MB/s';
    job.eta = '--:--';
    job.totalBytes = 'Connecting...';
    this.emitProgress(job);

    const proc = spawn(ytDlp, args);
    this.activeProcs.set(req.id, proc);

    let stderr = '';
    proc.stdout.on('data', (chunk) => {
      const lines = chunk.toString().split(/\r?\n/);
      for (const line of lines) {
        if (line.includes('NOVAPROGRESS|')) {
          const parts = line.split('|');
          if (parts.length >= 6) {
            const pct = parseFloat(parts[1].replace('%', '').trim());
            job.percent = Number.isFinite(pct) ? Math.min(Math.max(pct, 0), 100) : job.percent;
            job.speed = parts[2].trim() || job.speed;
            job.eta = parts[3].trim() || '--:--';
            job.totalBytes = parts[4].trim() || job.totalBytes;
            job.downloadedBytes = parts[5].trim() || job.downloadedBytes;
            job.status = 'downloading';
            this.emitProgress(job);
          }
        } else if (
          line.includes('[Merger]') ||
          line.includes('[ExtractAudio]') ||
          line.includes('[EmbedThumbnail]') ||
          line.includes('[Fixup')
        ) {
          job.status = 'processing';
          job.percent = Math.max(job.percent, 96);
          job.speed = 'Finalizing';
          job.eta = 'Almost done';
          this.emitProgress(job);
        }
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      this.activeProcs.delete(req.id);
      if (!this.cancelledIds.has(req.id)) {
        job.status = 'error';
        job.error = `Engine error: ${err.message}`;
        this.emitProgress(job);
      }
      this.drainQueue();
    });

    proc.on('close', (code) => {
      this.activeProcs.delete(req.id);

      if (this.cancelledIds.has(req.id)) {
        this.cancelledIds.delete(req.id);
        this.removeJobDir(req.id);
        this.drainQueue();
        return;
      }

      if (code === 0) {
        try {
          const files = fs
            .readdirSync(jobDir)
            .filter((f) => !/\.(part|ytdl|temp|webp|jpg|jpeg|png|vtt|srt|json)$/i.test(f))
            .map((name) => {
              const fullPath = path.join(jobDir, name);
              const stat = fs.statSync(fullPath);
              return { name, fullPath, size: stat.size, mtime: stat.mtimeMs };
            })
            .sort((a, b) => b.size - a.size);

          if (files.length === 0 || files[0].size === 0) {
            throw new Error('Output media file was empty or missing.');
          }

          const finalFile = files[0];
          const ext = path.extname(finalFile.name).toLowerCase() || (req.formatType === 'audio' ? '.mp3' : '.mp4');
          const clipSuffix = isTrimmedClip
            ? ` [Clip ${formatSecondsToHms(startSec ?? 0).replace(/:/g, '-')}-${endSec !== null ? formatSecondsToHms(endSec).replace(/:/g, '-') : 'end'}]`
            : '';
          const cleanName = `${sanitizeFilename((req.title || path.basename(finalFile.name, ext)) + clipSuffix)}${ext}`;

          job.status = 'completed';
          job.percent = 100;
          job.speed = 'Ready';
          job.eta = '00:00';
          job.filePath = finalFile.fullPath;
          job.fileName = cleanName;
          job.fileSizeBytes = finalFile.size;
          job.totalBytes = formatBytes(finalFile.size);
          job.downloadedBytes = formatBytes(finalFile.size);
          job.mimeType = MIME_BY_EXT[ext] || (req.formatType === 'audio' ? 'audio/mpeg' : 'video/mp4');
          job.downloadUrl = `/api/jobs/${encodeURIComponent(req.id)}/file`;
          job.completedAt = Date.now();
          this.emitProgress(job);
        } catch (err: any) {
          job.status = 'error';
          job.error = err.message || 'Could not locate downloaded file.';
          this.emitProgress(job);
        }
      } else {
        // Auto-retry YouTube downloads with datacenter-resilient mobile/TV clients before failing!
        if (platform === 'youtube' && isYouTubeBotOrAuthError(stderr)) {
          const nextProfile: YtClientProfile | null =
            ytProfile === 'default' ? 'mobile_vr' : ytProfile === 'mobile_vr' ? 'tv_ios' : null;
          if (nextProfile) {
            job.status = 'downloading';
            job.speed = 'Switching mirror...';
            this.emitProgress(job);
            this.runJob(req, nextProfile);
            return;
          }
        }
        job.status = 'error';
        job.error = this.sanitizeError(stderr);
        this.emitProgress(job);
        this.removeJobDir(req.id);
      }

      this.drainQueue();
    });
  }

  public dispose(): void {
    clearInterval(this.cleanupTimer);
    for (const proc of this.activeProcs.values()) {
      try {
        proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    this.activeProcs.clear();
  }
}
