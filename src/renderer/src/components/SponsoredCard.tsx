import React from 'react';
import { Sparkles, ArrowUpRight, Crown } from 'lucide-react';
import { triggerHaptic } from '../services/nativeBridge';

interface SponsoredCardProps {
  variant?: 'inline' | 'compact';
  slotId?: string;
  onOpenPricing?: () => void;
}

const SPONSOR_SLOTS = [
  {
    id: 'creator-pro',
    eyebrow: 'SPONSORED · CREATOR SUITE',
    title: 'Remove Ads & Unlock 4K Ultra HD + Unlimited Playlist ZIPs',
    subtitle: 'One sleek workspace for creators, students & offline media lovers. Cancel anytime.',
    cta: 'View Pro',
  },
  {
    id: 'desktop-bundle',
    eyebrow: 'SPONSORED · DESKTOP EDITION',
    title: 'Download 4K & FLAC Locally at 50 MB/s on Mac & Windows',
    subtitle: 'Zero server limits, native Finder & Explorer integration, lifetime license available.',
    cta: 'Get Desktop',
  },
];

/**
 * Tasteful, Apple/Spotify-styled short sponsored placement.
 * Designed to blend cleanly into the card rhythm with zero popups or fake buttons,
 * and easy to connect to direct sponsorships or an ad network later.
 */
export const SponsoredCard: React.FC<SponsoredCardProps> = ({
  variant = 'inline',
  slotId = 'creator-pro',
  onOpenPricing,
}) => {
  const slot = SPONSOR_SLOTS.find((s) => s.id === slotId) || SPONSOR_SLOTS[0];

  if (variant === 'compact') {
    return (
      <div
        className="sponsored-compact"
        onClick={() => {
          triggerHaptic('light');
          onOpenPricing?.();
        }}
        role="button"
        tabIndex={0}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span className="ad-pill-badge">AD</span>
          <span
            style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Go <strong style={{ color: 'var(--text-primary)' }}>SaveVelt Pro</strong> for ad-free 4K &amp; unlimited clips
          </span>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
          <Crown size={12} />
          <span>Upgrade</span>
        </span>
      </div>
    );
  }

  return (
    <aside className="sponsored-inline-card" aria-label="Sponsored placement">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
        <div className="sponsored-icon-box">
          <Sparkles size={18} color="var(--accent)" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
            <span className="ad-pill-badge">SPONSORED</span>
            <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              {slot.eyebrow.replace('SPONSORED · ', '')}
            </span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
            {slot.title}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
            {slot.subtitle}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn-ghost-pill"
        style={{ flexShrink: 0, borderColor: 'var(--accent)', color: 'var(--accent)' }}
        onClick={() => {
          triggerHaptic('light');
          onOpenPricing?.();
        }}
      >
        <span>{slot.cta}</span>
        <ArrowUpRight size={14} />
      </button>
    </aside>
  );
};
