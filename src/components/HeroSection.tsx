import { ArrowRight, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';

interface HeroSectionProps {
  onOrderNow: () => void;
}

export function HeroSection({ onOrderNow }: HeroSectionProps) {
  return (
    <div id="top">
      {/* Full-Width Hero with Dark Charcoal Left Fade */}
      <section className="relative overflow-hidden bg-[#171412] min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center">
        <img
          src={SITE_IMAGES.hero}
          alt="Fresh marbled beef steaks and butcher cuts prepared at Victoria Butcheries Limited"
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Measured directional dark fade on the left for WCAG AA+ contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#171412]/95 via-[#171412]/85 to-[#171412]/55 sm:from-[#171412]/95 sm:via-[#171412]/68 sm:to-[#171412]/15"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#171412]/55 to-transparent"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-5">
              <span className="h-px w-8 bg-[#B8935A]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-medium tracking-wide text-[#E5D3B3]">
                Fresh Meat Delivery Across Kenya
              </p>
            </div>

            {/* White headline "Victoria Butcheries" on one line + smaller "Limited" */}
            <h1 className="font-display font-bold text-white tracking-tight leading-[1.08] [text-wrap:unset]">
              <span className="block whitespace-nowrap text-[clamp(1.95rem,6.2vw,4.1rem)]">
                Victoria Butcheries
              </span>
              <span className="mt-1.5 block text-base sm:text-xl font-medium tracking-[0.14em] text-[#D8C19A]">
                Limited
              </span>
            </h1>

            <p className="mt-5 text-lg sm:text-2xl font-medium text-[#F8F4EC] leading-snug max-w-xl [text-wrap:balance]">
              &ldquo;{BUSINESS_INFO.tagline}&rdquo;
            </p>

            <p className="mt-3.5 text-sm sm:text-base text-[#F8F4EC]/80 leading-relaxed max-w-lg">
              Order fresh beef, goat, chicken, and pork by exact kilogram weight, prepared to your cut instructions and delivered across different parts of Kenya.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOrderNow}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold border border-[#B8935A]/40 hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Order Fresh Meat Now</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <a
                href={`tel:${BUSINESS_INFO.primaryPhoneRaw}`}
                className="inline-flex items-center gap-2.5 px-5 py-3.5 min-h-[48px] rounded-md bg-[#171412]/65 text-white text-sm font-semibold border border-[#B8935A]/50 hover:bg-[#171412]/85 hover:border-[#B8935A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4 text-[#B8935A] shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums tracking-wide">
                  {BUSINESS_INFO.primaryPhoneDisplay}
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
