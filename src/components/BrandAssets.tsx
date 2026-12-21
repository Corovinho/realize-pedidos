import React from 'react';

export interface RealizeBadgeLogoProps {
  size?: number;
  className?: string;
}

/**
 * Circular crimson badge (#D60008) with thin white perimeter ring
 * and segmented geometric "R" monogram matching Realize's official emblem.
 */
export const RealizeBadgeLogo: React.FC<RealizeBadgeLogoProps> = ({
  size = 36,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label="Emblema Realize Comunicação Visual"
      role="img"
    >
      {/* Crimson ACM Badge Base */}
      <circle cx="50" cy="50" r="49" fill="#D60008" />
      {/* Crisp Thin White Inner Ring */}
      <circle
        cx="50"
        cy="50"
        r="42.5"
        stroke="#FFFFFF"
        strokeWidth="2.8"
      />
      {/* Segmented Architectural White "R" Monogram */}
      <rect x="32.5" y="25" width="7.2" height="50" fill="#FFFFFF" />
      <path
        d="M43.5 25H55.5C64.2 25 69.5 30.2 69.5 38.5C69.5 45.4 65.4 50.2 58.6 51.6L70 75H61.8L51.2 52.4H43.5V45.4H54.8C59.4 45.4 62.1 42.8 62.1 38.5C62.1 34.2 59.4 31.8 54.8 31.8H43.5V25Z"
        fill="#FFFFFF"
      />
    </svg>
  );
};

export interface RealizeWordmarkProps {
  theme?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  className?: string;
}

const WORDMARK_WIDTHS: Record<NonNullable<RealizeWordmarkProps['size']>, number> = {
  sm: 112,
  md: 142,
  lg: 188,
  xl: 236,
};

/**
 * Vector wordmark REALIZE where 'A' is an open apex chevron (Λ)
 * with a parallel-sloped solid upward triangle (▲) nested inside its base,
 * paired with wide-tracked COMUNICAÇÃO VISUAL subtitle.
 */
export const RealizeWordmark: React.FC<RealizeWordmarkProps> = ({
  theme = 'dark',
  size = 'md',
  showSubtitle = true,
  className = '',
}) => {
  const widthPx = WORDMARK_WIDTHS[size] || WORDMARK_WIDTHS.md;
  const viewBoxHeight = showSubtitle ? 72 : 50;
  const heightPx = Math.round((widthPx * viewBoxHeight) / 289);

  const letterFill = theme === 'dark' ? '#FFFFFF' : '#141416';
  const apexTriangleFill = theme === 'dark' ? '#FFFFFF' : '#D60008';
  const subtitleFill = theme === 'dark' ? '#E4E4E7' : '#52525B';

  return (
    <svg
      width={widthPx}
      height={heightPx}
      viewBox={`0 0 289 ${viewBoxHeight}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label="REALIZE Comunicação Visual"
      role="img"
    >
      {/* R */}
      <path
        d="M8 4H25.2C34.2 4 39.8 9.1 39.8 17.2C39.8 23.6 36.1 28.2 29.7 29.7L40.8 46H32.7L22.5 30.4H14.8V46H8V4ZM14.8 10.5V24.1H24.6C29.7 24.1 32.8 21.6 32.8 17.2C32.8 12.9 29.7 10.5 24.6 10.5H14.8Z"
        fill={letterFill}
      />

      {/* E */}
      <path
        d="M52 4H81V10.6H58.8V21.7H77.5V28.3H58.8V39.4H81V46H52V4Z"
        fill={letterFill}
      />

      {/* A — Open Chevron Apex (Λ) + Parallel Solid Nested Triangle (▲) */}
      <path
        d="M113 3.4L135.2 46H127.5L113 17.2L98.5 46H90.8L113 3.4Z"
        fill={letterFill}
      />
      <polygon
        points="113,28.4 121.8,46 104.2,46"
        fill={apexTriangleFill}
      />

      {/* L */}
      <path
        d="M147 4H153.8V39.4H175.5V46H147V4Z"
        fill={letterFill}
      />

      {/* I */}
      <rect x="187" y="4" width="6.8" height="42" fill={letterFill} />

      {/* Z */}
      <path
        d="M206 4H240V10.2L215.4 39.4H240V46H206V39.8L230.6 10.6H206V4Z"
        fill={letterFill}
      />

      {/* E */}
      <path
        d="M252 4H281V10.6H258.8V21.7H277.5V28.3H258.8V39.4H281V46H252V4Z"
        fill={letterFill}
      />

      {/* Wide-tracked COMUNICAÇÃO VISUAL subtitle */}
      {showSubtitle && (
        <text
          x="145"
          y="65.5"
          fill={subtitleFill}
          fontFamily="'Archivo', 'IBM Plex Sans', sans-serif"
          fontSize="11.2"
          fontWeight="600"
          letterSpacing="4.1"
          textAnchor="middle"
        >
          COMUNICAÇÃO VISUAL
        </text>
      )}
    </svg>
  );
};

export interface RealizeHeaderLockupProps {
  theme?: 'dark' | 'light';
  compact?: boolean;
  className?: string;
}

/**
 * Combined Horizontal Lockup: Circular Badge Emblem + REALIZE Vector Wordmark.
 */
export const RealizeHeaderLockup: React.FC<RealizeHeaderLockupProps> = ({
  theme = 'dark',
  compact = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <RealizeBadgeLogo size={compact ? 30 : 38} />
      <RealizeWordmark
        theme={theme}
        size={compact ? 'sm' : 'md'}
        showSubtitle={!compact}
      />
    </div>
  );
};
