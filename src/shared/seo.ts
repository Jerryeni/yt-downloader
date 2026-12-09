export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoPageConfig {
  slug: string; // '/' or '/youtube-downloader'
  shortLabel: string; // Footer & nav anchor text
  title: string; // <title> (50-65 chars)
  description: string; // meta description (140-160 chars)
  keywords: string;
  h1Line1: string;
  h1Line2: string;
  h1Accent: string;
  heroSubhead: string;
  ogTitle: string;
  ogDescription: string;
  priority: string; // sitemap.xml priority
  faqs: SeoFaqItem[];
}

export const SITE_URL = 'https://savevelt.com';
export const SITE_NAME = 'SaveVelt';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;
export const LOGO_IMAGE_URL = `${SITE_URL}/icon-512.png`;

export const CORE_FAQS: SeoFaqItem[] = [
  {
    question: 'What platforms does SaveVelt support?',
    answer:
      'SaveVelt supports YouTube, TikTok (watermark-free), Instagram Reels & Stories, Facebook, X (Twitter), Twitch, SoundCloud, Reddit, Vimeo, Pinterest, Dailymotion, Kick, and over 1,000 public media platforms in one clean studio.',
  },
  {
    question: 'Can I save 4K video and 320kbps MP3 or FLAC audio?',
    answer:
      'Yes. SaveVelt preserves original video resolution up to 4K 2160p at 60fps in universal H.264 MP4, and extracts studio-grade 320kbps MP3, M4A, WAV, or lossless FLAC audio.',
  },
  {
    question: 'How does exact clip trimming work on SaveVelt?',
    answer:
      'Paste any link, toggle Exact Clip Trim, enter your Start and End timestamps (or tap a 1-tap 15s, 30s, or 60s preset), and SaveVelt downloads only that exact cut without forcing you to download the entire video.',
  },
  {
    question: 'Does SaveVelt work on iPhone, Android, Mac, and Windows?',
    answer:
      'Yes. Use SaveVelt instantly in Safari or Chrome, install it to your iPhone or Android Home Screen as an Offline PWA, or run our native Android APK and macOS/Windows desktop apps.',
  },
  {
    question: 'Is SaveVelt free and safe to use?',
    answer:
      'SaveVelt is free to start with zero popups, zero redirects, and no account required. Temporary server processing files auto-delete within 45 minutes, and your Offline Vault stays privately on your own device.',
  },
];

export const SEO_PAGES: SeoPageConfig[] = [
  {
    slug: '/',
    shortLabel: 'SaveVelt Home',
    title: 'SaveVelt — 4K Video Downloader, 320k MP3 Converter & Clip Trimmer',
    description:
      'Save 4K videos, extract 320kbps MP3 & FLAC audio, trim exact timestamp clips, and watch offline across YouTube, TikTok, Instagram, Facebook & 1,000+ sites.',
    keywords:
      'SaveVelt, 4K video downloader, YouTube downloader, TikTok watermark free downloader, Instagram reels downloader, MP3 320kbps converter, online video clip trimmer, offline media vault',
    h1Line1: 'Every Video.',
    h1Line2: 'Every Track.',
    h1Accent: 'Yours Offline.',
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
    h1Line1: 'YouTube in 4K.',
    h1Line2: 'MP3 at 320kbps.',
    h1Accent: 'Zero Popups.',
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
    h1Line1: 'TikTok in HD.',
    h1Line2: 'No Watermark.',
    h1Accent: 'Saved Cleanly.',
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
    h1Line1: 'Instagram Reels.',
    h1Line2: 'Crisp 1080p HD.',
    h1Accent: 'Instant Save.',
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
    h1Line1: 'Facebook Videos.',
    h1Line2: 'Full 1080p HD.',
    h1Accent: 'Ready Offline.',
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
    h1Line1: 'X & Twitter.',
    h1Line2: 'HD Videos & GIFs.',
    h1Accent: 'One Tap Save.',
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
    h1Line1: '320kbps MP3.',
    h1Line2: 'Lossless FLAC.',
    h1Accent: 'Studio Sound.',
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
    h1Line1: 'Cut Only The',
    h1Line2: 'Exact Seconds',
    h1Accent: 'You Need.',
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
    h1Line1: 'SoundCloud',
    h1Line2: 'Tracks & Mixes.',
    h1Accent: 'Always Offline.',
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
    h1Line1: 'Twitch Clips',
    h1Line2: '& VOD Cuts.',
    h1Accent: '1080p 60fps.',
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
    h1Line1: 'Reddit Videos.',
    h1Line2: 'Audio Merged.',
    h1Accent: 'Zero Muted Clips.',
    heroSubhead:
      'SaveVelt automatically merges Reddit video and audio tracks into a single shareable HD MP4 file in one tap.',
    ogTitle: 'SaveVelt — Reddit Video Downloader With Sound',
    ogDescription:
      'Download Reddit videos with audio automatically merged into one clean HD MP4 file on any device.',
    priority: '0.8',
    faqs: CORE_FAQS,
  },
];

export function getSeoPageForPath(pathname: string): SeoPageConfig {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return SEO_PAGES.find((p) => p.slug === normalized) || SEO_PAGES[0];
}
