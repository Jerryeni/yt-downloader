import React from 'react';

interface ClipvoLogoProps {
  size?: number;
  /** 'badge' renders the obsidian squircle app icon; 'mark' renders just the raw glyph */
  variant?: 'badge' | 'mark';
  className?: string;
}

/**
 * Minimalist geometric Clipvo brand emblem:
 * An open architectural "C" aperture embracing a crisp rounded Play chevron.
 * Pure solid colors, zero gradients, optically balanced from 16px to 512px.
 */
export const ClipvoLogo: React.FC<ClipvoLogoProps> = ({
  size = 32,
  variant = 'badge',
  className = '',
}) => {
  if (variant === 'mark') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M28.5 11.4C26.3 9.4 23.4 8.2 20.2 8.2C13.7 8.2 8.4 13.5 8.4 20C8.4 26.5 13.7 31.8 20.2 31.8C23.4 31.8 26.3 30.6 28.5 28.6"
          stroke="#1ED760"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M18.4 15.6C18.4 14.8 19.3 14.3 20 14.7L27.7 19.1C28.4 19.5 28.4 20.5 27.7 20.9L20 25.3C19.3 25.7 18.4 25.2 18.4 24.4V15.6Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10.5" fill="#090A0D" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="9.75" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" />
      <path
        d="M27.6 12.1C25.6 10.3 23 9.2 20.1 9.2C14.2 9.2 9.4 14 9.4 20C9.4 26 14.2 30.8 20.1 30.8C23 30.8 25.6 29.7 27.6 27.9"
        stroke="#1ED760"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M18.6 16C18.6 15.25 19.4 14.78 20.05 15.16L27 19.16C27.65 19.54 27.65 20.46 27 20.84L20.05 24.84C19.4 25.22 18.6 24.75 18.6 24V16Z"
        fill="#FFFFFF"
      />
    </svg>
  );
};
