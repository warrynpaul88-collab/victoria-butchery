import { ArrowRight, Phone } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';

interface HeroSectionProps {
  onOrderNow: () => void;
}

export function HeroSection({ onOrderNow }: HeroSectionProps) {
  return (
    <div id="top">
      {/* Full-Width Hero: fits within one screen on desktop, and keeps title/line/button above fold on phones */}
      <section className="relative overflow-hidden bg-[#171412] min-h-[calc(100svh-4rem)] lg:min-h-[560px] lg:h-[calc(100vh-4rem)] lg:max-h-[760px] flex items-center">
        <img
          src={SITE_IMAGES.hero}
          alt="Fresh marbled beef steaks and butcher cuts prepared at Victoria Butcheries Limited"
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Directional dark fade for WCAG AA+ contrast on text */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#171412]/95 via-[#171412]/85 to-[#171412]/55 sm:from-[#171412]/95 sm:via-[#171412]/68 sm:to-[#171412]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#171412]/60 to-transparent"
        />

        {/* 1200px Max-Width Centered Container with 24px desktop and 16px mobile padding */}
        <div className="relative z-10 w-full site-container py-6 sm:py-10 lg:py-12">
          <div className="max-w-2xl">
            {/* Small Gold Category Badge */}
            <div className="flex items-center gap-2.5 mb-2.5 sm:mb-4">
              <span className="h-px w-6 sm:w-8 bg-[#B8935A]" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#E5D3B3] uppercase">
                Fresh Meat Delivery Across Kenya
              </p>
            </div>

            {/* Fluid Heading with clamp() */}
            <h1 className="font-display font-bold text-white tracking-tight leading-[1.06]">
              <span className="block text-[clamp(1.85rem,6vw,3.85rem)] leading-none">
                Victoria Butcheries
              </span>
              <span className="mt-1 block text-sm sm:text-lg font-medium tracking-[0.16em] uppercase text-[#D8C19A]">
                Limited
              </span>
            </h1>

            {/* Concise Value Line */}
            <p className="mt-2.5 sm:mt-4 text-base sm:text-xl font-medium text-[#F8F4EC] leading-snug [text-wrap:balance]">
              &ldquo;{BUSINESS_INFO.tagline}&rdquo;
            </p>

            {/* Body Explanation: Concise on phones so button stays above fold */}
            <p className="mt-2 sm:mt-3 text-sm sm:text-base text-[#F8F4EC]/85 leading-relaxed max-w-lg">
              Order fresh beef, goat, chicken, and pork by exact kilogram weight, trimmed to your cut instructions and delivered promptly.
            </p>

            {/* Actions: Above-the-fold on phones */}
            <div className="mt-5 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={onOrderNow}
                data-testid="hero-order-button"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-md bg-[#6E0F1F] text-white text-sm sm:text-base font-semibold border border-[#B8935A]/40 hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Order Fresh Meat Now</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <a
                href={`tel:${BUSINESS_INFO.primaryPhoneRaw}`}
                className="inline-flex items-center gap-2.5 px-5 py-3.5 min-h-[48px] rounded-md bg-[#171412]/75 text-white text-sm sm:text-base font-semibold border border-[#B8935A]/50 hover:bg-[#171412] hover:border-[#B8935A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4 text-[#D8C19A] shrink-0" aria-hidden="true" />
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
