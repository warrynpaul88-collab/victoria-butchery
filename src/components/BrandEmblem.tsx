import { useState } from 'react';

export const BRAND_EMBLEM_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_1.07.19_PM_9d4e737a.jpeg';

export type BrandEmblemVariant = 'header' | 'hero' | 'footer' | 'badge' | 'compact';

interface BrandEmblemProps {
  variant?: BrandEmblemVariant;
  lazy?: boolean;
  glow?: boolean;
  shimmer?: boolean;
  fadeIn?: boolean;
  className?: string;
}

const VARIANT_CONFIG: Record<
  BrandEmblemVariant,
  {
    dimensions: number;
    frameClass: string;
    paddingClass: string;
  }
> = {
  header: {
    dimensions: 68,
    frameClass: 'w-12 h-12 sm:w-[60px] sm:h-[60px] md:w-[68px] md:h-[68px] border-2',
    paddingClass: 'p-0.5',
  },
  hero: {
    dimensions: 280,
    frameClass: 'w-20 h-20 sm:w-28 sm:h-28 lg:w-64 lg:h-64 xl:w-72 xl:h-72 border-2',
    paddingClass: 'p-1 lg:p-2',
  },
  footer: {
    dimensions: 88,
    frameClass: 'w-16 h-16 sm:w-20 sm:h-20 border-[1.5px]',
    paddingClass: 'p-1',
  },
  badge: {
    dimensions: 64,
    frameClass: 'w-12 h-12 sm:w-14 sm:h-14 border-[1.5px]',
    paddingClass: 'p-0.5',
  },
  compact: {
    dimensions: 44,
    frameClass: 'w-9 h-9 sm:w-10 sm:h-10 border',
    paddingClass: 'p-0.5',
  },
};

export function BrandEmblem({
  variant = 'badge',
  lazy = false,
  glow = false,
  shimmer = false,
  fadeIn = false,
  className = '',
}: BrandEmblemProps) {
  const [imgError, setImgError] = useState(false);
  const config = VARIANT_CONFIG[variant];

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full ${
        fadeIn ? 'hero-emblem-fade' : ''
      } ${className}`}
    >
      {glow && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 sm:-inset-5 rounded-full bg-[radial-gradient(circle,rgba(227,199,122,0.38)_0%,rgba(201,162,75,0.14)_48%,transparent_72%)] blur-md"
        />
      )}
      {shimmer && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-r from-[var(--brand-gold)] via-[var(--brand-gold-light)] to-[var(--brand-gold)] opacity-50 blur-xs animate-gold-shimmer"
        />
      )}
      <span
        className={`relative inline-flex items-center justify-center rounded-full overflow-hidden bg-[var(--brand-cream)] border-[var(--brand-gold)] ring-1 ring-[var(--brand-gold-light)]/55 shadow-[0_6px_20px_-6px_rgba(22,18,18,0.45)] ${config.frameClass} ${config.paddingClass}`}
      >
        {imgError ? (
          <span className="font-display font-bold text-[var(--brand-primary)] text-xs sm:text-sm tracking-tight select-none">
            VB
          </span>
        ) : (
          <img
            src={BRAND_EMBLEM_SRC}
            alt="Victoria Butcheries Limited logo"
            width={config.dimensions}
            height={config.dimensions}
            loading={lazy ? 'lazy' : 'eager'}
            decoding="async"
            onError={() => setImgError(true)}
            className="w-full h-full rounded-full object-contain mix-blend-multiply select-none"
          />
        )}
      </span>
    </span>
  );
}
