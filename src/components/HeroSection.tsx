import { useEffect, useState } from 'react';
import { ArrowRight, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import { BrandEmblem } from './BrandEmblem';

interface HeroSectionProps {
  onOrderNow: () => void;
}

export function HeroSection({ onOrderNow }: HeroSectionProps) {
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isMobile = window.innerWidth < 768;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isMobile || isTouch || prefersReducedMotion) return;

    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrolled = window.scrollY;
          // Smooth 0.2x parallax scroll rate dampened for silky settling
          if (scrolled < 1200) {
            setParallaxY(Math.min(scrolled * 0.2, 140));
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div id="top" className="relative">
      <section className="relative overflow-hidden bg-[var(--chrome-dark)] flex flex-col justify-between">
        {/* Background photo layer spanning both first-screen hero and extended transition zone */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none z-0"
        >
          {/* Parallax translation wrapper (desktop-only, disabled for reduced-motion) */}
          <div
            className="w-full h-full will-change-transform"
            style={{
              transform: parallaxY !== 0 ? `translate3d(0, ${parallaxY}px, 0)` : undefined,
              transition: 'transform 80ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <img
              src={SITE_IMAGES.hero}
              alt="Fresh marbled beef steaks and butcher cuts prepared at Victoria Butcheries Limited"
              referrerPolicy="no-referrer"
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover object-[50%_35%] animate-ken-burns will-change-transform"
            />
          </div>

          {/* Directional dark charcoal scrim ensuring 4.5:1 text contrast in both light and dark modes */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#161212]/96 via-[#161212]/82 to-[#161212]/45 sm:from-[#161212]/96 sm:via-[#161212]/74 sm:to-[#161212]/25"
          />

          {/* Soft long horizontal fade into cream canvas in light mode and charcoal canvas in dark mode */}
          <div
            className="absolute inset-x-0 bottom-0 pointer-events-none hero-bottom-fade"
            style={{
              height: 'clamp(160px, 26vh, 320px)',
            }}
          />
        </div>

        {/* First-screen Hero Content: fits viewport without scrolling on short laptops and high DPI scaling */}
        <div className="relative z-10 w-full min-h-[calc(100svh-4.5rem)] lg:min-h-[500px] lg:h-[calc(100svh-4.5rem)] lg:max-h-[720px] flex items-center">
          <div className="w-full site-container py-6 sm:py-8 lg:py-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-10">
              <div className="lg:col-span-7 max-w-2xl">
                {/* Mobile/Tablet Emblem + Eyebrow */}
                <div className="flex items-center gap-3 sm:gap-3.5 mb-2 sm:mb-2.5 animate-in fade-in slide-in-from-bottom-3 duration-600">
                  <div className="lg:hidden shrink-0">
                    <BrandEmblem variant="hero" glow shimmer fadeIn />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="h-px w-5 sm:w-7 bg-[var(--brand-gold)] shrink-0" aria-hidden="true" />
                      <p className="text-[10px] sm:text-xs font-bold tracking-[0.2em] text-[var(--brand-gold-light)] uppercase">
                        Fresh Meat Delivery Across Kenya
                      </p>
                    </div>
                    <p className="lg:hidden text-xs font-medium text-[var(--brand-cream)]/80 truncate">
                      Victoria Butcheries Limited
                    </p>
                  </div>
                </div>

                <h1 className="font-display font-bold text-[var(--brand-cream)] tracking-tight leading-[1.05] animate-in fade-in slide-in-from-bottom-4 duration-700 delay-100">
                  <span className="block text-[clamp(1.75rem,5vw,3.25rem)] leading-none">
                    Victoria Butcheries
                  </span>
                  <span className="mt-1 block text-xs sm:text-sm font-semibold tracking-[0.22em] uppercase text-[var(--brand-gold-light)]">
                    Limited
                  </span>
                </h1>

                <p className="mt-2 sm:mt-2.5 text-sm sm:text-base lg:text-lg font-medium text-white leading-snug [text-wrap:balance] animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
                  &ldquo;{BUSINESS_INFO.tagline}&rdquo;
                </p>

                <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm lg:text-base text-[var(--brand-cream)]/85 leading-relaxed max-w-lg animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
                  Order fresh beef, goat, chicken, and pork by exact kilogram weight, trimmed to your cut instructions and delivered promptly.
                </p>

                <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-3 animate-in fade-in slide-in-from-bottom-5 duration-700 delay-400">
                  <button
                    type="button"
                    onClick={onOrderNow}
                    data-testid="hero-order-button"
                    className="vb-btn-primary px-5 py-3 min-h-[46px] text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                  >
                    <span>Order Fresh Meat Now</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  <a
                    href={`tel:+${BUSINESS_INFO.primaryPhoneRaw}`}
                    className="inline-flex items-center gap-2 px-4 py-3 min-h-[46px] rounded-full bg-[var(--chrome-dark)]/80 text-[var(--brand-cream)] text-xs sm:text-sm font-semibold border border-[var(--brand-gold)]/75 hover:bg-[var(--brand-primary)] hover:border-[var(--brand-gold-light)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] transition-colors duration-200 whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-4 h-4 text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums tracking-wide">
                      {BUSINESS_INFO.primaryPhoneDisplay}
                    </span>
                  </a>
                </div>
              </div>

              {/* Desktop Crest Emblem with Soft Antique Gold Glow & Shimmer */}
              <div className="hidden lg:flex lg:col-span-5 items-center justify-center">
                <div className="relative flex flex-col items-center">
                  <BrandEmblem variant="hero" glow shimmer fadeIn />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Extended Transition Zone: photo continues smoothly behind the floating ticker and fades out */}
        <div
          aria-hidden="true"
          className="relative z-10 w-full pointer-events-none"
          style={{
            height: 'var(--hero-extension, clamp(120px, 18vh, 240px))',
          }}
        />
      </section>
    </div>
  );
}
