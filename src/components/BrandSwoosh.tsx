interface BrandSwooshProps {
  variant?: 'hero-corner' | 'edge-left' | 'edge-right';
  className?: string;
}

/**
 * Decorative red swoosh ribbon inspired by the crescent curve in the Victoria Butcheries emblem.
 * Positioned strictly along corners and page margins, never behind body text.
 */
export function BrandSwoosh({ variant = 'edge-right', className = '' }: BrandSwooshProps) {
  if (variant === 'hero-corner') {
    return (
      <svg
        viewBox="0 0 600 420"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none select-none transition-colors duration-200 ${className}`}
      >
        <path
          d="M610 10 C470 50, 380 140, 320 265 C280 348, 220 398, 120 425 L610 425 Z"
          fill="var(--swoosh-primary)"
        />
        <path
          d="M610 85 C490 120, 415 200, 360 305 C328 366, 275 405, 195 425"
          stroke="var(--swoosh-primary)"
          strokeWidth="18"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === 'edge-left') {
    return (
      <svg
        viewBox="0 0 280 520"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none select-none transition-colors duration-200 ${className}`}
      >
        <path
          d="M-20 18 C125 65, 195 165, 165 295 C140 400, 58 468, -20 505 Z"
          fill="var(--swoosh-secondary)"
        />
        <path
          d="M-12 72 C108 115, 155 198, 125 305 C104 382, 46 438, -12 470"
          stroke="var(--swoosh-primary)"
          strokeWidth="16"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 280 520"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none transition-colors duration-200 ${className}`}
    >
      <path
        d="M300 18 C155 65, 85 165, 115 295 C140 400, 222 468, 300 505 Z"
        fill="var(--swoosh-secondary)"
      />
      <path
        d="M292 72 C172 115, 125 198, 155 305 C176 382, 234 438, 292 470"
        stroke="var(--swoosh-primary)"
        strokeWidth="16"
        strokeLinecap="round"
      />
    </svg>
  );
}
