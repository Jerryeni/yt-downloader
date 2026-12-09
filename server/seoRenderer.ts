import fs from 'fs';
import path from 'path';

export interface ServerSeoFaq {
  question: string;
  answer: string;
}

export interface ServerSeoPage {
  slug: string;
  shortLabel: string;
  title: string;
  description: string;
  keywords: string;
  h1: string;
  heroSubhead: string;
  ogTitle: string;
  ogDescription: string;
  priority: string;
  faqs: ServerSeoFaq[];
}

const DEFAULT_BASE_URL = 'https://savevelt.com';

const CORE_FAQS: ServerSeoFaq[] = [
  {
    question: 'What platforms does SaveVelt support?',
    answer:
      'SaveVelt supports YouTube, TikTok (watermark-free), Instagram Reels & Stories, Facebook, X (Twitter), Twitch, SoundCloud, Reddit, Vimeo, Pinterest, Dailymotion, Kick, and over 1,000 public media platforms.',
  },
  {
    question: 'Can I save 4K video and 320kbps MP3 or FLAC audio?',
    answer:
      'Yes. SaveVelt preserves original video resolution up to 4K 2160p at 60fps in universal H.264 MP4, and extracts studio-grade 320kbps MP3, M4A, WAV, or lossless FLAC audio.',
  },
  {
    question: 'How does exact clip trimming work on SaveVelt?',
    answer:
      'Paste any link, toggle Exact Clip Trim, enter your Start and End timestamps (or tap a 15s, 30s, or 60s preset), and SaveVelt downloads only that exact cut.',
  },
  {
    question: 'Does SaveVelt work on iPhone, Android, Mac, and Windows?',
    answer:
      'Yes. Use SaveVelt instantly in Safari or Chrome, install it to your iPhone or Android Home Screen as an Offline PWA, or use our Android APK and macOS/Windows desktop apps.',
  },
  {
    question: 'Is SaveVelt free and safe to use?',
    answer:
      'SaveVelt is free to start with zero popups, zero redirects, and no signup required. Temporary processing files auto-delete within 45 minutes and your Offline Vault stays privately on your device.',
  },
];

export const SERVER_SEO_PAGES: ServerSeoPage[] = [
  {
    slug: '/',
    shortLabel: 'SaveVelt Home',
    title: 'SaveVelt — 4K Video Downloader, 320k MP3 Converter & Clip Trimmer',
    description:
      'Save 4K videos, extract 320kbps MP3 & FLAC audio, trim exact timestamp clips, and watch offline across YouTube, TikTok, Instagram, Facebook & 1,000+ sites.',
    keywords:
      'SaveVelt, 4K video downloader, YouTube downloader, TikTok watermark free downloader, Instagram reels downloader, MP3 320kbps converter, online video clip trimmer, offline media vault',
    h1: 'Every Video. Every Track. Yours Offline.',
    heroSubhead:
      '4K video, 320kbps MP3, exact clip trimming, and an offline vault across 1,000+ platforms — zero popups.',
    ogTitle: 'SaveVelt — Every Video. Every Track. Yours Offline.',
    ogDescription:
      'Save 4K video, 320kbps MP3 & FLAC, trim exact clips, and play offline across YouTube, TikTok, Instagram & 1,000+ platforms. Zero popups.',
    priority: '1.0',
    faqs: CORE_FAQS,
  },
  {
    slug: '/youtube-downloader',
    shortLabel: 'YouTube Downloader',
    title: 'YouTube 4K Video & 320kbps MP3 Downloader — SaveVelt',
    description:
      'Download YouTube videos in 4K 2160p, 1080p HD MP4, or 320kbps MP3 & FLAC audio. Cut exact timestamp clips and batch-zip entire playlists cleanly with SaveVelt.',
    keywords:
      'YouTube downloader, YouTube 4K video downloader, YouTube to MP3 320kbps, YouTube clip trimmer, YouTube playlist ZIP downloader, SaveVelt',
    h1: 'YouTube in 4K. MP3 at 320kbps. Zero Popups.',
    heroSubhead:
      'Save full YouTube videos up to 2160p, extract crisp MP3 or FLAC tracks, cut exact timestamp clips, or zip entire playlists for offline playback.',
    ogTitle: 'SaveVelt — YouTube 4K Video & 320kbps MP3 Downloader',
    ogDescription:
      'Save YouTube videos in 4K MP4 or 320kbps MP3, cut exact clips, and batch-download playlists cleanly on iPhone, Android, Mac & Windows.',
    priority: '0.9',
    faqs: [
      {
        question: 'Can SaveVelt download YouTube videos in 4K and 1080p with sound?',
        answer:
          'Yes. SaveVelt automatically merges high-definition 2160p, 1440p, 1080p, and 720p video streams with crystal-clear AAC audio into a single MP4 ready for iPhone, Android, Mac, and Windows.',
      },
      ...CORE_FAQS.slice(1, 5),
    ],
  },
  {
    slug: '/tiktok-downloader',
    shortLabel: 'TikTok Downloader',
    title: 'TikTok Downloader Without Watermark (HD MP4 & MP3) — SaveVelt',
    description:
      'Save TikTok videos in full HD without watermark or extract original TikTok audio as 320kbps MP3. Fast, ad-light, works on iPhone Safari, Android & desktop.',
    keywords:
      'TikTok downloader without watermark, save TikTok HD MP4, TikTok to MP3, TikTok video saver iPhone Android, SaveVelt',
    h1: 'TikTok in HD. No Watermark. Saved Cleanly.',
    heroSubhead:
      'Paste any TikTok link to save crisp, watermark-free HD MP4 videos or extract trending sounds as 320kbps MP3 straight to your device.',
    ogTitle: 'SaveVelt — Watermark-Free TikTok HD Downloader',
    ogDescription:
      'Download TikTok videos in HD without watermarks or extract original audio as 320kbps MP3 on iPhone, Android, and desktop.',
    priority: '0.9',
    faqs: [
      {
        question: 'Does SaveVelt remove the TikTok watermark automatically?',
        answer:
          'Yes. SaveVelt fetches the clean source HD MP4 stream whenever available so your archived TikTok clips save without the moving username watermark.',
      },
      ...CORE_FAQS.slice(1, 5),
    ],
  },
  {
    slug: '/instagram-downloader',
    shortLabel: 'Instagram Reels',
    title: 'Instagram Reels, Video & Audio Downloader HD — SaveVelt',
    description:
      'Download Instagram Reels, IGTV videos, and public clips in crisp 1080p HD MP4 or MP3 audio. Works smoothly on iPhone, Android, Mac, and Windows with SaveVelt.',
    keywords:
      'Instagram Reels downloader, download Instagram video HD, Instagram audio MP3, save IG Reels iPhone, SaveVelt',
    h1: 'Instagram Reels. Crisp 1080p HD. Instant Save.',
    heroSubhead:
      'Archive public Instagram Reels and videos in original HD quality or pull audio tracks as MP3 — zero sketchy redirects or fake buttons.',
    ogTitle: 'SaveVelt — Instagram Reels & HD Video Downloader',
    ogDescription:
      'Save Instagram Reels and public videos in crisp 1080p MP4 or extract audio tracks cleanly on iPhone, Android, and desktop.',
    priority: '0.9',
    faqs: [
      {
        question: 'Can I save Instagram Reels with audio on iPhone and Android?',
        answer:
          'Yes. Paste any public Instagram Reel link into SaveVelt to save the full HD MP4 with synchronized audio directly to your phone or Offline Vault.',
      },
      ...CORE_FAQS.slice(1, 5),
    ],
  },
  {
    slug: '/facebook-downloader',
    shortLabel: 'Facebook Video',
    title: 'Facebook Video & Reels Downloader 1080p & 4K — SaveVelt',
    description:
      'Save public Facebook Watch videos, Reels, and live replays in 1080p Full HD MP4 or 320kbps MP3 audio. Fast, private, and works on every phone and computer.',
    keywords:
      'Facebook video downloader, download Facebook Reels HD, FB to MP4 1080p, Facebook to MP3, SaveVelt',
    h1: 'Facebook Videos. Full 1080p HD. Ready Offline.',
    heroSubhead:
      'Download public Facebook videos, Reels, and long-form clips in sharp HD MP4 or trim just the moment you need.',
    ogTitle: 'SaveVelt — Facebook Video & Reels HD Downloader',
    ogDescription:
      'Download public Facebook videos and Reels in 1080p HD MP4 or 320kbps MP3 cleanly on any device.',
    priority: '0.85',
    faqs: CORE_FAQS,
  },
  {
    slug: '/twitter-downloader',
    shortLabel: 'X / Twitter Video',
    title: 'X (Twitter) Video & GIF Downloader HD MP4 — SaveVelt',
    description:
      'Download X (Twitter) videos and GIFs in highest available 1080p HD MP4 with sound. Works instantly on iPhone, Android, Mac, and Windows with SaveVelt.',
    keywords:
      'Twitter video downloader, X video downloader HD, save X GIF MP4, download Twitter video iPhone, SaveVelt',
    h1: 'X & Twitter. HD Videos & GIFs. One Tap Save.',
    heroSubhead:
      'Paste any X / Twitter post link to grab the highest-bitrate MP4 video or GIF cleanly in seconds.',
    ogTitle: 'SaveVelt — X (Twitter) HD Video & GIF Downloader',
    ogDescription:
      'Save X (Twitter) videos and GIFs in crisp HD MP4 with audio on iPhone, Android, Mac, and Windows.',
    priority: '0.85',
    faqs: CORE_FAQS,
  },
  {
    slug: '/mp3-converter',
    shortLabel: 'MP3 & FLAC Converter',
    title: 'Video to MP3 320kbps & Lossless FLAC Audio Converter — SaveVelt',
    description:
      'Convert videos, concerts, DJ mixes, and podcasts into 320kbps MP3, M4A, WAV, or lossless FLAC audio. Built-in offline music player included on SaveVelt.',
    keywords:
      'video to MP3 320kbps, lossless FLAC converter, audio extractor online, music downloader offline vault, SaveVelt',
    h1: '320kbps MP3. Lossless FLAC. Studio Sound.',
    heroSubhead:
      'Extract clean, studio-bitrate MP3, M4A, WAV, or FLAC audio from concerts, DJ sets, and videos — and play them offline in your Vault.',
    ogTitle: 'SaveVelt — 320kbps MP3 & Lossless FLAC Converter',
    ogDescription:
      'Convert any video or DJ mix into 320kbps MP3, WAV, or lossless FLAC audio and play offline without Wi-Fi.',
    priority: '0.9',
    faqs: [
      {
        question: 'What audio formats and bitrates does SaveVelt support?',
        answer:
          'SaveVelt extracts MP3 up to 320kbps, Apple-friendly M4A/AAC, uncompressed WAV, and lossless FLAC — ready for offline listening or editing.',
      },
      ...CORE_FAQS.slice(2, 5),
    ],
  },
  {
    slug: '/video-trimmer',
    shortLabel: 'Exact Clip Trimmer',
    title: 'Online Video Clip Trimmer — Cut Exact Timestamps in 4K — SaveVelt',
    description:
      'Cut and download only the exact seconds you need from any long video or podcast. Frame-accurate Start/End clip trimming in 4K MP4 or MP3 on SaveVelt.',
    keywords:
      'online video clip trimmer, download part of YouTube video, cut video by timestamp, 4K clip cutter, SaveVelt',
    h1: 'Cut Only The Exact Seconds You Need.',
    heroSubhead:
      'Skip gigabyte full downloads. Set exact Start and End timestamps (or tap 15s / 30s / 60s presets) and save frame-accurate clips in seconds.',
    ogTitle: 'SaveVelt — Exact Timestamp Video Clip Trimmer',
    ogDescription:
      'Cut and save only the exact seconds you need from any video or podcast in 4K MP4 or 320kbps MP3.',
    priority: '0.9',
    faqs: [
      {
        question: 'Do I have to download the full video just to save a 30-second clip?',
        answer:
          'No! SaveVelt cuts the exact Start and End section on the fly so a 30-second clip from a 2-hour video downloads in seconds as a tiny, sharp MP4 or MP3 file.',
      },
      ...CORE_FAQS.slice(0, 2),
      ...CORE_FAQS.slice(3, 5),
    ],
  },
  {
    slug: '/soundcloud-downloader',
    shortLabel: 'SoundCloud to MP3',
    title: 'SoundCloud to MP3 320kbps & FLAC Downloader — SaveVelt',
    description:
      'Save public SoundCloud tracks, remixes, and DJ mixes in crisp MP3 or FLAC for offline listening on iPhone, Android, Mac, and Windows with SaveVelt.',
    keywords:
      'SoundCloud downloader, SoundCloud to MP3 320kbps, save SoundCloud tracks offline, SaveVelt',
    h1: 'SoundCloud Tracks & Mixes. Always Offline.',
    heroSubhead:
      'Archive public SoundCloud tracks, remixes, and hour-long DJ sets in clean MP3 or FLAC for your Offline Vault.',
    ogTitle: 'SaveVelt — SoundCloud to MP3 & FLAC Downloader',
    ogDescription:
      'Save public SoundCloud tracks and DJ sets as crisp MP3 or FLAC and play them offline anywhere.',
    priority: '0.8',
    faqs: CORE_FAQS,
  },
  {
    slug: '/twitch-downloader',
    shortLabel: 'Twitch Clips & VODs',
    title: 'Twitch Clips & VOD Downloader HD 60fps — SaveVelt',
    description:
      'Download Twitch clips and trim exact moments from long VOD broadcasts in 1080p 60fps MP4. Built for creators, editors, and highlight channels on SaveVelt.',
    keywords:
      'Twitch clip downloader, Twitch VOD trimmer, download Twitch highlights 1080p 60fps, SaveVelt',
    h1: 'Twitch Clips & VOD Cuts. 1080p 60fps.',
    heroSubhead:
      'Save Twitch highlights or trim exact timestamp plays from multi-hour VODs directly into crisp 60fps MP4 clips.',
    ogTitle: 'SaveVelt — Twitch Clips & VOD 60fps Downloader',
    ogDescription:
      'Download Twitch clips and trim exact VOD highlights in 1080p 60fps MP4 cleanly with SaveVelt.',
    priority: '0.8',
    faqs: CORE_FAQS,
  },
  {
    slug: '/reddit-downloader',
    shortLabel: 'Reddit Video + Sound',
    title: 'Reddit Video Downloader With Sound (HD MP4) — SaveVelt',
    description:
      'Download Reddit videos with audio automatically merged into one crisp HD MP4 file. Works cleanly on iPhone, Android, Mac, and Windows with SaveVelt.',
    keywords:
      'Reddit video downloader with sound, download Reddit MP4 audio, save Reddit video HD, SaveVelt',
    h1: 'Reddit Videos. Audio Merged. Zero Muted Clips.',
    heroSubhead:
      'SaveVelt automatically merges Reddit video and audio tracks into a single shareable HD MP4 file in one tap.',
    ogTitle: 'SaveVelt — Reddit Video Downloader With Sound',
    ogDescription:
      'Download Reddit videos with audio automatically merged into one clean HD MP4 file on any device.',
    priority: '0.8',
    faqs: CORE_FAQS,
  },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseUrl(): string {
  const domain = (process.env.DOMAIN || '').trim();
  if (!domain || domain.startsWith(':')) return DEFAULT_BASE_URL;
  if (domain.startsWith('http://') || domain.startsWith('https://')) {
    return domain.replace(/\/+$/, '');
  }
  return `https://${domain.replace(/\/+$/, '')}`;
}

function resolvePage(pathname: string): ServerSeoPage {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/app') {
    return {
      ...SERVER_SEO_PAGES[0],
      slug: '/app',
      title: 'SaveVelt Web App — 4K Video Studio, Clip Trimmer & Offline Vault',
      ogTitle: 'SaveVelt Web App — Media Studio & Offline Vault',
    };
  }
  return SERVER_SEO_PAGES.find((p) => p.slug === normalized) || SERVER_SEO_PAGES[0];
}

function buildJsonLd(page: ServerSeoPage, baseUrl: string): string {
  const canonicalUrl = page.slug === '/' ? `${baseUrl}/` : `${baseUrl}${page.slug}`;
  const ogImage = `${baseUrl}/og-image.png`;
  const logoImage = `${baseUrl}/icon-512.png`;

  const graph: any[] = [
    {
      '@type': 'Organization',
      '@id': `${baseUrl}/#organization`,
      name: 'SaveVelt',
      url: `${baseUrl}/`,
      logo: {
        '@type': 'ImageObject',
        url: logoImage,
        width: 512,
        height: 512,
      },
      email: 'legal@savevelt.com',
    },
    {
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      url: `${baseUrl}/`,
      name: 'SaveVelt',
      description: SERVER_SEO_PAGES[0].description,
      publisher: { '@id': `${baseUrl}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}/app?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'WebApplication',
      '@id': `${canonicalUrl}#app`,
      name: page.slug === '/' ? 'SaveVelt' : `SaveVelt — ${page.shortLabel}`,
      url: canonicalUrl,
      image: ogImage,
      description: page.description,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'iOS, Android, macOS, Windows, Web',
      browserRequirements: 'Requires HTML5 compatible browser',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        '4K 2160p & 1080p 60fps MP4 Video Downloads',
        '320kbps MP3, M4A, WAV & Lossless FLAC Audio Extraction',
        'Frame-Accurate Start/End Timestamp Clip Trimmer',
        'Batch Playlist to ZIP Archiver',
        'Built-In Live Stream Player & Offline Media Vault',
        '1,000+ Supported Platforms Including YouTube, TikTok, Instagram, Facebook & X',
      ],
      publisher: { '@id': `${baseUrl}/#organization` },
    },
    {
      '@type': 'HowTo',
      name: `How to use ${page.slug === '/' ? 'SaveVelt' : page.shortLabel}`,
      description: page.heroSubhead,
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Paste a media link or search',
          text: 'Copy any public video, reel, playlist, or track URL from YouTube, TikTok, Instagram, Facebook, X, or 1,000+ supported sites and paste it into SaveVelt.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Choose quality or trim exact timestamps',
          text: 'Select up to 4K MP4 or 320kbps MP3 / FLAC audio, or turn on Exact Clip Trim to cut only the specific seconds you want.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Save to device or Offline Vault',
          text: 'Download cleanly to your iPhone, Android, Mac, or Windows device, or store directly inside your built-in Offline Vault for zero-Wi-Fi playback.',
        },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
  ];

  if (page.slug !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'SaveVelt',
          item: `${baseUrl}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: page.shortLabel,
          item: canonicalUrl,
        },
      ],
    });
  }

  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  })}</script>`;
}

function buildIntegrationsHtml(): string {
  const parts: string[] = [];

  const gsc = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (gsc) {
    parts.push(`<meta name="google-site-verification" content="${escapeHtml(gsc)}" />`);
  }

  const gaId = (process.env.GA_MEASUREMENT_ID || '').trim();
  if (gaId && /^(G|AW|GT)-[A-Z0-9-]+$/i.test(gaId)) {
    parts.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(gaId)}"></script>` +
        `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtml(gaId)}');</script>`
    );
  }

  const adsenseId = (process.env.ADSENSE_CLIENT_ID || '').trim();
  if (adsenseId && /^ca-pub-\d+$/i.test(adsenseId)) {
    parts.push(
      `<meta name="google-adsense-account" content="${escapeHtml(adsenseId)}" />` +
        `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${escapeHtml(adsenseId)}" crossorigin="anonymous"></script>`
    );
  }

  return parts.join('\n    ');
}

function buildSsrFallback(page: ServerSeoPage): string {
  const navLinks = SERVER_SEO_PAGES.filter((p) => p.slug !== '/')
    .map((p) => `<a href="${p.slug}">${escapeHtml(p.shortLabel)}</a>`)
    .join(' · ');

  const faqHtml = page.faqs
    .map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`)
    .join('');

  return `<noscript><main style="max-width:780px;margin:40px auto;padding:24px;font-family:system-ui,sans-serif;color:#f5f5f7;background:#050507"><h1>${escapeHtml(
    page.h1
  )}</h1><p>${escapeHtml(page.heroSubhead)}</p><p><a href="/app">Launch SaveVelt Web App</a></p><section><h2>Frequently Asked Questions</h2>${faqHtml}</section><nav aria-label="Supported Media Tools">${navLinks}</nav></main></noscript>`;
}

let cachedTemplatePath: string | null = null;
let cachedTemplateMtime = 0;
let cachedTemplateHtml = '';

function getIndexTemplate(clientDist: string): string | null {
  const indexPath = path.join(clientDist, 'index.html');
  if (!fs.existsSync(indexPath)) return null;
  const stat = fs.statSync(indexPath);
  if (cachedTemplatePath !== indexPath || stat.mtimeMs !== cachedTemplateMtime) {
    cachedTemplateHtml = fs.readFileSync(indexPath, 'utf-8');
    cachedTemplatePath = indexPath;
    cachedTemplateMtime = stat.mtimeMs;
  }
  return cachedTemplateHtml;
}

export function renderSeoHtml(clientDist: string, pathname: string): string | null {
  const template = getIndexTemplate(clientDist);
  if (!template) return null;

  const baseUrl = getBaseUrl();
  const page = resolvePage(pathname);
  const canonicalUrl = page.slug === '/' ? `${baseUrl}/` : `${baseUrl}${page.slug}`;
  const ogImage = `${baseUrl}/og-image.png`;

  const metaBlock = `<!--SEO_META_START-->
    <title>${escapeHtml(page.title)}</title>
    <meta name="description" content="${escapeHtml(page.description)}" />
    <meta name="keywords" content="${escapeHtml(page.keywords)}" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="author" content="SaveVelt" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="SaveVelt" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(page.ogTitle)}" />
    <meta property="og:description" content="${escapeHtml(page.ogDescription)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(page.ogTitle)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(page.ogTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(page.ogDescription)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(page.ogTitle)}" />
    <!--SEO_META_END-->`;

  let html = template.replace(/<!--SEO_META_START-->[\s\S]*?<!--SEO_META_END-->/, metaBlock);
  html = html.replace('<!--SEO_INTEGRATIONS-->', buildIntegrationsHtml());
  html = html.replace('<!--SEO_JSONLD-->', buildJsonLd(page, baseUrl));
  html = html.replace('<!--SEO_SSR_FALLBACK-->', buildSsrFallback(page));

  return html;
}

export function buildSitemapXml(): string {
  const baseUrl = getBaseUrl();
  const today = new Date().toISOString().split('T')[0];

  const urls = [
    ...SERVER_SEO_PAGES.map((p) => ({
      loc: p.slug === '/' ? `${baseUrl}/` : `${baseUrl}${p.slug}`,
      changefreq: p.slug === '/' ? 'daily' : 'weekly',
      priority: p.priority,
    })),
    {
      loc: `${baseUrl}/app`,
      changefreq: 'daily',
      priority: '0.85',
    },
  ];

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export function buildRobotsTxt(): string {
  const baseUrl = getBaseUrl();
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`;
}

export function buildAdsTxt(): string {
  const adsenseId = (process.env.ADSENSE_CLIENT_ID || '').trim();
  if (adsenseId && /^ca-pub-\d+$/i.test(adsenseId)) {
    const pubId = adsenseId.replace(/^ca-/i, '');
    return `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
  }
  return `# SaveVelt ads.txt — set ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX in .env to activate\n`;
}
