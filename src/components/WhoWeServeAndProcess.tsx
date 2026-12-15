import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Layers,
  PackageCheck,
  Phone,
  PhoneCall,
  Scale,
  Store,
  Truck,
  Utensils,
} from 'lucide-react';
import {
  BUSINESS_INFO,
  getNextTabIndex,
  resolveHorizontalSwipe,
} from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import { BrandSwoosh } from './BrandSwoosh';
import { ScrollReveal } from './ScrollReveal';
import type { ClientType } from '../types';

interface WhoWeServeAndProcessProps {
  onOrderNow: () => void;
  onSelectClientType: (clientType: ClientType) => void;
}

interface AudienceTab {
  id: 'households' | 'hotels' | 'supermarkets';
  clientType: ClientType;
  tabLabel: string;
  eyebrow: string;
  title: string;
  intro: string;
  benefits: {
    icon: typeof Scale;
    text: string;
  }[];
  howOrderingWorks: string;
  ctaLabel: string;
  image: string;
  imageAlt: string;
  imagePositionClass: string;
}

const AUDIENCE_TABS: AudienceTab[] = [
  {
    id: 'households',
    clientType: 'Household',
    tabLabel: 'Households',
    eyebrow: 'Home Kitchens',
    title: 'Households',
    intro:
      'Fresh beef, goat, chicken, and pork trimmed cleanly for family meals, weekend choma, and weekly stocking.',
    benefits: [
      {
        icon: Scale,
        text: 'Exact kilogram weights from 0.5 kg up',
      },
      {
        icon: Utensils,
        text: 'Cut to your stew, choma, or mince notes',
      },
      {
        icon: PackageCheck,
        text: 'Neatly trimmed, packed, and kitchen-ready',
      },
    ],
    howOrderingWorks:
      'Send your kitchen list or order online, and our desk calls to confirm cuts, weights, and delivery details before dispatch.',
    ctaLabel: 'Order for home',
    image: SITE_IMAGES.serve.households,
    imageAlt:
      'A Kenyan family preparing fresh beef and herbs together in a sunlit home kitchen',
    imagePositionClass: 'object-[42%_38%]',
  },
  {
    id: 'hotels',
    clientType: 'Hotel',
    tabLabel: 'Hotels',
    eyebrow: 'Hospitality & Catering',
    title: 'Hotels',
    intro:
      'Consistent trim standards and dependable wholesale supply for hotel kitchens, restaurants, and caterers.',
    benefits: [
      {
        icon: ChefHat,
        text: "Portioned to your chef's menu specs",
      },
      {
        icon: ClipboardList,
        text: 'Wholesale beef, goat, chicken, and pork',
      },
      {
        icon: PhoneCall,
        text: 'Direct phone coordination for restocks',
      },
    ],
    howOrderingWorks:
      'Request a call with your kitchen needs and estimated quantities—our team reaches out directly to confirm prep notes and dispatch.',
    ctaLabel: 'Request a call',
    image: SITE_IMAGES.serve.hotels,
    imageAlt:
      'A chef trimming fresh marbled steaks on a wooden butcher block in a warm hotel kitchen',
    imagePositionClass: 'object-center',
  },
  {
    id: 'supermarkets',
    clientType: 'Supermarket',
    tabLabel: 'Supermarkets',
    eyebrow: 'Retail Meat Counters',
    title: 'Supermarkets',
    intro:
      'Structured wholesale meat supply supporting supermarket butcheries and retail counters across Kenya.',
    benefits: [
      {
        icon: Store,
        text: 'Full retail counter cut range',
      },
      {
        icon: Layers,
        text: 'Uniform presentation for chilled displays',
      },
      {
        icon: Truck,
        text: 'Coordinated dispatch across Kenya',
      },
    ],
    howOrderingWorks:
      'Share your store location and counter needs, and our wholesale desk follows up directly to align cuts and delivery schedules.',
    ctaLabel: 'Discuss supply',
    image: SITE_IMAGES.serve.supermarkets,
    imageAlt:
      'A clean supermarket butcher display counter stocked with neatly arranged beef, goat, chicken, and pork cuts',
    imagePositionClass: 'object-[82%_40%]',
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Order',
    description:
      'Browse our fresh cuts, select your exact weight in kilograms, add any preparation notes, and submit your order online to generate an instant Digital Order Slip.',
  },
  {
    step: '02',
    title: 'We call to confirm',
    description:
      'Our team calls you promptly to confirm your cuts, exact weights, delivery location anywhere across supported parts of Kenya, and preferred dispatch timing.',
  },
  {
    step: '03',
    title: 'We deliver',
    description:
      'Your meat is cut fresh to specification, neatly packed, and dispatched directly to your home, hotel kitchen, or retail outlet.',
  },
] as const;

export function WhoWeServeAndProcess({
  onOrderNow,
  onSelectClientType,
}: WhoWeServeAndProcessProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHowOpen, setIsHowOpen] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeAudience = AUDIENCE_TABS[activeIndex];

  const selectTab = (nextIndex: number, moveFocus: boolean = false) => {
    setActiveIndex(nextIndex);
    setIsHowOpen(false);
    if (moveFocus) {
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let action: 'next' | 'prev' | 'first' | 'last' | null = null;
    if (e.key === 'ArrowRight') action = 'next';
    else if (e.key === 'ArrowLeft') action = 'prev';
    else if (e.key === 'Home') action = 'first';
    else if (e.key === 'End') action = 'last';

    if (!action) return;
    e.preventDefault();
    const nextIdx = getNextTabIndex(idx, AUDIENCE_TABS.length, action);
    selectTab(nextIdx, true);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    const direction = resolveHorizontalSwipe(
      touch.clientX - start.x,
      touch.clientY - start.y
    );
    if (!direction) return;
    const nextIdx = getNextTabIndex(
      activeIndex,
      AUDIENCE_TABS.length,
      direction
    );
    selectTab(nextIdx, false);
  };

  return (
    <>
      {/* Who We Serve — Compact Tabbed Showcase */}
      <section
        id="who-we-serve"
        aria-labelledby="who-we-serve-heading"
        className="scroll-mt-20 relative overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] border-t border-[var(--brand-gold)]/25 transition-colors duration-200"
        style={{ paddingBlock: 'clamp(64px, 9vw, 128px)' }}
      >
        <BrandSwoosh
          variant="edge-right"
          className="hidden xl:block absolute top-10 -right-12 w-52 2xl:w-64 h-auto opacity-85"
        />
        <BrandSwoosh
          variant="edge-left"
          className="hidden xl:block absolute bottom-6 -left-12 w-48 2xl:w-56 h-auto opacity-80"
        />

        <div className="relative z-10 w-full site-container">
          {/* Compact Centered Header + Pill Tabs */}
          <div className="text-center">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-px w-5 sm:w-7 bg-[var(--brand-gold)]" aria-hidden="true" />
              <p className="vb-eyebrow">WHO WE SERVE</p>
              <span className="h-px w-5 sm:w-7 bg-[var(--brand-gold)]" aria-hidden="true" />
            </div>

            <h2
              id="who-we-serve-heading"
              className="mt-1.5 sm:mt-2 font-display text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-[var(--text-primary)] leading-tight tracking-tight"
            >
              From Home Kitchens to Business Counters
            </h2>

            {/* Three Pill-Shaped Tabs — Always One Row */}
            <div className="mt-4 sm:mt-6 flex justify-center">
              <div
                role="tablist"
                aria-label="Who we serve"
                data-testid="serve-tablist"
                className="grid grid-cols-3 sm:inline-flex w-full max-w-[360px] sm:w-auto sm:max-w-none items-center gap-1 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs"
              >
                {AUDIENCE_TABS.map((tab, idx) => {
                  const isSelected = idx === activeIndex;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`serve-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`serve-panel-${tab.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => selectTab(idx, false)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/70 shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Single Active Tab Showcase Card */}
          <div
            role="tabpanel"
            id={`serve-panel-${activeAudience.id}`}
            aria-labelledby={`serve-tab-${activeAudience.id}`}
            tabIndex={0}
            data-testid="serve-active-panel"
            data-active-audience={activeAudience.id}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="mt-4 sm:mt-6 group vb-card rounded-2xl sm:rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)]"
          >
            {/* Left (Desktop) / Top (Phones): Photo */}
            <div
              data-testid="serve-photo-stage"
              className="relative h-[180px] sm:h-[240px] lg:h-full lg:min-h-[420px] lg:col-span-6 overflow-hidden bg-[var(--chrome-dark)]"
            >
              {AUDIENCE_TABS.map((tab, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <img
                    key={tab.id}
                    src={tab.image}
                    alt={tab.imageAlt}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    aria-hidden={!isActive}
                    className={`absolute inset-0 w-full h-full object-cover ${tab.imagePositionClass} transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none motion-reduce:transform-none ${
                      isActive
                        ? 'opacity-100 lg:group-hover:scale-[1.03]'
                        : 'opacity-0 pointer-events-none'
                    }`}
                  />
                );
              })}

              <div
                aria-hidden="true"
                className="lg:hidden absolute inset-0 bg-gradient-to-t from-[#161212]/90 via-[#161212]/32 to-transparent"
              />
              <div className="lg:hidden absolute inset-x-0 bottom-0 px-4 pb-3.5 pt-8 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--brand-gold-light)]">
                    {activeAudience.eyebrow}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white leading-tight">
                    {activeAudience.title}
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[var(--brand-cream)]/85">
                  0{activeIndex + 1} / 0{AUDIENCE_TABS.length}
                </span>
              </div>
            </div>

            {/* Right (Desktop) / Bottom (Phones): Theme-Aware Content Card */}
            <div
              key={activeAudience.id}
              data-testid="serve-content-card"
              className="lg:col-span-6 p-5 sm:p-6 lg:p-8 flex flex-col justify-between gap-4 sm:gap-5 serve-panel-crossfade"
            >
              <div>
                <div className="hidden lg:block">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                    <p className="vb-eyebrow">{activeAudience.eyebrow}</p>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[var(--text-muted)]">
                      0{activeIndex + 1} / 0{AUDIENCE_TABS.length}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-3xl font-bold text-[var(--text-primary)] tracking-tight">
                    {activeAudience.title}
                  </h3>

                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {activeAudience.intro}
                  </p>
                </div>

                <ul className="space-y-2.5 lg:mt-5">
                  {activeAudience.benefits.map((benefit) => {
                    const Icon = benefit.icon;
                    return (
                      <li
                        key={benefit.text}
                        className="flex items-center gap-2.5 sm:gap-3"
                      >
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl vb-surface-muted text-[var(--brand-red-ink)] shrink-0">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <span className="text-[13px] sm:text-sm font-medium text-[var(--text-primary)] leading-snug">
                          {benefit.text}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 sm:mt-5 pt-3 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      aria-expanded={isHowOpen}
                      aria-controls="serve-how-ordering-panel"
                      onClick={() => setIsHowOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-[var(--brand-accent-ink)] hover:underline decoration-[var(--brand-gold)] underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] cursor-pointer"
                    >
                      <span>How ordering works</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 motion-reduce:transition-none ${
                          isHowOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isHowOpen && (
                      <div
                        id="serve-how-ordering-panel"
                        data-testid="serve-how-ordering-panel"
                        className="mt-2.5 rounded-xl vb-surface-muted px-3.5 py-2.5 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed"
                      >
                        {activeAudience.howOrderingWorks}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-0.5 pr-12 sm:pr-0">
                  <button
                    type="button"
                    data-testid="serve-cta-button"
                    onClick={() => onSelectClientType(activeAudience.clientType)}
                    className="vb-btn-primary px-6 py-3 min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] whitespace-nowrap cursor-pointer"
                  >
                    <span>{activeAudience.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-20 relative overflow-hidden bg-[var(--bg-canvas-alt)] text-[var(--text-primary)] border-t border-[var(--brand-gold)]/25 transition-colors duration-200"
          style={{ paddingBlock: 'clamp(64px, 9vw, 128px)' }}
        >
          <div className="w-full site-container">
            <ScrollReveal>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 sm:pb-10 border-b border-[var(--border-subtle)]">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className="h-px w-6 bg-[var(--brand-gold)]" aria-hidden="true" />
                    <p className="vb-eyebrow">Simple Three-Step Fulfilment</p>
                  </div>
                  <h2 className="font-display text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                    How It Works
                  </h2>
                  <p className="mt-2.5 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
                    From selecting your cuts to doorstep delivery across different parts of Kenya, every order is confirmed directly by phone before dispatch.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={onOrderNow}
                    className="vb-btn-primary px-6 py-3 min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Start Your Order</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <a
                    href={`tel:+${BUSINESS_INFO.primaryPhoneRaw}`}
                    className="vb-btn-outline px-5 py-3 min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{BUSINESS_INFO.primaryPhoneDisplay}</span>
                  </a>
                </div>
              </div>
            </ScrollReveal>

          <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {PROCESS_STEPS.map((item, idx) => (
              <ScrollReveal key={item.step} delayMs={idx * 80}>
                <li className="vb-card rounded-2xl p-6 sm:p-7 h-full flex flex-col">
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-sm font-bold text-[var(--brand-red-ink)]">
                      {item.step}
                    </span>
                    <span className="h-px flex-1 bg-[var(--border-subtle)]" aria-hidden="true" />
                  </div>

                  <h3 className="mt-5 font-display text-2xl font-bold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                    {item.description}
                  </p>
                </li>
              </ScrollReveal>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
