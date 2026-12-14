import { useState } from 'react';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';
import {
  buildBulkOrderWhatsAppUrl,
  BUSINESS_INFO,
  getCategoryStockTotals,
  MEAT_CATEGORIES,
} from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import { ScrollReveal } from './ScrollReveal';
import type { ImageKey, MeatCategory, Product } from '../types';

interface ProductsSectionProps {
  products: Product[];
  onOpenOrderPanel: (category: MeatCategory) => void;
}

const CATEGORY_CARDS: Record<
  MeatCategory,
  {
    description: string;
    popularCuts: string;
    imageKey: ImageKey;
  }
> = {
  Beef: {
    description:
      'Freshly trimmed beef prepared for grilling, slow braising, stews, and fine mince.',
    popularCuts: 'T-Bone · Sirloin · Minced · Short Ribs · Stew Cubes',
    imageKey: 'beef',
  },
  Goat: {
    description:
      'Tender goat cuts hand-trimmed for nyama choma, wet fry, karanga, and rich stews.',
    popularCuts: 'Choma Ribs · Bone-In Stew · Boneless Leg',
    imageKey: 'goat',
  },
  Chicken: {
    description:
      'Cleanly dressed farm and kienyeji chicken available whole, portioned, or filleted.',
    popularCuts: 'Whole Broiler · Breast Fillet · Drumsticks · Kienyeji',
    imageKey: 'chicken',
  },
  Pork: {
    description:
      'Well-trimmed pork cuts portioned evenly for pan-searing, roasting, and charcoal choma.',
    popularCuts: 'Pork Chops · Spare Ribs · Pork Belly',
    imageKey: 'pork',
  },
};

export function ProductsSection({
  products,
  onOpenOrderPanel,
}: ProductsSectionProps) {
  const [activeFilter, setActiveFilter] = useState<MeatCategory | 'All'>('All');
  const categoryTotals = getCategoryStockTotals(products);
  const bulkWhatsAppUrl = buildBulkOrderWhatsAppUrl();

  const visibleCategories =
    activeFilter === 'All'
      ? MEAT_CATEGORIES
      : MEAT_CATEGORIES.filter((cat) => cat === activeFilter);

  return (
    <section
      id="products"
      className="scroll-mt-20 relative bg-[#171412] text-[#F8F4EC]"
      aria-labelledby="products-heading"
    >
      {/* Top Curved Divider arching gracefully over the Hero bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full inset-x-0 translate-y-[1px] z-20 w-full overflow-hidden leading-none"
      >
        <svg
          viewBox="0 0 1440 56"
          preserveAspectRatio="none"
          className="block w-full h-7 sm:h-11 lg:h-14"
        >
          <path
            d="M0,56 L0,38 Q720,-8 1440,38 L1440,56 Z"
            fill="#171412"
          />
          <path
            d="M0,38 Q720,-8 1440,38"
            fill="none"
            stroke="#B8935A"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* Deep Charcoal Slate Texture, Oxblood Glow & Faint Gold Edge Illustrations */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden products-slate-texture"
      >
        {/* Lightweight SVG mineral grain layer (hidden on phones to stay ultra-light) */}
        <div className="hidden sm:block absolute inset-0 products-slate-grain opacity-[0.07] mix-blend-soft-light" />

        {/* Soft oxblood glow behind the Products heading */}
        <div className="absolute inset-0 products-oxblood-glow opacity-75 sm:opacity-100" />

        {/* Faint Gold Line Art: Top-Right Rosemary Sprig & Peppercorns (hidden on phones) */}
        <svg
          viewBox="0 0 260 280"
          fill="none"
          data-testid="products-deco-rosemary-top"
          className="hidden md:block absolute -top-2 -right-4 w-52 lg:w-64 h-auto text-[#D8C19A] opacity-[0.11]"
        >
          {/* Rosemary central stem */}
          <path
            d="M212 22 C188 76, 162 128, 122 210"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          {/* Opposite rosemary needles */}
          <path
            d="M196 58 C178 44, 164 36, 152 34 M196 58 C212 46, 224 44, 236 46 M184 82 C164 68, 148 64, 134 65 M184 82 C202 74, 218 74, 232 78 M172 108 C150 96, 132 94, 118 98 M172 108 C192 102, 208 104, 222 110 M158 136 C136 126, 118 126, 104 132 M158 136 C178 132, 194 136, 208 144 M144 164 C124 156, 108 158, 96 164 M144 164 C164 162, 178 168, 190 176 M132 190 C114 186, 100 188, 90 194 M132 190 C150 190, 162 196, 172 204"
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          {/* Scattered peppercorns */}
          <circle cx="88" cy="74" r="5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M86 72 C87 71, 89 71, 90 72" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          <circle cx="72" cy="96" r="3.5" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="102" cy="108" r="4" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="204" cy="214" r="5.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M202 212 C203.5 211, 205.5 211, 206.5 212.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          <circle cx="224" cy="232" r="3.8" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="188" cy="238" r="4.2" stroke="currentColor" strokeWidth="1.15" />
        </svg>

        {/* Faint Gold Line Art: Left Edge Butcher Cleaver & Boning Knife (hidden on phones & small tablets) */}
        <svg
          viewBox="0 0 240 300"
          fill="none"
          data-testid="products-deco-knives-left"
          className="hidden lg:block absolute top-32 -left-6 w-52 xl:w-60 h-auto text-[#D8C19A] opacity-[0.1]"
        >
          {/* Butcher's Cleaver */}
          <g transform="rotate(-18 110 140)">
            <path
              d="M46 42 L134 42 C142 42, 146 48, 146 56 L146 138 C146 145, 140 150, 132 150 L54 150 C48 150, 44 146, 44 140 Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            {/* Bevel edge line */}
            <path
              d="M54 140 L138 140"
              stroke="currentColor"
              strokeWidth="0.9"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
            {/* Hanging hole */}
            <circle cx="128" cy="60" r="6" stroke="currentColor" strokeWidth="1.2" />
            {/* Handle */}
            <path
              d="M54 150 L54 226 C54 234, 62 240, 70 240 C78 240, 84 234, 84 226 L84 150"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            {/* Handle rivets */}
            <circle cx="69" cy="174" r="2.5" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="69" cy="198" r="2.5" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="69" cy="222" r="2.5" stroke="currentColor" strokeWidth="1.1" />
          </g>

          {/* Slender Butcher Carving Knife */}
          <g transform="rotate(24 130 205)">
            <path
              d="M158 96 C174 128, 178 168, 176 202 L152 202 L152 104 C152 99, 155 96, 158 96 Z"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <path
              d="M154 202 L154 268 C154 274, 159 278, 165 278 C171 278, 176 274, 176 268 L176 202"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <circle cx="165" cy="224" r="2.2" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="165" cy="252" r="2.2" stroke="currentColor" strokeWidth="1.1" />
          </g>
        </svg>

        {/* Faint Gold Line Art: Bottom-Left Rosemary & Peppercorns (hidden on phones) */}
        <svg
          viewBox="0 0 220 180"
          fill="none"
          data-testid="products-deco-rosemary-bottom"
          className="hidden md:block absolute bottom-16 -left-4 w-44 lg:w-52 h-auto text-[#D8C19A] opacity-[0.1]"
        >
          <path
            d="M20 148 C68 122, 114 96, 178 44"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path
            d="M52 130 C44 112, 42 98, 44 86 M52 130 C68 136, 84 138, 98 136 M82 112 C74 94, 74 80, 78 68 M82 112 C98 118, 114 118, 128 114 M114 92 C108 74, 110 60, 116 48 M114 92 C130 96, 144 94, 158 88 M144 70 C140 54, 144 42, 150 32 M144 70 C158 72, 172 68, 184 62"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="152" cy="134" r="4.8" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="172" cy="122" r="3.5" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="134" cy="148" r="3.8" stroke="currentColor" strokeWidth="1.1" />
        </svg>

        {/* Faint Gold Line Art: Bottom-Right Butcher Knife & Peppercorns (hidden on phones & small tablets) */}
        <svg
          viewBox="0 0 220 220"
          fill="none"
          data-testid="products-deco-knife-right"
          className="hidden lg:block absolute bottom-14 -right-5 w-48 xl:w-56 h-auto text-[#D8C19A] opacity-[0.095]"
        >
          <g transform="rotate(-34 115 115)">
            <path
              d="M96 22 C122 54, 130 96, 126 138 L94 138 L94 26 C94 23, 95 21, 96 22 Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M96 138 L96 198 C96 205, 102 210, 109 210 C116 210, 122 205, 122 198 L122 138"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle cx="109" cy="160" r="2.4" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="109" cy="186" r="2.4" stroke="currentColor" strokeWidth="1.1" />
          </g>
          <circle cx="46" cy="160" r="4.5" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="64" cy="176" r="3.4" stroke="currentColor" strokeWidth="1.1" />
          <circle cx="34" cy="180" r="3.8" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </div>

      {/* Main Products Content: 1200px max-width container */}
      <div className="relative z-10 w-full site-container py-10 sm:py-14 lg:py-16">
        <ScrollReveal>
          <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-6 sm:w-8 bg-[#B8935A]" aria-hidden="true" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D8C19A]">
                OUR SELECTION
              </p>
              <span className="h-px w-6 sm:w-8 bg-[#B8935A]" aria-hidden="true" />
            </div>

            <h2
              id="products-heading"
              className="mt-2.5 font-display text-[clamp(1.65rem,4vw,2.75rem)] font-bold text-white tracking-tight leading-tight"
            >
              Fresh Cuts
            </h2>

            <p className="mt-2.5 text-base sm:text-lg text-[#F8F4EC]/85 leading-relaxed max-w-xl">
              Select a category below and choose your preferred cut, exact weight in kilograms, and butcher preparation notes.
            </p>

            {/* Centered Pill-Shaped Category Filter Tabs */}
            <div
              className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-2 w-full"
              role="tablist"
              aria-label="Filter meat products by category"
            >
              {(['All', ...MEAT_CATEGORIES] as const).map((tab) => {
                const isActive = activeFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(tab)}
                    className={`min-h-[44px] px-5 py-2 rounded-full text-sm font-semibold transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] ${
                      isActive
                        ? 'bg-[#B8935A] text-[#171412] border-[#B8935A]'
                        : 'bg-[#211C19]/85 text-[#F8F4EC]/85 border-[#B8935A]/35 hover:border-[#B8935A] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>
        </ScrollReveal>

        {/* Fluid CSS Grid: auto-fit with minmax() wrapping gracefully from mobile to 2560px+ ultrawide */}
        <div
          className="mt-8 sm:mt-10 grid gap-5 lg:gap-6 w-full"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))' }}
          data-testid="products-grid"
        >
          {visibleCategories.map((category, idx) => {
            const meta = CATEGORY_CARDS[category];
            const totalKg = categoryTotals[category];
            const isOutOfStock = totalKg <= 0;

            return (
              <ScrollReveal key={category} delayMs={idx * 55} className="min-w-0">
                <article
                  data-testid={`product-category-card-${category.toLowerCase()}`}
                  className="product-card-shell group relative h-[420px] sm:h-[450px] lg:h-[460px] w-full min-w-0 rounded-lg overflow-hidden border border-[#B8935A]/45 hover:border-[#B8935A] bg-[#171412] shadow-[0_18px_36px_-18px_rgba(0,0,0,0.85)] transition-colors duration-300"
                >
                  {/* Full-Bleed Tall Background Image */}
                  <img
                    src={SITE_IMAGES.categories[meta.imageKey]}
                    alt={`Fresh ${category} cuts from Victoria Butcheries Limited`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className={`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.06] motion-reduce:transform-none motion-reduce:transition-none ${
                      isOutOfStock ? 'grayscale opacity-60' : ''
                    }`}
                  />

                  {/* Measured Dark Bottom Fade Scrim */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#171412]/95 via-[#171412]/58 via-48% to-[#171412]/10"
                  />
                  {/* Deepened Scrim on Desktop Hover/Focus for Effortless Description Legibility */}
                  <div
                    aria-hidden="true"
                    className="hidden lg:block absolute inset-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-[#171412]/95 via-[#171412]/78 via-62% to-[#171412]/25"
                  />

                  {/* Foreground Content Docked Over Dark Bottom Fade */}
                  <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-end">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl sm:text-[26px] font-bold text-white leading-tight tracking-tight">
                        {category}
                      </h3>
                      {isOutOfStock && (
                        <span className="text-xs font-semibold text-[#F5B7B1]">
                          Out of stock
                        </span>
                      )}
                    </div>

                    {/* Description & Popular Cuts: Hover/Focus Reveal on Desktop, Always Visible on Phones */}
                    <div
                      className="product-card-details"
                      data-testid={`product-card-details-${category.toLowerCase()}`}
                    >
                      <div className="product-card-details-inner">
                        <p className="mt-2.5 text-sm text-[#F8F4EC]/90 leading-relaxed">
                          {meta.description}
                        </p>
                        <div className="mt-3 pt-2.5 border-t border-[#B8935A]/30">
                          <p className="text-[11px] font-semibold tracking-wider text-[#D8C19A]">
                            Popular cuts
                          </p>
                          <p className="mt-1 text-xs text-[#F8F4EC]/80 leading-relaxed">
                            {meta.popularCuts}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Outlined Gold Button that Fills Gold on Hover */}
                    <div className="mt-4">
                      <button
                        type="button"
                        disabled={isOutOfStock}
                        onClick={() => onOpenOrderPanel(category)}
                        aria-label={`Add ${category} to order`}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md border border-[#B8935A] bg-[#171412]/50 text-[#F8F4EC] text-sm font-semibold hover:bg-[#B8935A] hover:text-[#171412] hover:border-[#B8935A] focus-visible:bg-[#B8935A] focus-visible:text-[#171412] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors duration-200 whitespace-nowrap disabled:opacity-45 disabled:hover:bg-[#171412]/50 disabled:hover:text-[#F8F4EC] disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span>{isOutOfStock ? 'Out of stock' : 'Add to order'}</span>
                        {!isOutOfStock && (
                          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>

        {/* Bulk Order Banner for Hotels & Supermarkets */}
        <ScrollReveal delayMs={80}>
          <div
            data-testid="bulk-order-banner"
            className="mt-10 lg:mt-12 rounded-lg bg-[#211C19]/95 text-[#F8F4EC] border border-[#B8935A]/40 px-5 py-6 sm:px-8 sm:py-8 lg:px-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="max-w-2xl min-w-0">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="h-px w-6 bg-[#B8935A]" aria-hidden="true" />
                <p className="text-xs font-semibold tracking-wider text-[#D8C19A]">
                  Bulk &amp; Commercial Supply
                </p>
              </div>
              <h3 className="font-display text-2xl sm:text-[26px] font-bold text-white leading-snug">
                Bulk orders for hotels and supermarkets
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#F8F4EC]/85 leading-relaxed">
                Supplying a hotel kitchen, restaurant, catering team, or supermarket meat counter? Talk to our dispatch desk for scheduled wholesale cuts and coordinated deliveries across Kenya.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={bulkWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold border border-[#B8935A]/45 hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Bulk Desk</span>
              </a>

              <a
                href={`tel:${BUSINESS_INFO.primaryPhoneRaw}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-md border border-[#B8935A]/50 text-sm font-semibold text-[#F8F4EC] hover:bg-[#B8935A] hover:text-[#171412] hover:border-[#B8935A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {BUSINESS_INFO.primaryPhoneDisplay}
                </span>
              </a>
            </div>
          </div>
        </ScrollReveal>
      </div>

      {/* Bottom Curved Divider flowing into the Warm Cream Who We Serve section */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 w-full overflow-hidden leading-none"
      >
        <svg
          viewBox="0 0 1440 56"
          preserveAspectRatio="none"
          className="block w-full h-7 sm:h-11 lg:h-14"
        >
          <path
            d="M0,56 L0,18 Q720,64 1440,18 L1440,56 Z"
            fill="#171412"
          />
          <path
            d="M0,18 Q720,64 1440,18"
            fill="none"
            stroke="#B8935A"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </section>
  );
}
