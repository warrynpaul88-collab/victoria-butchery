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
        className="scroll-mt-20 relative overflow-hidden who-we-serve-dark-bg text-white py-8 sm:py-12 lg:py-16"
      >
        {/* Faint Gold Line Art strictly in outer margins on wide screens, hidden on phones */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          {/* Left Margin: Rosemary Sprig & Peppercorns */}
          <svg
            viewBox="0 0 180 260"
            fill="none"
            data-testid="serve-deco-rosemary-left"
            className="hidden xl:block absolute top-14 -left-4 w-32 2xl:w-40 h-auto text-[#D8C19A] opacity-[0.11]"
          >
            <path
              d="M36 22 C58 76, 82 130, 108 214"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M48 56 C32 48, 20 44, 10 44 M48 56 C64 44, 78 40, 92 40 M60 88 C42 82, 28 80, 16 84 M60 88 C78 78, 94 76, 108 80 M72 122 C54 116, 40 118, 28 122 M72 122 C90 114, 106 114, 120 120 M86 156 C68 152, 54 156, 42 162 M86 156 C104 150, 120 152, 134 158"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <circle cx="132" cy="64" r="4.5" stroke="currentColor" strokeWidth="1.15" />
            <circle cx="148" cy="82" r="3.2" stroke="currentColor" strokeWidth="1.1" />
            <circle cx="30" cy="218" r="4.2" stroke="currentColor" strokeWidth="1.15" />
          </svg>

          {/* Right Margin: Butcher Cleaver & Peppercorns */}
          <svg
            viewBox="0 0 180 260"
            fill="none"
            data-testid="serve-deco-knives-right"
            className="hidden xl:block absolute bottom-10 -right-4 w-32 2xl:w-40 h-auto text-[#D8C19A] opacity-[0.11]"
          >
            <g transform="rotate(14 92 124)">
              <path
                d="M44 34 L122 34 C129 34, 133 39, 133 46 L133 120 C133 126, 128 131, 121 131 L52 131 C46 131, 42 127, 42 121 Z"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="116" cy="50" r="5.5" stroke="currentColor" strokeWidth="1.15" />
              <path
                d="M52 131 L52 198 C52 205, 59 210, 66 210 C73 210, 79 205, 79 198 L79 131"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="65.5" cy="154" r="2.2" stroke="currentColor" strokeWidth="1.1" />
              <circle cx="65.5" cy="178" r="2.2" stroke="currentColor" strokeWidth="1.1" />
            </g>
            <circle cx="38" cy="232" r="4.5" stroke="currentColor" strokeWidth="1.15" />
            <circle cx="56" cy="244" r="3.4" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        </div>

        <div className="relative z-10 w-full site-container">
          {/* Compact Centered Header + Pill Tabs */}
          <div className="text-center">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-px w-5 sm:w-7 bg-[#B8935A]" aria-hidden="true" />
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D8C19A]">
                WHO WE SERVE
              </p>
              <span className="h-px w-5 sm:w-7 bg-[#B8935A]" aria-hidden="true" />
            </div>

            <h2
              id="who-we-serve-heading"
              className="mt-1.5 sm:mt-2 font-display text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-white leading-tight tracking-tight"
            >
              From Home Kitchens to Business Counters
            </h2>

            {/* Three Pill-Shaped Tabs — Always One Row */}
            <div className="mt-3.5 sm:mt-5 flex justify-center">
              <div
                role="tablist"
                aria-label="Who we serve"
                data-testid="serve-tablist"
                className="grid grid-cols-3 sm:inline-flex w-full max-w-[360px] sm:w-auto sm:max-w-none items-center gap-1 p-1 rounded-full bg-[#171412]/70 border border-[#B8935A]/40"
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
                      className={`min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8C19A] cursor-pointer ${
                        isSelected
                          ? 'bg-[#F8F4EC] text-[#171412] shadow-sm'
                          : 'text-[#F8F4EC]/80 hover:text-white'
                      }`}
                    >
                      {tab.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Single Active Tab Showcase Card (Swipeable on Touch, Crossfade Between Tabs) */}
          <div
            role="tabpanel"
            id={`serve-panel-${activeAudience.id}`}
            aria-labelledby={`serve-tab-${activeAudience.id}`}
            tabIndex={0}
            data-testid="serve-active-panel"
            data-active-audience={activeAudience.id}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="mt-3.5 sm:mt-6 group rounded-xl overflow-hidden border border-[#B8935A]/45 bg-[#F8F4EC] text-[#171412] shadow-[0_24px_54px_-22px_rgba(0,0,0,0.68)] grid grid-cols-1 lg:grid-cols-12 touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8C19A]"
          >
            {/* Left (Desktop) / Top (Phones): Photo with Crossfade & Mobile Dark Fade Title */}
            <div
              data-testid="serve-photo-stage"
              className="relative h-[180px] sm:h-[240px] lg:h-full lg:min-h-[420px] lg:col-span-6 overflow-hidden bg-[#171412]"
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

              {/* Phones: Dark Bottom Fade + Title Directly Over Photo */}
              <div
                aria-hidden="true"
                className="lg:hidden absolute inset-0 bg-gradient-to-t from-[#171412]/88 via-[#171412]/30 to-transparent"
              />
              <div className="lg:hidden absolute inset-x-0 bottom-0 px-4 pb-3.5 pt-8 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D8C19A]">
                    {activeAudience.eyebrow}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white leading-tight">
                    {activeAudience.title}
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#F8F4EC]/75">
                  0{activeIndex + 1} / 0{AUDIENCE_TABS.length}
                </span>
              </div>
            </div>

            {/* Right (Desktop) / Bottom (Phones): Cream Content Card */}
            <div
              key={activeAudience.id}
              data-testid="serve-content-card"
              className="lg:col-span-6 p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-3.5 sm:gap-5 serve-panel-crossfade"
            >
              <div>
                {/* Desktop Eyebrow + Title + Brief Intro */}
                <div className="hidden lg:block">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5DCCD]">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6E0F1F]">
                      {activeAudience.eyebrow}
                    </p>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#8C6D3F]">
                      0{activeIndex + 1} / 0{AUDIENCE_TABS.length}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-3xl font-bold text-[#171412] tracking-tight">
                    {activeAudience.title}
                  </h3>

                  <p className="mt-2 text-sm text-[#463F39] leading-relaxed">
                    {activeAudience.intro}
                  </p>
                </div>

                {/* Three Concise One-Line Benefits with Icons */}
                <ul className="space-y-2.5 lg:mt-5">
                  {activeAudience.benefits.map((benefit) => {
                    const Icon = benefit.icon;
                    return (
                      <li
                        key={benefit.text}
                        className="flex items-center gap-2.5 sm:gap-3"
                      >
                        <span className="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-white border border-[#B8935A]/45 text-[#6E0F1F] shrink-0">
                          <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                        </span>
                        <span className="text-[13px] sm:text-sm font-medium text-[#1F1B18] leading-snug">
                          {benefit.text}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {/* Expandable "How ordering works" Link */}
                <div className="mt-3.5 sm:mt-5 pt-3 border-t border-[#E5DCCD]">
                  <button
                    type="button"
                    aria-expanded={isHowOpen}
                    aria-controls="serve-how-ordering-panel"
                    onClick={() => setIsHowOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-[#6E0F1F] hover:text-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E0F1F] cursor-pointer"
                  >
                    <span className="underline underline-offset-4 decoration-[#B8935A]">
                      How ordering works
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#8C6D3F] transition-transform duration-200 motion-reduce:transition-none ${
                        isHowOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isHowOpen && (
                    <div
                      id="serve-how-ordering-panel"
                      data-testid="serve-how-ordering-panel"
                      className="mt-2.5 rounded-md bg-white/85 border border-[#E5DCCD] px-3.5 py-2.5 text-xs sm:text-[13px] text-[#463F39] leading-relaxed"
                    >
                      {activeAudience.howOrderingWorks}
                    </div>
                  )}
                </div>
              </div>

              {/* Single Action Button — Left-aligned with mobile WhatsApp right clearance */}
              <div className="pt-0.5 pr-12 sm:pr-0">
                <button
                  type="button"
                  data-testid="serve-cta-button"
                  onClick={() => onSelectClientType(activeAudience.clientType)}
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold border border-[#B8935A]/45 hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E0F1F] transition-colors whitespace-nowrap cursor-pointer"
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
        className="scroll-mt-20 bg-[#171412] text-[#F8F4EC] border-t border-[#B8935A]/25 py-10 sm:py-14 lg:py-18"
      >
        <div className="w-full site-container">
          <ScrollReveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 sm:pb-10 border-b border-[#B8935A]/30">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="h-px w-6 bg-[#B8935A]" aria-hidden="true" />
                  <p className="text-xs font-semibold tracking-wider text-[#D8C19A] uppercase">
                    Simple Three-Step Fulfilment
                  </p>
                </div>
                <h2 className="font-display text-[clamp(1.5rem,3.5vw,2.5rem)] font-bold text-white tracking-tight leading-tight">
                  How It Works
                </h2>
                <p className="mt-2.5 text-base sm:text-lg text-[#F8F4EC]/85 leading-relaxed">
                  From selecting your cuts to doorstep delivery across different parts of Kenya, every order is confirmed directly by phone before dispatch.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOrderNow}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold border border-[#B8935A]/40 hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Your Order</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <a
                  href={`tel:${BUSINESS_INFO.primaryPhoneRaw}`}
                  className="inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-md border border-[#B8935A]/45 text-sm font-semibold text-[#F8F4EC] hover:border-[#B8935A] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4 text-[#B8935A] shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{BUSINESS_INFO.primaryPhoneDisplay}</span>
                </a>
              </div>
            </div>
          </ScrollReveal>

          <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {PROCESS_STEPS.map((item, idx) => (
              <ScrollReveal key={item.step} delayMs={idx * 80}>
                <li className="bg-[#211C19] border border-[#B8935A]/25 rounded-lg p-6 sm:p-7 h-full flex flex-col">
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#D8C19A]">
                      {item.step}
                    </span>
                    <span className="h-px flex-1 bg-[#B8935A]/30" aria-hidden="true" />
                  </div>

                  <h3 className="mt-5 font-display text-2xl font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm sm:text-[15px] text-[#F8F4EC]/75 leading-relaxed">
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
