import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Play,
  Scissors,
  Download,
  Archive,
  Film,
  Music2,
  Smartphone,
  Laptop,
  Monitor,
  Check,
  Crown,
  Sun,
  Moon,
  X,
  Share,
  WifiOff,
  Radio,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { FEATURED_PLATFORMS } from '../../../shared/platforms';
import { SEO_PAGES, getSeoPageForPath } from '../../../shared/seo';
import { triggerHaptic } from '../services/nativeBridge';
import { SaveVeltLogo } from './SaveVeltLogo';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLaunchApp: () => void;
  initialSection?: 'top' | 'download' | 'pricing';
}

type LegalDocKey = 'terms' | 'privacy' | 'fairuse' | 'dmca';

const LEGAL_CONTENT: Record<LegalDocKey, { title: string; body: string[] }> = {
  terms: {
    title: 'Terms of Service',
    body: [
      'SaveVelt provides personal media organization, format conversion, clip trimming, live stream playback, and offline vault software.',
      'You agree to use SaveVelt solely for content you own, content licensed under Creative Commons or public domain, or content you have explicit permission to save under applicable fair-use laws.',
      'SaveVelt does not bypass DRM or access paywalled streaming platforms. Pro subscriptions can be cancelled at any time.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    body: [
      'We never sell your browsing history, media library, or personal information.',
      'Temporary cloud processing files are automatically deleted within 45 minutes. Your Offline Vault lives locally on your own device.',
      'Payments are handled by PCI-compliant payment partners; raw card details never touch our servers.',
    ],
  },
  fairuse: {
    title: 'Fair Use & Owned-Content Policy',
    body: [
      'SaveVelt is built for creators backing up their own content, editors trimming licensed clips, students archiving open lectures for offline study, and listeners saving Creative Commons media.',
      'Users are responsible for ensuring they hold the rights to archive or convert any media processed.',
    ],
  },
  dmca: {
    title: 'DMCA Takedown Policy',
    body: [
      'SaveVelt respects intellectual property rights globally and responds promptly to valid DMCA takedown requests.',
      'Rights holders may request permanent URL or domain blocklisting by emailing legal@savevelt.com with the copyrighted work details and exact URL(s). Verified requests are processed within 24–48 hours.',
    ],
  },
};

const WAVEFORM_BARS = [
  24, 42, 30, 58, 76, 46, 88, 66, 94, 52, 74, 86, 60, 92, 78, 48, 84, 70, 56, 40, 68, 50, 34, 44,
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onLaunchApp,
  initialSection = 'top',
}) => {
  const [scene, setScene] = useState<0 | 1 | 2>(0);
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly');
  const [legalDoc, setLegalDoc] = useState<LegalDocKey | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<{ name: string; price: string } | null>(null);
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const seoPage = getSeoPageForPath(currentPath);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.title = seoPage.title;
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [seoPage.title]);

  const handleNavigateSeo = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', slug);
      setCurrentPath(slug);
      setOpenFaq(0);
      rootRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const apkUrl =
    (import.meta as any).env?.VITE_ANDROID_APK_URL ||
    'https://github.com/Jerryeni/yt-downloader/releases/latest';
  const macArmUrl =
    'https://github.com/Jerryeni/yt-downloader/releases/download/v1.0.7/NovaDownloader-1.0.7-mac-arm64.dmg';
  const macIntelUrl =
    'https://github.com/Jerryeni/yt-downloader/releases/download/v1.0.7/NovaDownloader-1.0.7-mac-x64.dmg';
  const winSetupUrl =
    'https://github.com/Jerryeni/yt-downloader/releases/download/v1.0.7/NovaDownloader-Setup-1.0.7-x64.exe';

  // Smooth auto-cycle through the 3 live animated hardware scenes
  useEffect(() => {
    const timer = setInterval(() => {
      setScene((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    }, 4200);
    return () => clearInterval(timer);
  }, []);

  // Scroll-triggered Apple spring reveal observer
  useEffect(() => {
    const container = rootRef.current;
    if (!container) return;
    const nodes = container.querySelectorAll<HTMLElement>('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { root: container, threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (initialSection === 'download' || initialSection === 'pricing') {
      const el = document.getElementById(initialSection);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [initialSection]);

  const marqueeItems = [...FEATURED_PLATFORMS, ...FEATURED_PLATFORMS];

  return (
    <div className="landing-root" ref={rootRef}>
      {/* Minimal Frosted Top Navigation */}
      <header className="ed-nav">
        <div className="ed-nav-inner">
          <a href="#top" className="ed-brand" onClick={(e) => { e.preventDefault(); rootRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <SaveVeltLogo size={32} />
            <span className="ed-brand-name">SaveVelt</span>
          </a>

          <nav className="ed-nav-links">
            <a href="#craft">Features</a>
            <a href="#download">Apps</a>
            <a href="#pricing">Pricing</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="circle-icon-btn"
              style={{ width: '36px', height: '36px' }}
              onClick={() => {
                triggerHaptic('light');
                onToggleTheme();
              }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={15} color="#fbbf24" /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="ed-cta-sm"
              onClick={() => {
                triggerHaptic('medium');
                onLaunchApp();
              }}
            >
              <span>Open App</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      <main className="ed-main" id="top">
        {/* ============================================================
            EDITORIAL HERO — Tight Copy + Above-The-Fold Live Device Stage
           ============================================================ */}
        <section className="ed-hero">
          <div className="ed-hero-copy">
            <h1 className="ed-hero-title">
              {seoPage.h1Line1} {seoPage.h1Line2}
              <span className="ed-hero-title-muted"> {seoPage.h1Accent}</span>
            </h1>

            <p className="ed-hero-sub">{seoPage.heroSubhead}</p>

            <div className="ed-hero-actions">
              <button
                type="button"
                className="ed-cta-primary"
                onClick={() => {
                  triggerHaptic('success');
                  onLaunchApp();
                }}
              >
                <Play size={15} fill="currentColor" />
                <span>Try Free Now</span>
              </button>

              <a href="#download" className="ed-cta-secondary">
                <Download size={15} />
                <span>Get the App</span>
              </a>
            </div>
          </div>

          {/* LIVE ANIMATED TITANIUM DEVICE SHOWCASE (Always Deep OLED Inside — Pure Apple Contrast!) */}
          <div className="ed-stage-wrap">
            <div className="ed-device-shell">
              {/* Dynamic Island Animated Pill */}
              <div className={`ed-island scene-${scene}`}>
                <span className="ed-island-dot" />
                <span className="ed-island-text">
                  {scene === 0 ? '4K MP4 · 48.6 MB/s' : scene === 1 ? 'Clip Cut · 00:15–00:45' : 'Offline Vault · Playing'}
                </span>
              </div>

              {/* Screen Viewport */}
              <div className="ed-device-screen">
                {/* SCENE 0: 4K CINEMA DOWNLOAD + LIVE PROGRESS RING */}
                {scene === 0 && (
                  <div className="ed-scene ed-scene-enter" key="scene-0">
                    {/* Bespoke Vector Cinema Artwork */}
                    <div className="ed-cinema-poster">
                      <svg viewBox="0 0 320 156" className="ed-poster-svg" aria-hidden="true">
                        <rect width="320" height="156" fill="#0d0f14" />
                        {/* Architectural light beams (solid subtle geometric shapes, no messy blobs) */}
                        <polygon points="0,156 125,0 185,0 60,156" fill="#1ed760" fillOpacity="0.09" />
                        <polygon points="190,156 270,0 320,0 245,156" fill="#ffffff" fillOpacity="0.04" />
                        <circle cx="242" cy="74" r="46" stroke="#1ed760" strokeOpacity="0.3" strokeWidth="1.2" fill="none" />
                        <circle cx="242" cy="74" r="28" fill="#1ed760" fillOpacity="0.16" />
                        <path d="M236 63L254 74L236 85V63Z" fill="#1ed760" />
                        <rect x="16" y="18" width="54" height="20" rx="10" fill="#1ed760" />
                        <text x="43" y="31.5" textAnchor="middle" fill="#041209" fontSize="9.5" fontWeight="800" fontFamily="monospace">4K HDR</text>
                        <rect x="16" y="106" width="142" height="10" rx="5" fill="#ffffff" fillOpacity="0.88" />
                        <rect x="16" y="123" width="92" height="7" rx="3.5" fill="#ffffff" fillOpacity="0.34" />
                      </svg>

                      {/* Animated Equalizer Overlay */}
                      <div className="ed-eq-bars" aria-hidden="true">
                        <span /><span /><span /><span />
                      </div>
                    </div>

                    {/* Live Download Transfer Card with Sweeping Progress Ring */}
                    <div className="ed-transfer-row">
                      <div className="ed-ring-box">
                        <svg viewBox="0 0 44 44" className="ed-ring-svg">
                          <circle cx="22" cy="22" r="18" className="ed-ring-track" />
                          <circle cx="22" cy="22" r="18" className="ed-ring-fill" />
                        </svg>
                        <Download size={14} color="#1ed760" className="ed-ring-icon" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="ed-dark-title">Midnight Session · Official 4K</div>
                        <div className="ed-dark-meta">
                          <span style={{ color: '#1ed760', fontWeight: 700 }}>48.6 MB/s</span>
                          <span>·</span>
                          <span>MP4 + Cover Art</span>
                        </div>
                      </div>
                      <span className="ed-dark-pill">2160p</span>
                    </div>

                    {/* Clean Format Selector Row */}
                    <div className="ed-format-strip">
                      <span className="ed-fmt active">4K</span>
                      <span className="ed-fmt">1080p</span>
                      <span className="ed-fmt">320k MP3</span>
                      <span className="ed-fmt">FLAC</span>
                    </div>
                  </div>
                )}

                {/* SCENE 1: LIVE FRAME-ACCURATE CLIP TRIMMER */}
                {scene === 1 && (
                  <div className="ed-scene ed-scene-enter" key="scene-1">
                    <div className="ed-scene-head-row">
                      <span className="ed-scene-chip">
                        <Scissors size={11} />
                        <span>Clip Trimmer</span>
                      </span>
                      <span className="ed-mono-dim">02:14:08 → 00:30</span>
                    </div>

                    {/* Animated Waveform + Moving Playhead + Trim Selection */}
                    <div className="ed-trim-stage">
                      <div className="ed-waveform">
                        {WAVEFORM_BARS.map((h, idx) => {
                          const inRange = idx >= 5 && idx <= 16;
                          return (
                            <span
                              key={idx}
                              className={`ed-wave-bar ${inRange ? 'in-range' : ''}`}
                              style={{ height: `${h}%`, animationDelay: `${idx * 45}ms` }}
                            />
                          );
                        })}
                        <div className="ed-trim-window">
                          <span className="ed-trim-handle left" />
                          <span className="ed-trim-playhead" />
                          <span className="ed-trim-handle right" />
                        </div>
                      </div>

                      <div className="ed-trim-times">
                        <span>00:15</span>
                        <span style={{ color: '#1ed760', fontWeight: 700 }}>30s Exact Cut</span>
                        <span>00:45</span>
                      </div>
                    </div>

                    <div className="ed-transfer-row">
                      <div style={{ flex: 1 }}>
                        <div className="ed-dark-title">Saved 92% storage instantly</div>
                        <div className="ed-dark-meta">
                          <span style={{ textDecoration: 'line-through', opacity: 0.55 }}>148 MB</span>
                          <span>→</span>
                          <span style={{ color: '#1ed760', fontWeight: 700 }}>11.4 MB Ready</span>
                        </div>
                      </div>
                      <span className="ed-dark-pill solid">Cut MP4</span>
                    </div>
                  </div>
                )}

                {/* SCENE 2: OFFLINE VAULT & SPOTIFY MINI-PLAYER */}
                {scene === 2 && (
                  <div className="ed-scene ed-scene-enter" key="scene-2">
                    <div className="ed-scene-head-row">
                      <span className="ed-scene-chip">
                        <WifiOff size={11} />
                        <span>Offline Vault</span>
                      </span>
                      <span className="ed-mono-dim">Airplane Mode Ready</span>
                    </div>

                    <div className="ed-vault-list">
                      {[
                        { tag: '4K', title: 'Action Cinema · Full Movie', sub: '1h 54m · Offline MP4', active: true },
                        { tag: 'MP3', title: 'Afrobeats 2026 Studio Mix', sub: '320kbps · Cover Art', active: false },
                        { tag: 'ZIP', title: 'Study Playlist (24 Tracks)', sub: 'Numbered Archive', active: false },
                      ].map((row) => (
                        <div key={row.title} className={`ed-vault-item ${row.active ? 'active' : ''}`}>
                          <span className="ed-vault-badge">{row.tag}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="ed-dark-title">{row.title}</div>
                            <div className="ed-dark-meta">{row.sub}</div>
                          </div>
                          {row.active && (
                            <div className="ed-eq-mini" aria-hidden="true">
                              <span /><span /><span />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Mini Player Bar inside device */}
                    <div className="ed-device-mini">
                      <div className="ed-device-mini-dot">
                        <Play size={11} fill="#041209" color="#041209" style={{ marginLeft: '1px' }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="ed-dark-title" style={{ fontSize: '11.5px' }}>Playing Offline · Zero Data</div>
                      </div>
                      <span className="ed-mono-dim" style={{ color: '#1ed760' }}>01:14</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Tactile Scene Switcher Inside Bezel Bottom */}
              <div className="ed-scene-tabs">
                {[
                  { id: 0 as const, label: '4K Save' },
                  { id: 1 as const, label: 'Clip Cut' },
                  { id: 2 as const, label: 'Offline Vault' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`ed-scene-tab ${scene === tab.id ? 'active' : ''}`}
                    onClick={() => {
                      triggerHaptic('light');
                      setScene(tab.id);
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SMOOTH INFINITE PLATFORM MARQUEE
           ============================================================ */}
        <section className="ed-marquee-wrap" aria-label="Supported platforms" data-reveal>
          <div className="ed-marquee-track">
            {marqueeItems.map((p, idx) => (
              <div key={`${p.id}-${idx}`} className="ed-marquee-pill">
                <span className="platform-dot" style={{ backgroundColor: p.color }} />
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================
            VISUAL BENTO SHOWCASE — Show, Don't Tell (Zero Wordy Fluff!)
           ============================================================ */}
        <section id="craft" className="ed-section" data-reveal>
          <div className="ed-section-head">
            <span className="ed-kicker">ENGINEERED FOR SPEED</span>
            <h2>Built like a native studio.</h2>
          </div>

          <div className="ed-bento">
            {/* Bento 1: Clip Trimmer Visual */}
            <div className="ed-bento-card span-2">
              <div className="ed-bento-visual">
                <div className="ed-mini-trim">
                  <div className="ed-mini-wave">
                    {[28, 60, 44, 88, 74, 96, 62, 84, 52, 72, 40, 58, 32, 48].map((h, i) => (
                      <span key={i} className={i >= 3 && i <= 9 ? 'lit' : ''} style={{ height: `${h}%` }} />
                    ))}
                  </div>
                  <div className="ed-mini-cut-badge">
                    <Scissors size={12} />
                    <span>00:15 — 00:45</span>
                  </div>
                </div>
              </div>
              <div className="ed-bento-copy">
                <h3>Cut the exact moment.</h3>
                <p>Trim 15 seconds from a 2-hour video or podcast before it downloads.</p>
              </div>
            </div>

            {/* Bento 2: Studio Audio Visual */}
            <div className="ed-bento-card">
              <div className="ed-bento-visual center">
                <div className="ed-audio-disc">
                  <div className="ed-eq-bars large" aria-hidden="true">
                    <span /><span /><span /><span /><span />
                  </div>
                </div>
              </div>
              <div className="ed-bento-copy">
                <h3>320k MP3 &amp; FLAC.</h3>
                <p>Lossless audio with album art embedded automatically.</p>
              </div>
            </div>

            {/* Bento 3: Movies & Music Discovery */}
            <div className="ed-bento-card">
              <div className="ed-bento-visual center">
                <div className="ed-genre-stack">
                  <span className="ed-g-tag"><Film size={12} /> Movies</span>
                  <span className="ed-g-tag lit"><Music2 size={12} /> Afrobeats</span>
                  <span className="ed-g-tag"><Radio size={12} /> Live</span>
                </div>
              </div>
              <div className="ed-bento-copy">
                <h3>Search. Stream. Save.</h3>
                <p>Full movies, music genres, and live streams in one sleek feed.</p>
              </div>
            </div>

            {/* Bento 4: Batch Playlist to ZIP */}
            <div className="ed-bento-card span-2">
              <div className="ed-bento-visual">
                <div className="ed-zip-visual">
                  <div className="ed-zip-files">
                    <span>01. Track.mp3</span>
                    <span>02. Track.mp3</span>
                    <span>03. Track.mp3</span>
                  </div>
                  <ArrowRight size={18} color="var(--accent)" />
                  <div className="ed-zip-box">
                    <Archive size={18} color="#041209" />
                    <span>Playlist.zip</span>
                  </div>
                </div>
              </div>
              <div className="ed-bento-copy">
                <h3>Entire playlists in one ZIP.</h3>
                <p>Clean numbered titles packaged automatically for iPhone, Android &amp; Desktop.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            ALL DOWNLOAD CHANNELS HUB (iPhone, Android, Mac, Windows)
           ============================================================ */}
        <section id="download" className="ed-section" data-reveal>
          <div className="ed-section-head">
            <span className="ed-kicker">ALL PLATFORMS</span>
            <h2>Every device. One download hub.</h2>
          </div>

          <div className="ed-channels">
            {/* iPhone */}
            <div className="ed-channel">
              <div className="ed-channel-top">
                <span className="ed-channel-icon"><Smartphone size={20} /></span>
                <span className="ed-channel-tag">iOS PWA</span>
              </div>
              <h3>iPhone &amp; iPad</h3>
              <p>Full-screen Safari app with Offline Vault &amp; Share to Photos.</p>
              <div className="ed-channel-btns">
                <button type="button" className="ed-cta-primary full" onClick={onLaunchApp}>
                  <span>Open on iPhone</span>
                  <ArrowRight size={14} />
                </button>
                <button type="button" className="ed-link-btn" onClick={() => setShowIosGuide((v) => !v)}>
                  <Share size={12} />
                  <span>{showIosGuide ? 'Hide steps' : 'Add to Home Screen guide'}</span>
                </button>
                {showIosGuide && (
                  <div className="ed-ios-steps">
                    1. Open in Safari → 2. Tap <strong>Share</strong> → 3. Tap <strong>Add to Home Screen</strong>.
                  </div>
                )}
              </div>
            </div>

            {/* Android APK */}
            <div className="ed-channel highlight">
              <div className="ed-channel-top">
                <span className="ed-channel-icon lit"><Smartphone size={20} /></span>
                <span className="ed-channel-tag lit">Android APK</span>
              </div>
              <h3>Android App</h3>
              <p>Direct storage saving, native haptics &amp; Share Sheet.</p>
              <div className="ed-channel-btns">
                <a href={apkUrl} target="_blank" rel="noopener noreferrer" className="ed-cta-primary full">
                  <Download size={14} />
                  <span>Download APK</span>
                </a>
                <button type="button" className="ed-link-btn" onClick={onLaunchApp}>
                  <span>Or open Chrome Web App</span>
                </button>
              </div>
            </div>

            {/* macOS */}
            <div className="ed-channel">
              <div className="ed-channel-top">
                <span className="ed-channel-icon"><Laptop size={20} /></span>
                <span className="ed-channel-tag">M1–M4 / Intel</span>
              </div>
              <h3>macOS</h3>
              <p>Local 50 MB/s multi-threaded engine &amp; Finder ZIP.</p>
              <div className="ed-channel-btns">
                <a href={macArmUrl} className="ed-cta-secondary full">
                  <Download size={14} />
                  <span>Apple Silicon (.dmg)</span>
                </a>
                <a href={macIntelUrl} className="ed-link-btn">
                  <span>Intel Mac (.dmg)</span>
                </a>
              </div>
            </div>

            {/* Windows */}
            <div className="ed-channel">
              <div className="ed-channel-top">
                <span className="ed-channel-icon"><Monitor size={20} /></span>
                <span className="ed-channel-tag">Win 10 / 11</span>
              </div>
              <h3>Windows</h3>
              <p>Fast 64-bit setup with built-in FFmpeg converter.</p>
              <div className="ed-channel-btns">
                <a href={winSetupUrl} className="ed-cta-secondary full">
                  <Download size={14} />
                  <span>Windows Setup (.exe)</span>
                </a>
                <button type="button" className="ed-link-btn" onClick={onLaunchApp}>
                  <span>Use in browser</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            PRICING — High Contrast, Zero Gradients, Instant Clarity
           ============================================================ */}
        <section id="pricing" className="ed-section" data-reveal>
          <div className="ed-section-head">
            <span className="ed-kicker">PRICING</span>
            <h2>Start free. Go Pro when ready.</h2>
            <div className="segmented-nav" style={{ marginTop: '10px' }}>
              <button
                type="button"
                className={`segmented-btn ${billing === 'monthly' ? 'active' : ''}`}
                onClick={() => setBilling('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`segmented-btn ${billing === 'yearly' ? 'active' : ''}`}
                onClick={() => setBilling('yearly')}
              >
                Yearly · -40%
              </button>
            </div>
          </div>

          <div className="ed-pricing-grid">
            <div className="ed-price-card">
              <div>
                <div className="ed-price-tier">Free</div>
                <div className="ed-price-num">$0<span>/forever</span></div>
              </div>
              <ul className="ed-price-list">
                <li><Check size={14} color="var(--accent)" /> 1080p HD MP4 &amp; MP3</li>
                <li><Check size={14} color="var(--accent)" /> Smart Search &amp; Live Player</li>
                <li><Check size={14} color="var(--accent)" /> Offline Vault playback</li>
                <li><Check size={14} color="var(--accent)" /> Neat short sponsored cards</li>
              </ul>
              <button type="button" className="ed-cta-secondary full" onClick={onLaunchApp}>
                Start Free
              </button>
            </div>

            <div className="ed-price-card pro-solid">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="ed-price-tier" style={{ color: '#1ed760', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Crown size={14} /> Pro Pass
                  </span>
                  <span className="ed-pro-badge">POPULAR</span>
                </div>
                <div className="ed-price-num" style={{ color: '#ffffff' }}>
                  {billing === 'yearly' ? '$3.99' : '$6.99'}
                  <span style={{ color: '#9ba1b0' }}>/mo</span>
                </div>
              </div>
              <ul className="ed-price-list dark">
                <li><Check size={14} color="#1ed760" /> Zero ads across web &amp; mobile</li>
                <li><Check size={14} color="#1ed760" /> 4K / 8K &amp; Watermark-free HD</li>
                <li><Check size={14} color="#1ed760" /> Exact Clip Trimmer &amp; FLAC</li>
                <li><Check size={14} color="#1ed760" /> Unlimited Playlist-to-ZIP</li>
              </ul>
              <button
                type="button"
                className="ed-cta-pro full"
                onClick={() =>
                  setCheckoutPlan({
                    name: `SaveVelt Pro (${billing === 'yearly' ? 'Yearly' : 'Monthly'})`,
                    price: billing === 'yearly' ? '$47.88 / year' : '$6.99 / month',
                  })
                }
              >
                <span>Unlock Pro</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="ed-price-card">
              <div>
                <div className="ed-price-tier">Desktop Lifetime</div>
                <div className="ed-price-num">$24<span> once</span></div>
              </div>
              <ul className="ed-price-list">
                <li><Check size={14} color="var(--accent)" /> Mac &amp; Windows forever</li>
                <li><Check size={14} color="var(--accent)" /> Local 50 MB/s 4K &amp; FLAC</li>
                <li><Check size={14} color="var(--accent)" /> Zero subscriptions, zero ads</li>
                <li><Check size={14} color="var(--accent)" /> 7-day money-back guarantee</li>
              </ul>
              <button
                type="button"
                className="ed-cta-secondary full"
                onClick={() => setCheckoutPlan({ name: 'Desktop Lifetime License', price: '$24 one-time' })}
              >
                Get Lifetime
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================
            CONCISE FAQ SECTION (Synced 1:1 with JSON-LD FAQPage Schema)
           ============================================================ */}
        <section className="ed-section" id="faq" data-reveal>
          <div className="ed-section-head">
            <span className="ed-kicker">QUESTIONS</span>
            <h2 className="ed-h2">Quick answers.</h2>
          </div>

          <div className="ed-faq-list">
            {seoPage.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.question} className={`ed-faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="ed-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown size={16} className="ed-faq-chevron" />
                  </button>
                  {isOpen && <p className="ed-faq-answer">{faq.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>

        {/* ============================================================
            CLEAN LEGAL, FAIR-USE, CRAWLABLE TOOL LINKS & DMCA FOOTER
           ============================================================ */}
        <footer className="ed-footer">
          <nav className="ed-tool-links" aria-label="SaveVelt Media Tools">
            {SEO_PAGES.filter((p) => p.slug !== '/').map((tool) => (
              <a
                key={tool.slug}
                href={tool.slug}
                className={`ed-tool-pill ${currentPath === tool.slug ? 'active' : ''}`}
                onClick={(e) => handleNavigateSeo(e, tool.slug)}
              >
                {tool.shortLabel}
              </a>
            ))}
          </nav>

          <div className="ed-footer-row">
            <a
              href="/"
              onClick={(e) => handleNavigateSeo(e, '/')}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: 'inherit' }}
            >
              <SaveVeltLogo size={26} />
              <strong style={{ fontSize: '15px', letterSpacing: '-0.02em' }}>SaveVelt</strong>
            </a>

            <div className="ed-footer-links">
              <button type="button" onClick={() => setLegalDoc('terms')}>Terms</button>
              <button type="button" onClick={() => setLegalDoc('privacy')}>Privacy</button>
              <button type="button" onClick={() => setLegalDoc('fairuse')}>Fair Use</button>
              <button type="button" onClick={() => setLegalDoc('dmca')}>DMCA</button>
            </div>
          </div>
          <div className="ed-footer-note">
            © {new Date().getFullYear()} SaveVelt · Creator Clip Studio &amp; Offline Media Vault. Non-DRM fair-use &amp; personal backup software.
          </div>
        </footer>
      </main>

      {/* Legal Policy Sheet */}
      {legalDoc && (
        <div className="sheet-backdrop" onClick={() => setLegalDoc(null)}>
          <div className="apple-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '18px' }}>{LEGAL_CONTENT[legalDoc].title}</h3>
              <button type="button" className="circle-icon-btn" onClick={() => setLegalDoc(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              {LEGAL_CONTENT[legalDoc].body.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <button type="button" className="ed-cta-primary full" onClick={() => setLegalDoc(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Checkout Preview Sheet */}
      {checkoutPlan && (
        <div className="sheet-backdrop" onClick={() => setCheckoutPlan(null)}>
          <div className="apple-sheet" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Crown size={18} color="var(--accent)" />
                <h3 style={{ fontSize: '18px' }}>{checkoutPlan.name}</h3>
              </div>
              <button type="button" className="circle-icon-btn" onClick={() => setCheckoutPlan(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="solid-card" style={{ background: 'var(--bg-subtle)', padding: '14px' }}>
              <div style={{ fontSize: '24px', fontWeight: 800 }}>{checkoutPlan.price}</div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '5px', lineHeight: 1.5 }}>
                Ready to connect Paystack, Flutterwave, Card, Apple Pay, or USDT. All Pro tools are currently unlocked free for your launch preview.
              </p>
            </div>
            <button
              type="button"
              className="ed-cta-primary full"
              onClick={() => {
                setCheckoutPlan(null);
                onLaunchApp();
              }}
            >
              <span>Enter App Now</span>
              <ExternalLink size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
