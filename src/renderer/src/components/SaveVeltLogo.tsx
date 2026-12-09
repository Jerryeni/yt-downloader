import React from 'react';

interface SaveVeltLogoProps {
  size?: number;
  variant?: 'badge' | 'mark';
  className?: string;
}

/**
 * Minimalist geometric SaveVelt emblem:
 * Pure white downward save stem descending into a luminous Emerald 'V' vault cradle
 * resting above a clean dock bar. Zero gradients, razor-sharp from 16px to 512px.
 */
export const SaveVeltLogo: React.FC<SaveVeltLogoProps> = ({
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
        <path d="M20 9.5V19" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round" />
        <path
          d="M11.2 14.5L20 24.4L28.8 14.5"
          stroke="#1ED760"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M12.6 29.8H27.4" stroke="currentColor" strokeWidth="2.9" strokeLinecap="round" />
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
      <path d="M20 9.8V19" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M11.2 14.4L20 24.3L28.8 14.4"
        stroke="#1ED760"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M12.6 29.6H27.4" stroke="#FFFFFF" strokeOpacity="0.92" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
};
