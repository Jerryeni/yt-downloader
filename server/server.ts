import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import os from 'os';
import archiver from 'archiver';
import { spawn } from 'child_process';
import {
  BinaryLocator,
  ServerJobManager,
  ServerJobRequest,
  assertSafePublicUrl,
  detectPlatformId,
  formatBytes,
  sanitizeFilename,
} from './jobManager';
import { buildAdsTxt, buildRobotsTxt, buildSitemapXml, renderSeoHtml } from './seoRenderer';
import {
  getCommonNetworkArgs,
  getYouTubeArgs,
  isYouTubeBotOrAuthError,
  YtClientProfile,
} from './ytArgs';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// CORS configured so web, PWA, and Capacitor iOS/Android origins work cleanly.
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.length === 0) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.startsWith('capacitor://') ||
        origin.startsWith('ionic://') ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('https://localhost')
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    exposedHeaders: ['Content-Disposition', 'Content-Length', 'Content-Range'],
  })
);

app.use(express.json({ limit: '2mb' }));

// Simple sliding-window rate limiter to protect public deployments.
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';
    const now = Date.now();
    const cutoff = now - 60_000;
    const timestamps = (rateBuckets.get(ip) || []).filter((t) => t > cutoff);
    if (timestamps.length >= maxPerMinute) {
      return res.status(429).json({ error: 'Too many requests. Please slow down for a moment.' });
    }
    timestamps.push(now);
    rateBuckets.set(ip, timestamps);
    next();
  };
}

const locator = new BinaryLocator();
const jobManager = new ServerJobManager(locator);

// Technical SEO endpoints (robots.txt, dynamic sitemap.xml, ads.txt)
app.get('/robots.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildRobotsTxt());
});

app.get('/sitemap.xml', (_req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildSitemapXml());
});

app.get('/ads.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildAdsTxt());
});

// Serve built web/PWA static assets with strong cache headers; HTML routes use dynamic SEO injection below.
const clientDist = path.join(__dirname, '../renderer');
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      index: false,
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
      },
    })
  );
}

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

function isChannelEntry(e: any): boolean {
  if (!e) return true;
  if (e._type === 'channel') return true;
  if (typeof e.url === 'string' && (e.url.includes('/channel/') || e.url.includes('/@'))) return true;
  if (typeof e.id === 'string' && /^UC[\w-]{22}$/.test(e.id)) return true;
  return false;
}

function parseSuggestPayload(text: string): string[] {
  const start = text.indexOf('(');
  const end = text.lastIndexOf(')');
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const payload = JSON.parse(text.slice(start + 1, end));
    const entries = Array.isArray(payload?.[1]) ? payload[1] : [];
    return entries
      .map((entry: any) => (Array.isArray(entry) ? entry[0] : entry))
      .filter((term: any): term is string => typeof term === 'string' && term.length > 0)
      .slice(0, 10);
  } catch {
    return [];
  }
}

async function runYtDlpJson(args: string[], timeoutMs = 45_000): Promise<any> {
  const ytDlp = await locator.getYtDlp();
  const finalArgs = [...getCommonNetworkArgs(), ...args];

  return new Promise((resolve, reject) => {
    const proc = spawn(ytDlp, finalArgs);
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        proc.kill('SIGTERM');
      } catch {}
      reject(new Error('Request timed out while contacting platform.'));
    }, timeoutMs);

    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        const line = stderr.split('\n').find((l) => l.trim().startsWith('ERROR:'));
        return reject(new Error(line ? line.replace(/^ERROR:\s*/i, '').trim() : stderr || 'Extraction failed'));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error('Failed to parse media metadata from platform.'));
      }
    });
  });
}

/**
 * Resilient multi-client yt-dlp JSON runner.
 * On YouTube, automatically retries with datacenter-resilient mobile/TV clients
 * (android_vr, tv, ios) if the default client hits a server IP challenge.
 */
async function runYtDlpJsonResilient(
  baseArgs: string[],
  safeUrl: string,
  platform: string,
  timeoutMs = 40_000
): Promise<any> {
  if (platform !== 'youtube') {
    return runYtDlpJson([...baseArgs, '--', safeUrl], timeoutMs);
  }

  const profiles: YtClientProfile[] = ['default', 'mobile_vr', 'tv_ios'];
  let lastError: any = null;

  for (const profile of profiles) {
    try {
      return await runYtDlpJson([...baseArgs, ...getYouTubeArgs(profile), '--', safeUrl], timeoutMs);
    } catch (err: any) {
      lastError = err;
      if (!isYouTubeBotOrAuthError(err?.message || '')) {
        throw err;
      }
    }
  }

  throw new Error(
    isYouTubeBotOrAuthError(lastError?.message || '')
      ? 'Stream server is temporarily rate-limited on this video. Switching to instant playback.'
      : lastError?.message || 'Unable to load media metadata right now.'
  );
}

// Health & Engine Status
app.get('/api/health', async (_req, res) => {
  const binaries = await locator.getStatus();
  res.json({
    ok: true,
    version: '2.0.0',
    uptimeSec: Math.round(process.uptime()),
    activeJobs: jobManager.getActiveCount(),
    binaries,
  });
});

// Live SSE Stream for ALL Download Jobs (Web, PWA, Capacitor)
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Send initial snapshot
  const snapshot = jobManager.listJobs();
  res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);

  const onProgress = (prog: any) => {
    res.write(`event: progress\ndata: ${JSON.stringify(prog)}\n\n`);
  };
  jobManager.on('progress', onProgress);

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 20_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    jobManager.off('progress', onProgress);
  });
});

// Autocomplete Suggestions
app.get('/api/suggest', rateLimit(120), async (req, res) => {
  const query = ((req.query.q as string) || '').trim();
  if (!query) return res.json({ suggestions: [] });

  const endpoint =
    'https://suggestqueries-clients6.youtube.com/complete/search' +
    `?client=youtube&ds=yt&hl=en&q=${encodeURIComponent(query)}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const upstream = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeout);
    if (!upstream.ok) return res.json({ suggestions: [] });
    const text = await upstream.text();
    res.json({ suggestions: parseSuggestPayload(text) });
  } catch {
    res.json({ suggestions: [] });
  }
});

// Helper: execute smart YouTube search via yt-dlp with Movies/Music intent + sorting
async function searchYouTubeInternal(opts: {
  query: string;
  filterType?: string;
  duration?: string;
  sortBy?: string;
  uploadDate?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(opts.page || 1, 1);
  const pageSize = Math.min(Math.max(opts.pageSize || 16, 4), 30);
  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = page * pageSize;

  // Smart intent query enrichment so searching Movies or Music gives accurate full results
  let query = opts.query.trim();
  let effectiveDuration = opts.duration || 'any';
  if (opts.filterType === 'movie') {
    if (!/\b(movie|film|trailer|cinema|nollywood|documentary)\b/i.test(query)) {
      query = `${query} full movie`;
    }
    if (effectiveDuration === 'any') effectiveDuration = 'long';
  } else if (opts.filterType === 'music') {
    if (!/\b(official|audio|music|song|mix|album|beats|lyrics)\b/i.test(query)) {
      query = `${query} official music`;
    }
  }

  let searchTarget = '';
  if (opts.filterType === 'playlist') {
    searchTarget = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAw%253D%253D`;
  } else if (opts.filterType === 'live') {
    searchTarget = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgJAAQ%253D%253D`;
  } else {
    let spParam = '';
    if (opts.uploadDate === 'today') spParam = 'EgIIAg%253D%253D';
    else if (opts.uploadDate === 'week') spParam = 'EgIIAw%253D%253D';
    else if (opts.uploadDate === 'month') spParam = 'EgIIBA%253D%253D';
    else if (effectiveDuration === 'short') spParam = 'EgQQARgB';
    else if (effectiveDuration === 'medium') spParam = 'EgQQARgD';
    else if (effectiveDuration === 'long') spParam = 'EgQQARgC';
    else if (opts.sortBy === 'date') spParam = 'CAI%253D';
    else if (opts.sortBy === 'views') spParam = 'CAM%253D';
    else if (opts.filterType === 'video') spParam = 'EgIQAQ%253D%253D';

    if (spParam) {
      searchTarget = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=${spParam}`;
    } else {
      searchTarget = `ytsearch${endIdx + 8}:${query}`;
    }
  }

  const raw = await runYtDlpJson([
    '--dump-single-json',
    '--flat-playlist',
    '--no-warnings',
    '--skip-download',
    '--playlist-start', String(startIdx),
    '--playlist-end', String(endIdx),
    '--js-runtimes', `node:${process.execPath}`,
    '--',
    searchTarget,
  ]);

  const rawEntries: any[] = raw.entries || [];
  const entries = rawEntries.filter((e) => !isChannelEntry(e));
  let results = entries.map((e) => {
    const isPlaylist =
      opts.filterType === 'playlist' ||
      e._type === 'playlist' ||
      (e.url && e.url.includes('list=')) ||
      (e.id && String(e.id).startsWith('PL'));

    const isLive =
      opts.filterType === 'live' ||
      e.live_status === 'is_live' ||
      e.is_live === true;

    return {
      id: e.id,
      url:
        e.url ||
        (isPlaylist
          ? `https://www.youtube.com/playlist?list=${e.id}`
          : `https://www.youtube.com/watch?v=${e.id}`),
      title: e.title || 'Untitled',
      uploader: e.uploader || e.channel || 'Creator',
      durationFormatted: isLive ? 'LIVE' : isPlaylist ? 'Playlist' : formatDuration(e.duration || 0),
      duration: typeof e.duration === 'number' ? e.duration : undefined,
      thumbnail: e.thumbnails?.[e.thumbnails.length - 1]?.url || e.thumbnails?.[0]?.url || (e.id ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : ''),
      viewCount: e.view_count,
      isPlaylist,
      isLive,
      platform: 'youtube',
      itemCount: e.playlist_count || undefined,
    };
  });

  // Deterministic refinement sort when user requests views or longest (full movies/mixes)
  if (opts.sortBy === 'views') {
    results = [...results].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
  } else if (opts.sortBy === 'longest') {
    results = [...results].sort((a, b) => (b.duration || 0) - (a.duration || 0));
  }

  return {
    results,
    hasMore: rawEntries.length >= pageSize,
    page,
  };
}

// Search Endpoint
app.get('/api/search', rateLimit(60), async (req, res) => {
  const query = ((req.query.q as string) || '').trim();
  if (!query) return res.status(400).json({ error: 'Search query is required' });

  try {
    const data = await searchYouTubeInternal({
      query,
      filterType: req.query.filterType as string,
      duration: req.query.duration as string,
      sortBy: req.query.sortBy as string,
      uploadDate: req.query.uploadDate as string,
      page: Number(req.query.page) || 1,
      pageSize: Number(req.query.pageSize) || 16,
    });
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Search failed' });
  }
});

// Discovery Home Feed (cached for 10 minutes for instant mobile load)
interface DiscoverCacheEntry {
  expiresAt: number;
  sections: any[];
}
const discoverCache = new Map<string, DiscoverCacheEntry>();

type DiscoverSectionDef = {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  query: string;
  filterType?: string;
  duration?: string;
};

const DISCOVER_CATALOG: Record<string, DiscoverSectionDef[]> = {
  all: [
    { id: 'trending', title: 'Trending Today', subtitle: 'Most watched right now', badge: 'HOT', query: 'trending music videos 2026' },
    { id: 'movies-feat', title: 'Featured Full Movies', subtitle: 'Watch in HD or save offline', badge: 'MOVIES', query: 'latest full action movie hd 2026', duration: 'long' },
    { id: 'afro-global', title: 'Afrobeats & Global Hits', subtitle: 'Hi-Fi 320k MP3 & FLAC favorites', badge: 'MUSIC', query: 'afrobeats pop official music video 2026' },
    { id: 'live', title: 'Live Streams', subtitle: 'Streaming live right now', badge: 'LIVE', query: 'live music radio news', filterType: 'live' },
  ],
  movies: [
    { id: 'mov-action', title: 'Action & Thriller Cinema', subtitle: 'High-octane full-length movies', badge: 'FULL HD', query: 'full action thriller movie hd 2026', duration: 'long' },
    { id: 'mov-nollywood', title: 'Nollywood & African Cinema', subtitle: 'Latest trending full movies', badge: 'NOLLYWOOD', query: 'latest nollywood full movie 2026', duration: 'long' },
    { id: 'mov-scifi', title: 'Sci-Fi & Adventure', subtitle: 'Full-length cinematic picks', badge: '4K / HD', query: 'full sci fi adventure movie english hd', duration: 'long' },
    { id: 'mov-comedy', title: 'Comedy & Feel-Good', subtitle: 'Relax and watch offline', query: 'full comedy romance movie english hd 2026', duration: 'long' },
  ],
  'movies:action': [
    { id: 'mov-act-1', title: 'Top Action Full Movies', subtitle: 'Non-stop action & martial arts', badge: 'ACTION', query: 'full action movie english hd 2026', duration: 'long' },
    { id: 'mov-act-2', title: 'Crime & Heist Thrillers', subtitle: 'Edge-of-your-seat stories', query: 'full thriller crime movie english hd', duration: 'long' },
  ],
  'movies:nollywood': [
    { id: 'mov-nol-1', title: 'Latest 2026 Nollywood Releases', subtitle: 'Brand new full Nigerian movies', badge: 'NEW', query: 'latest 2026 nigerian nollywood full movie', duration: 'long' },
    { id: 'mov-nol-2', title: 'Romantic & Drama Nollywood', subtitle: 'Fan-favorite blockbusters', query: 'best nollywood romance drama full movie 2026', duration: 'long' },
  ],
  'movies:scifi': [
    { id: 'mov-sci-1', title: 'Sci-Fi & Mystery Cinema', subtitle: 'Futuristic & mind-bending films', badge: 'SCI-FI', query: 'full sci fi mystery movie english hd', duration: 'long' },
  ],
  'movies:comedy': [
    { id: 'mov-com-1', title: 'Comedy & Family Movies', subtitle: 'Laugh-out-loud full movies', badge: 'COMEDY', query: 'full comedy movie english hd', duration: 'long' },
  ],
  'movies:documentary': [
    { id: 'mov-doc-1', title: 'Award-Winning Documentaries', subtitle: 'Science, history, tech & true stories', badge: 'DOC', query: 'full documentary 4k hd 2026', duration: 'long' },
  ],
  'movies:trailers': [
    { id: 'mov-trl-1', title: 'Official 2026 4K Trailers', subtitle: 'Upcoming cinema previews', badge: '4K', query: 'official movie trailer 4k 2026', duration: 'short' },
  ],
  music: [
    { id: 'mus-afro', title: 'Afrobeats & Amapiano', subtitle: 'Burna, Wizkid, Tiwa, Rema, Asake & more', badge: 'AFRO', query: 'afrobeats amapiano official music video 2026' },
    { id: 'mus-hiphop', title: 'Hip-Hop, Rap & R&B', subtitle: 'Chart-topping global drops', badge: 'HIP-HOP', query: 'hip hop rnb official music video 2026' },
    { id: 'mus-gospel', title: 'Gospel & Worship', subtitle: 'Uplifting praise & live sessions', badge: 'GOSPEL', query: 'gospel worship praise song 2026 official' },
    { id: 'mus-mixes', title: 'Non-Stop DJ Mixes', subtitle: 'Hour-long sets for offline MP3', badge: 'MIX', query: 'non stop afrobeats amapiano dj mix 2026', duration: 'long' },
  ],
  'music:afrobeats': [
    { id: 'mus-afro-1', title: 'Afrobeats Essentials 2026', subtitle: 'Official videos & 320kbps MP3', badge: 'AFROBEATS', query: 'afrobeats latest official music video 2026' },
    { id: 'mus-afro-2', title: 'Afrobeats Party Mixes', subtitle: 'Continuous 1-hour mixes', query: 'afrobeats party mixtape 2026', duration: 'long' },
  ],
  'music:amapiano': [
    { id: 'mus-ama-1', title: 'Amapiano & Private School Piano', subtitle: 'Fresh SA groove & mixes', badge: 'AMAPIANO', query: 'amapiano hits 2026 official music mix' },
  ],
  'music:hiphop': [
    { id: 'mus-hh-1', title: 'Hip-Hop & Trap 2026', subtitle: 'Fresh rap releases & freestyles', badge: 'HIP-HOP', query: 'new hip hop rap official video 2026' },
  ],
  'music:rnb': [
    { id: 'mus-rnb-1', title: 'R&B, Soul & Late Night Vibes', subtitle: 'Smooth vocals & lossless FLAC picks', badge: 'R&B', query: 'rnb soul official music video 2026' },
  ],
  'music:gospel': [
    { id: 'mus-gos-1', title: 'Gospel Praise & Live Worship', subtitle: 'Powerful worship sessions', badge: 'GOSPEL', query: 'powerful gospel worship live 2026' },
  ],
  'music:djmix': [
    { id: 'mus-dj-1', title: 'Club, Gym & Roadtrip DJ Sets', subtitle: 'Long-form non-stop sets', badge: 'DJ SET', query: 'best dj mix 2026 non stop party', duration: 'long' },
  ],
  'music:lofi': [
    { id: 'mus-lofi-1', title: 'Focus & Lo-Fi Chill', subtitle: 'Study & deep work beats', badge: 'CHILL', query: 'lofi hip hop chill beats study 2026' },
  ],
  live: [
    { id: 'live-now', title: 'Streaming Live Now', subtitle: 'Real-time broadcasts across YouTube', badge: 'LIVE', query: 'live stream now', filterType: 'live' },
    { id: 'live-music', title: '24/7 Live Music Radio', subtitle: 'Continuous stations', badge: 'LIVE', query: '24/7 music radio live', filterType: 'live' },
  ],
  podcasts: [
    { id: 'pod-top', title: 'Featured Podcasts & Interviews', subtitle: 'Save as 320kbps MP3 for commutes', badge: 'PODCAST', query: 'full podcast interview episode 2026', duration: 'long' },
  ],
  gaming: [
    { id: 'gaming-top', title: 'Gaming Highlights & 4K Walkthroughs', subtitle: '60fps gameplay & esports', badge: 'GAMING', query: 'gaming highlights 4k 60fps 2026' },
  ],
};

app.get('/api/discover', rateLimit(40), async (req, res) => {
  const category = String(req.query.category || 'all').toLowerCase();
  const genre = String(req.query.genre || 'all').toLowerCase();
  const sort = String(req.query.sort || 'popular').toLowerCase();
  const lookupKey = genre !== 'all' && DISCOVER_CATALOG[`${category}:${genre}`] ? `${category}:${genre}` : category;
  const cacheKey = `${lookupKey}|${sort}`;

  const cached = discoverCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({ sections: cached.sections, cached: true });
  }

  const defs = DISCOVER_CATALOG[lookupKey] || DISCOVER_CATALOG.all;
  const sortBy = sort === 'newest' ? 'date' : sort === 'longest' ? 'longest' : 'relevance';

  try {
    const settled = await Promise.allSettled(
      defs.map(async (def) => {
        const resp = await searchYouTubeInternal({
          query: def.query,
          filterType: def.filterType || 'all',
          duration: def.duration || 'any',
          sortBy,
          page: 1,
          pageSize: 8,
        });
        return {
          id: def.id,
          title: def.title,
          subtitle: def.subtitle,
          badge: def.badge,
          items: resp.results,
        };
      })
    );

    const sections = settled
      .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && r.value.items.length > 0)
      .map((r) => r.value);

    discoverCache.set(cacheKey, {
      expiresAt: Date.now() + 10 * 60 * 1000,
      sections,
    });
    res.json({ sections, cached: false });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load discover feed', sections: [] });
  }
});

// Multi-Platform Analyze Endpoint (YouTube, TikTok, Instagram, Facebook, X, Twitch, Vimeo, SoundCloud, Reddit, etc.)
app.post('/api/analyze', rateLimit(60), async (req, res) => {
  try {
    const safeUrl = assertSafePublicUrl(req.body?.url);
    const platform = detectPlatformId(safeUrl);
    const isPlaylist =
      (safeUrl.includes('list=') && !safeUrl.includes('watch?v=')) ||
      safeUrl.includes('/playlist?') ||
      safeUrl.includes('/sets/');

    const baseArgs = isPlaylist
      ? ['--dump-single-json', '--flat-playlist', '--no-warnings', '--skip-download']
      : ['--dump-single-json', '--no-warnings', '--no-playlist', '--skip-download'];

    const raw = await runYtDlpJsonResilient(baseArgs, safeUrl, platform, 40_000);

    if (isPlaylist || (raw._type === 'playlist' && Array.isArray(raw.entries) && raw.entries.length > 1)) {
      const items = (raw.entries || []).map((e: any, idx: number) => ({
        id: e.id || `${idx + 1}`,
        url: e.url || e.webpage_url || (platform === 'youtube' ? `https://www.youtube.com/watch?v=${e.id}` : safeUrl),
        title: e.title || `Track #${idx + 1}`,
        durationFormatted: formatDuration(e.duration || 0),
        thumbnail:
          e.thumbnails?.[e.thumbnails.length - 1]?.url ||
          e.thumbnail ||
          (platform === 'youtube' && e.id ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : ''),
        index: idx + 1,
      }));

      return res.json({
        isPlaylist: true,
        playlist: {
          id: raw.id || 'playlist',
          title: raw.title || 'Playlist',
          uploader: raw.uploader || raw.channel || platform.toUpperCase(),
          platform,
          itemCount: items.length,
          items,
        },
      });
    }

    // Single media item (or single-item wrapper returned by IG/TikTok/FB)
    const entry = raw._type === 'playlist' && Array.isArray(raw.entries) && raw.entries[0] ? raw.entries[0] : raw;
    resolvedEntryCache.set(safeUrl, { expiresAt: Date.now() + 5 * 60 * 1000, entry });
    if (entry.webpage_url) {
      resolvedEntryCache.set(entry.webpage_url, { expiresAt: Date.now() + 5 * 60 * 1000, entry });
    }
    const rawFormats: any[] = entry.formats || [];
    const videoFormatsMap = new Map<string, any>();
    const audioFormats: any[] = [];
    let bestProgressiveUrl: string | undefined;

    for (const f of rawFormats) {
      const isAudio = f.vcodec === 'none' && f.acodec !== 'none';
      const isVideo = f.vcodec !== 'none' && f.vcodec !== undefined;

      if (f.vcodec !== 'none' && f.acodec !== 'none' && f.url && (f.ext === 'mp4' || f.protocol === 'm3u8_native' || f.protocol === 'm3u8')) {
        bestProgressiveUrl = f.url;
      }

      if (isAudio) {
        audioFormats.push({
          formatId: f.format_id,
          formatNote: f.format_note || f.ext,
          ext: f.ext || 'm4a',
          filesize: f.filesize || f.filesize_approx,
          filesizeFormatted: formatBytes(f.filesize || f.filesize_approx),
          isAudioOnly: true,
          isVideoOnly: false,
          qualityRank: f.abr || 128,
        });
      } else if (isVideo && f.height) {
        const resKey = `${f.height}p`;
        const existing = videoFormatsMap.get(resKey);
        const currentFilesize = f.filesize || f.filesize_approx || 0;
        if (!existing || (f.fps && f.fps > (existing.fps || 30)) || currentFilesize > (existing.filesize || 0)) {
          videoFormatsMap.set(resKey, {
            formatId: f.format_id,
            resolution: `${f.height}p${f.fps && f.fps > 30 ? f.fps : ''}`,
            ext: 'mp4',
            filesize: currentFilesize,
            filesizeFormatted: currentFilesize ? formatBytes(currentFilesize) : undefined,
            fps: f.fps,
            vcodec: f.vcodec,
            acodec: f.acodec,
            isAudioOnly: false,
            isVideoOnly: f.acodec === 'none',
            qualityRank: f.height,
          });
        }
      }
    }

    const videoFormats = Array.from(videoFormatsMap.values()).sort((a, b) => b.qualityRank - a.qualityRank);

    const subtitles: Array<{ lang: string; name: string }> = [];
    if (entry.subtitles) {
      for (const lang of Object.keys(entry.subtitles)) {
        subtitles.push({
          lang,
          name: entry.subtitles[lang]?.[0]?.name || lang,
        });
      }
    }

    res.json({
      isPlaylist: false,
      metadata: {
        id: entry.id || String(Date.now()),
        url: entry.webpage_url || safeUrl,
        title: entry.title || entry.fulltitle || 'Untitled Video',
        uploader: entry.uploader || entry.channel || entry.creator || 'Creator',
        channel: entry.channel || entry.uploader,
        duration: entry.duration || 0,
        durationFormatted: entry.is_live ? 'LIVE' : formatDuration(entry.duration || 0),
        viewCount: entry.view_count || 0,
        uploadDate: entry.upload_date,
        thumbnail:
          entry.thumbnail ||
          entry.thumbnails?.[entry.thumbnails.length - 1]?.url ||
          '',
        description: entry.description,
        platform,
        isLive: !!entry.is_live || entry.live_status === 'is_live',
        directStreamUrl: bestProgressiveUrl || entry.url,
        videoFormats,
        audioFormats,
        subtitles,
      },
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to analyze link' });
  }
});

// 15-minute in-memory cache + in-flight deduplication so
// /api/analyze -> /api/stream -> /api/live-play starts playback instantaneously!
const resolvedEntryCache = new Map<string, { expiresAt: number; entry: any }>();
const inFlightResolves = new Map<string, Promise<any>>();

async function resolveVideoEntry(safeUrl: string, platform: string): Promise<any> {
  const cached = resolvedEntryCache.get(safeUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.entry;
  }

  const existingPromise = inFlightResolves.get(safeUrl);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = (async () => {
    const raw = await runYtDlpJsonResilient(
      ['--dump-single-json', '--no-warnings', '--no-playlist', '--skip-download'],
      safeUrl,
      platform,
      40_000
    );
    const entry = raw._type === 'playlist' && raw.entries?.[0] ? raw.entries[0] : raw;
    resolvedEntryCache.set(safeUrl, { expiresAt: Date.now() + 15 * 60 * 1000, entry });
    if (entry.webpage_url) {
      resolvedEntryCache.set(entry.webpage_url, { expiresAt: Date.now() + 15 * 60 * 1000, entry });
    }
    return entry;
  })();

  inFlightResolves.set(safeUrl, promise);
  try {
    return await promise;
  } finally {
    inFlightResolves.delete(safeUrl);
  }
}

// Resolve In-App Live / Direct Playable Stream URL for ANY platform
app.post('/api/stream', rateLimit(60), async (req, res) => {
  try {
    const safeUrl = assertSafePublicUrl(req.body?.url);
    const platform = detectPlatformId(safeUrl);

    try {
      const entry = await resolveVideoEntry(safeUrl, platform);
      const formats: any[] = Array.isArray(entry.formats) ? entry.formats : [];

      // Prefer a direct single-file progressive MP4 with audio (instant start & seeking!).
      const progressive = formats
        .filter(
          (f) =>
            f.url &&
            f.vcodec &&
            f.vcodec !== 'none' &&
            f.acodec &&
            f.acodec !== 'none' &&
            f.protocol !== 'm3u8' &&
            f.protocol !== 'm3u8_native' &&
            (f.ext === 'mp4' || f.protocol === 'https' || f.protocol === 'http')
        )
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

      const isLive = !!entry.is_live || entry.live_status === 'is_live';
      const livePlayUrl = `/api/live-play?url=${encodeURIComponent(safeUrl)}`;
      const proxiedUrl = progressive?.url
        ? `/api/stream-proxy?url=${encodeURIComponent(progressive.url)}`
        : livePlayUrl;

      const embedUrl =
        platform === 'youtube' && entry.id
          ? `https://www.youtube-nocookie.com/embed/${entry.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`
          : undefined;

      return res.json({
        streamUrl: progressive?.url || livePlayUrl,
        proxiedUrl,
        mimeType: 'video/mp4',
        isHls: false,
        isLive,
        title: entry.title || 'Live Stream',
        uploader: entry.uploader || entry.channel || 'Creator',
        thumbnail: entry.thumbnail || '',
        duration: entry.duration || 0,
        platform,
        embedUrl,
      });
    } catch (extractErr: any) {
      // Seamless zero-error fallback for YouTube when upstream IP is temporarily rate-limited
      const ytMatch = safeUrl.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|embed|live)\/)([A-Za-z0-9_-]{11})/);
      if (platform === 'youtube' && ytMatch?.[1]) {
        const ytId = ytMatch[1];
        return res.json({
          streamUrl: '',
          proxiedUrl: '',
          mimeType: 'video/mp4',
          isHls: false,
          isLive: false,
          title: 'Now Playing',
          uploader: 'SaveVelt Stream',
          thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          duration: 0,
          platform: 'youtube',
          embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`,
        });
      }
      throw extractErr;
    }
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Could not resolve stream' });
  }
});

// Real-Time Remuxed Live Player Endpoint (plays ANY video — including YouTube DASH/music videos
// with embed disabled, bare LAN IPs, TikTok, IG, FB, X, Twitch — directly in HTML5 <video>!)
app.get('/api/live-play', rateLimit(60), async (req, res) => {
  try {
    const safeUrl = assertSafePublicUrl(String(req.query.url || ''));
    const platform = detectPlatformId(safeUrl);
    const ffmpeg = await locator.getFfmpeg();
    const entry = await resolveVideoEntry(safeUrl, platform);
    const formats: any[] = Array.isArray(entry.formats) ? entry.formats : [];

    // 1. If a progressive MP4 with audio exists, proxy directly with Range support!
    const progressive = formats
      .filter(
        (f) =>
          f.url &&
          f.vcodec &&
          f.vcodec !== 'none' &&
          f.acodec &&
          f.acodec !== 'none' &&
          f.protocol !== 'm3u8' &&
          f.protocol !== 'm3u8_native'
      )
      .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

    if (progressive?.url) {
      const headers: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      };
      if (req.headers.range) headers['Range'] = req.headers.range;
      const upstream = await fetch(progressive.url, { headers, redirect: 'follow' });
      res.status(upstream.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!upstream.body) return res.end();
      const reader = upstream.body.getReader();
      req.on('close', () => reader.cancel().catch(() => {}));
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!res.write(Buffer.from(value))) {
          await new Promise((resolve) => res.once('drain', resolve));
        }
      }
      return res.end();
    }

    // 2. Otherwise (YouTube DASH / Live / HLS): remux H.264 video (<=720p) + M4A audio in real time via FFmpeg!
    if (!ffmpeg) {
      return res.status(500).send('FFmpeg is required for live DASH remuxing.');
    }

    const videoStream =
      formats
        .filter(
          (f) =>
            f.url &&
            f.vcodec &&
            f.vcodec !== 'none' &&
            (f.acodec === 'none' || !f.acodec) &&
            (f.height || 0) <= 720 &&
            String(f.vcodec).startsWith('avc1') &&
            f.protocol !== 'm3u8' &&
            f.protocol !== 'm3u8_native'
        )
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0] ||
      formats
        .filter((f) => f.url && f.vcodec && f.vcodec !== 'none' && (f.height || 0) <= 720)
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

    const audioStream =
      formats
        .filter(
          (f) =>
            f.url &&
            (f.vcodec === 'none' || !f.vcodec) &&
            f.acodec &&
            f.acodec !== 'none' &&
            f.ext === 'm4a' &&
            f.protocol !== 'm3u8' &&
            f.protocol !== 'm3u8_native'
        )
        .sort((a, b) => (b.abr || 0) - (a.abr || 0))[0] ||
      formats
        .filter((f) => f.url && (f.vcodec === 'none' || !f.vcodec) && f.acodec && f.acodec !== 'none')
        .sort((a, b) => (b.abr || 0) - (a.abr || 0))[0];

    if (!videoStream?.url) {
      return res.status(404).send('No playable video stream found');
    }

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-store');

    const ffArgs: string[] = [
      '-hide_banner',
      '-loglevel', 'error',
      '-probesize', '64k',
      '-analyzeduration', '500000',
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-reconnect_delay_max', '3',
      '-i', videoStream.url,
    ];

    if (audioStream?.url) {
      ffArgs.push(
        '-probesize', '64k',
        '-analyzeduration', '500000',
        '-reconnect', '1',
        '-reconnect_streamed', '1',
        '-reconnect_delay_max', '3',
        '-i', audioStream.url,
        '-map', '0:v:0',
        '-map', '1:a:0'
      );
    }

    const isAvc = String(videoStream.vcodec || '').startsWith('avc1');
    ffArgs.push(
      '-c:v', isAvc ? 'copy' : 'libx264',
      ...(isAvc ? [] : ['-preset', 'ultrafast', '-crf', '26']),
      '-c:a', audioStream?.ext === 'm4a' ? 'copy' : 'aac',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
      '-f', 'mp4',
      'pipe:1'
    );

    const ffProc = spawn(ffmpeg, ffArgs);
    ffProc.stdout.pipe(res);

    ffProc.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });

    req.on('close', () => {
      try {
        ffProc.kill('SIGTERM');
      } catch {}
    });
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(400).send(err.message || 'Live stream failed');
    }
  }
});

// Range-supporting media proxy so TikTok/IG/FB/X/Vimeo/Reddit streams play cleanly in HTML5 <video>
app.get('/api/stream-proxy', rateLimit(180), async (req, res) => {
  try {
    const targetUrl = assertSafePublicUrl(String(req.query.url || ''));
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    };
    if (req.headers.range) {
      headers['Range'] = req.headers.range;
    }

    const upstream = await fetch(targetUrl, { headers, redirect: 'follow' });
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Upstream stream unavailable');
    }

    res.status(upstream.status);
    const forwardHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control'];
    for (const h of forwardHeaders) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    if (!upstream.body) return res.end();
    const reader = upstream.body.getReader();

    req.on('close', () => {
      reader.cancel().catch(() => {});
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!res.write(Buffer.from(value))) {
        await new Promise((resolve) => res.once('drain', resolve));
      }
    }
    res.end();
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(400).send(err.message || 'Stream proxy error');
    }
  }
});

// Enqueue Download Job (Disk-backed, merged MP4/MP3/FLAC with live SSE progress)
app.post('/api/jobs', rateLimit(40), (req, res) => {
  try {
    const body = req.body as Partial<ServerJobRequest>;
    if (!body?.url) return res.status(400).json({ error: 'URL is required' });
    const id = body.id || `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const job = jobManager.enqueue({
      id,
      url: body.url,
      title: body.title || 'Media Download',
      thumbnail: body.thumbnail || '',
      channel: body.channel,
      platform: body.platform,
      formatType: body.formatType === 'audio' ? 'audio' : 'video',
      quality: body.quality || (body.formatType === 'audio' ? 'mp3' : '1080p'),
      audioFormat: body.audioFormat,
      embedThumbnail: body.embedThumbnail,
      embedSubtitles: body.embedSubtitles,
      subtitleLang: body.subtitleLang,
      clipStart: body.clipStart,
      clipEnd: body.clipEnd,
      batchId: body.batchId,
      batchTitle: body.batchTitle,
      itemIndex: body.itemIndex,
    });

    res.json({ success: true, id: job.id, job });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to enqueue download' });
  }
});

app.get('/api/jobs', (_req, res) => {
  res.json({ jobs: jobManager.listJobs() });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobManager.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(job);
});

app.post('/api/jobs/:id/cancel', (req, res) => {
  const ok = jobManager.cancel(req.params.id);
  res.json({ success: ok });
});

app.post('/api/jobs/:id/retry', (req, res) => {
  const ok = jobManager.retry(req.params.id);
  res.json({ success: ok });
});

app.post('/api/jobs/retry-all', (_req, res) => {
  const count = jobManager.retryAllFailed();
  res.json({ count });
});

// Download / Stream Finished File with HTTP Range Support (crucial for iOS/Android & Offline Library)
app.get('/api/jobs/:id/file', (req, res) => {
  const job = jobManager.getJob(req.params.id);
  if (!job || job.status !== 'completed' || !job.filePath || !fs.existsSync(job.filePath)) {
    return res.status(404).json({ error: 'File expired or not ready yet' });
  }

  const stat = fs.statSync(job.filePath);
  const fileSize = stat.size;
  const mime = job.mimeType || 'application/octet-stream';
  const fileName = job.fileName || path.basename(job.filePath);
  const inline = req.query.inline === '1';

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mime);
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(fileName)}`
  );

  const range = req.headers.range;
  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start <= end && start < fileSize) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', String(end - start + 1));
        return fs.createReadStream(job.filePath, { start, end }).pipe(res);
      }
    }
  }

  res.setHeader('Content-Length', String(fileSize));
  fs.createReadStream(job.filePath).pipe(res);
});

// Fixed Batch ZIP Endpoint: packages completed job files directly from disk!
app.post('/api/create-zip', rateLimit(15), async (req, res) => {
  const { archiveName, files, items } = req.body as {
    archiveName?: string;
    files?: Array<{ jobId?: string; filePath?: string; entryName: string }>;
    items?: Array<{ jobId?: string; entryName?: string; title?: string }>;
  };

  const candidates = files || items || [];
  if (candidates.length === 0) {
    return res.status(400).json({ error: 'No completed files provided for ZIP archive.' });
  }

  const existingFiles: Array<{ diskPath: string; entryName: string }> = [];
  for (let i = 0; i < candidates.length; i++) {
    const entry: any = candidates[i];
    const job = entry.jobId ? jobManager.getJob(entry.jobId) : undefined;
    const diskPath = job?.filePath;
    if (diskPath && fs.existsSync(diskPath)) {
      const name = sanitizeFilename(entry.entryName || job?.fileName || `item_${i + 1}`);
      existingFiles.push({ diskPath, entryName: name });
    }
  }

  if (existingFiles.length === 0) {
    return res.status(404).json({ error: 'Downloaded files have expired from server cache. Re-download the batch to zip.' });
  }

  const cleanArchive = sanitizeFilename(archiveName || 'SaveVelt_Batch');
  const zipFilename = cleanArchive.toLowerCase().endsWith('.zip') ? cleanArchive : `${cleanArchive}.zip`;

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(zipFilename)}`);

  const archive = archiver('zip', { zlib: { level: 5 } });
  archive.on('error', (err) => {
    console.error('ZIP archive error:', err);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  });

  archive.pipe(res);
  for (const f of existingFiles) {
    archive.file(f.diskPath, { name: f.entryName });
  }
  await archive.finalize();
});

// Dynamic SEO + SPA Fallback (injects route-specific <title>, OG/Twitter cards, JSON-LD & SSR fallback)
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  const html = renderSeoHtml(clientDist, req.path);
  if (html) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(html);
  } else {
    res.send('SaveVelt Server is active. Run "npm run build" to serve the mobile web app.');
  }
});

const server = app.listen(PORT, '0.0.0.0', () => {
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push(net.address);
      }
    }
  }

  console.log(`\n======================================================`);
  console.log(`⚡ SaveVelt Multi-Platform Server v2.0 Ready!`);
  console.log(`💻 Local access:   http://localhost:${PORT}`);
  if (addresses.length > 0) {
    addresses.forEach((ip) => {
      console.log(`📱 Mobile (LAN):   http://${ip}:${PORT}`);
    });
  }
  console.log(`======================================================\n`);
});

process.on('SIGTERM', () => {
  jobManager.dispose();
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  jobManager.dispose();
  server.close(() => process.exit(0));
});
