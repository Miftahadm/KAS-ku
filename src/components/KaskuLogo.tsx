import type { AccentColorToken } from '../types/finance';

interface KaskuLogoProps {
  size?: number;
  accentColor?: AccentColorToken;
  className?: string;
}

const ACCENT_HEX: Record<AccentColorToken, { bg: string; secondary: string }> = {
  emerald: { bg: '#059669', secondary: '#D1FAE5' },
  indigo: { bg: '#4F46E5', secondary: '#E0E7FF' },
  teal: { bg: '#0D9488', secondary: '#CCFBF1' },
  amber: { bg: '#D97706', secondary: '#FEF3C7' },
};

export function KaskuLogo({
  size = 32,
  accentColor = 'emerald',
  className = '',
}: KaskuLogoProps) {
  const palette = ACCENT_HEX[accentColor] ?? ACCENT_HEX.emerald;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="64" height="64" rx="16" fill={palette.bg} />
      <rect
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="12.5"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      {/* Ledger spine (vertical stroke of K) */}
      <path
        d="M20 17V47"
        stroke="#FFFFFF"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Upper cashflow growth arrow stroke of K */}
      <path
        d="M26 32L43 18"
        stroke="#FFFFFF"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34 17.5H43.5V27"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Lower ledger fold stroke of K */}
      <path
        d="M27.5 32.5L44 46.5"
        stroke={palette.secondary}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Vault / coin indicator */}
      <circle cx="45.5" cy="33" r="3.5" fill={palette.secondary} />
    </svg>
  );
}
