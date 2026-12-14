import { ArrowRight, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import { BrandEmblem } from './BrandEmblem';
import { BrandSwoosh } from './BrandSwoosh';

interface HeroSectionProps {
  onOrderNow: () => void;
}

export function HeroSection({ onOrderNow }: HeroSectionProps) {
  return (
    <div id="top">
      <section className="relative overflow-hidden bg-[var(--chrome-dark)] min-h-[64svh] lg:min-h-[580px] lg:h-[calc(100vh-4.75rem)] lg:max-h-[820px] flex items-center">
        <img
          src={SITE_IMAGES.hero}
          alt="Fresh marbled beef steaks and butcher cuts prepared at Victoria Butcheries Limited"
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Directional dark charcoal scrim ensuring crisp readable text */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#161212]/95 via-[#161212]/84 to-[#161212]/48 sm:from-[#161212]/95 sm:via-[#161212]/72 sm:to-[#161212]/28"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#161212]/70 to-transparent"
        />

        {/* Subtle burgundy & antique gold swoosh motif along bottom-right corner */}
        <BrandSwoosh
          variant="hero-corner"
          className="hidden md:block absolute -bottom-10 -right-10 w-[340px] lg:w-[460px] h-auto z-[5] opacity-90"
        />

        <div className="relative z-10 w-full site-container py-6 sm:py-12 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-10">
            <div className="lg:col-span-7 max-w-2xl">
              {/* Compact Mobile/Tablet Emblem + Eyebrow kept compact so Order Now stays above fold */}
              <div className="flex items-center gap-3.5 sm:gap-4 mb-3 sm:mb-4">
                <div className="lg:hidden shrink-0">
                  <BrandEmblem variant="hero" glow fadeIn />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="h-px w-5 sm:w-8 bg-[var(--brand-gold)] shrink-0" aria-hidden="true" />
                    <p className="text-[10px] sm:text-xs font-bold tracking-[0.2em] text-[var(--brand-gold-light)] uppercase">
                      Fresh Meat Delivery Across Kenya
                    </p>
                  </div>
                  <p className="lg:hidden text-xs font-medium text-[var(--brand-cream)]/80 truncate">
                    Victoria Butcheries Limited
                  </p>
                </div>
              </div>

              <h1 className="font-display font-bold text-[var(--brand-cream)] tracking-tight leading-[1.06]">
                <span className="block text-[clamp(1.85rem,6vw,3.85rem)] leading-none">
                  Victoria Butcheries
                </span>
                <span className="mt-1.5 block text-xs sm:text-base font-semibold tracking-[0.22em] uppercase text-[var(--brand-gold-light)]">
                  Limited
                </span>
              </h1>

              <p className="mt-2.5 sm:mt-4 text-base sm:text-xl font-medium text-white leading-snug [text-wrap:balance]">
                &ldquo;{BUSINESS_INFO.tagline}&rdquo;
              </p>

              <p className="mt-2 sm:mt-3 text-xs sm:text-base text-[var(--brand-cream)]/85 leading-relaxed max-w-lg">
                Order fresh beef, goat, chicken, and pork by exact kilogram weight, trimmed to your cut instructions and delivered promptly.
              </p>

              <div className="mt-5 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={onOrderNow}
                  data-testid="hero-order-button"
                  className="vb-btn-primary px-6 py-3.5 min-h-[48px] text-sm sm:text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Order Fresh Meat Now</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <a
                  href={`tel:+${BUSINESS_INFO.primaryPhoneRaw}`}
                  className="inline-flex items-center gap-2.5 px-5 py-3.5 min-h-[48px] rounded-full bg-[var(--chrome-dark)]/80 text-[var(--brand-cream)] text-sm sm:text-base font-semibold border border-[var(--brand-gold)]/75 hover:bg-[var(--brand-primary)] hover:border-[var(--brand-gold-light)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] transition-colors duration-200 whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4 text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums tracking-wide">
                    {BUSINESS_INFO.primaryPhoneDisplay}
                  </span>
                </a>
              </div>
            </div>

            {/* Desktop Prominent Crest Emblem with Soft Antique Gold Glow */}
            <div className="hidden lg:flex lg:col-span-5 items-center justify-center">
              <div className="relative flex flex-col items-center">
                <BrandEmblem variant="hero" glow fadeIn />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
