import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Menu,
  MessageCircle,
  Phone,
  ShoppingBag,
  X,
} from 'lucide-react';
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';
import { BrandEmblem } from './BrandEmblem';
import { ThemeToggleButton } from './ThemeToggleButton';

interface HeaderProps {
  currentRoute: 'store' | 'products' | 'admin';
  cartCount: number;
  onNavigate: (route: 'store' | 'products' | 'admin', sectionId?: string) => void;
  onOpenCart: () => void;
}

type NavSectionId = 'products' | 'about' | 'who-we-serve' | 'how-it-works' | 'contact';

const NAV_LINKS: { id: NavSectionId; label: string; href: string }[] = [
  { id: 'products', label: 'Products', href: '/products' },
  { id: 'about', label: 'About', href: '/#about' },
  { id: 'who-we-serve', label: 'Who We Serve', href: '/#who-we-serve' },
  { id: 'how-it-works', label: 'How It Works', href: '/#how-it-works' },
  { id: 'contact', label: 'Contact', href: '/#contact' },
];

export function Header({
  currentRoute,
  cartCount,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSectionId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badgeBounced, setBadgeBounced] = useState(false);
  const prevCartCountRef = useRef(cartCount);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setIsScrolled(currentScrollY > 20);

      // Mobile hide on scroll down, return on scroll up
      if (window.innerWidth < 1024) {
        if (currentScrollY > lastScrollYRef.current && currentScrollY > 90) {
          setHiddenOnScroll(true);
        } else if (currentScrollY < lastScrollYRef.current || currentScrollY < 20) {
          setHiddenOnScroll(false);
        }
      } else {
        setHiddenOnScroll(false);
      }
      lastScrollYRef.current = currentScrollY;
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setBadgeBounced(true);
      const timer = setTimeout(() => setBadgeBounced(false), 700);
      return () => clearTimeout(timer);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  useEffect(() => {
    if (currentRoute !== 'store') return;

    const sections = NAV_LINKS.map((link) => document.getElementById(link.id)).filter(
      Boolean
    ) as HTMLElement[];

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((entry) => entry.isIntersecting);
        if (visibleEntries.length > 0) {
          visibleEntries.sort(
            (a, b) => b.intersectionRatio - a.intersectionRatio
          );
          setActiveSection(visibleEntries[0].target.id as NavSectionId);
        }
      },
      {
        rootMargin: '-80px 0px -40% 0px',
        threshold: [0.1, 0.3, 0.6],
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [currentRoute]);

  const handleNavClick = (sectionId?: NavSectionId) => {
    setMobileMenuOpen(false);
    if (!sectionId) {
      onNavigate('store', 'top');
      return;
    }
    if (sectionId === 'products') {
      onNavigate('products');
      return;
    }
    onNavigate('store', sectionId);
  };

  const whatsappUrl = buildWhatsAppInquiryUrl();
  const phoneHotline = `tel:+${BUSINESS_INFO.primaryWhatsApp}`;
  const phoneDisplay = BUSINESS_INFO.primaryPhoneDisplay;

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 animate-in slide-in-from-top-4 fade-in duration-600 ${
          hiddenOnScroll ? '-translate-y-full opacity-0' : 'translate-y-0 opacity-100'
        } ${
          isScrolled
            ? 'bg-gradient-to-b from-[#1c1617]/98 to-[#161212]/98 backdrop-blur-md border-b border-[var(--brand-gold)] shadow-[0_12px_36px_-8px_rgba(0,0,0,0.72),0_4px_25px_-5px_rgba(201,162,75,0.32)] py-2 sm:py-2.5'
            : 'bg-gradient-to-b from-[#1c1617] to-[#161212] border-b border-[var(--brand-gold)] shadow-[0_6px_25px_-5px_rgba(201,162,75,0.22)] py-3 sm:py-3.5'
        }`}
      >
        <div className="w-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Taller Logo Emblem (60-68px) + Victoria Butcheries Limited Text */}
          <div className="flex items-center min-w-0 shrink-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(undefined);
              }}
              aria-label="Victoria Butcheries Limited — Home"
              className="group flex items-center gap-3 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] rounded-full py-1 pr-2"
            >
              <BrandEmblem variant="header" shimmer />
              <div className="min-w-0 leading-tight">
                <span className="block font-display text-base sm:text-lg xl:text-xl font-bold tracking-tight text-[var(--brand-cream)] group-hover:text-[var(--brand-gold-light)] transition-colors duration-200 whitespace-nowrap">
                  {BUSINESS_INFO.shortName}
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--brand-gold)]">
                  Limited
                </span>
              </div>
            </a>
          </div>

          {/* Thin Vertical Gold Divider 1 (Desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:block w-[1px] h-8 bg-[var(--brand-gold)]/40 shrink-0 mx-2"
          />

          {/* Center Navigation Links (Desktop): Products, About, Who We Serve, How It Works, Contact */}
          {currentRoute !== 'admin' && (
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-2 xl:gap-3 text-base font-medium tracking-[0.02em] text-[var(--brand-cream)]"
            >
              {NAV_LINKS.map((link) => {
                const isActive = currentRoute === 'products' ? link.id === 'products' : activeSection === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(link.id);
                    }}
                    className={`relative px-4 py-2 rounded-full transition-all duration-200 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] hover:-translate-y-0.5 ${
                      isActive
                        ? 'bg-[var(--brand-gold)]/15 border border-[var(--brand-gold)] text-[var(--brand-gold-light)] font-semibold shadow-xs'
                        : 'border border-transparent hover:border-[var(--brand-gold)]/60 hover:bg-[var(--brand-gold)]/10 text-[var(--brand-cream)]/90 hover:text-[var(--brand-gold-light)]'
                    }`}
                  >
                    <span>{link.label}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 left-1/2 -translate-x-1/2 h-[1.5px] bg-[var(--brand-gold-light)] transition-all duration-200 ${
                        isActive
                          ? 'w-3/5 opacity-100'
                          : 'w-0 opacity-0 group-hover:w-3/5 group-hover:opacity-100'
                      }`}
                    />
                  </a>
                );
              })}
            </nav>
          )}

          {/* Thin Vertical Gold Divider 2 (Desktop) */}
          {currentRoute !== 'admin' && (
            <div
              aria-hidden="true"
              className="hidden lg:block w-[1px] h-8 bg-[var(--brand-gold)]/40 shrink-0 mx-2"
            />
          )}

          {/* Right: Light/Dark Toggle & Rounded Outlined Cart Button & Mobile Hamburger */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Light / Dark Mode Toggle */}
            <ThemeToggleButton testId="header-theme-toggle" />

            {/* Cart Button: Rounded Outlined Button with Gold Border & Badge */}
            {currentRoute === 'store' ? (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open order cart (${cartCount} items)`}
                data-testid="header-cart-button"
                className={`relative inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-full border border-[var(--brand-gold)] bg-transparent hover:bg-[var(--brand-primary)] text-[var(--brand-cream)] hover:text-white font-semibold text-xs sm:text-sm transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] shadow-xs whitespace-nowrap shrink-0 ${
                  badgeBounced ? 'ring-2 ring-[var(--brand-gold-light)] scale-105' : ''
                }`}
              >
                <div className="relative">
                  <ShoppingBag className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
                  {cartCount > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1 rounded-full bg-[var(--brand-gold)] opacity-75 animate-ping pointer-events-none"
                      />
                      <span
                        className={`absolute -top-2 -right-2.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[var(--brand-primary)] text-white border border-[var(--brand-gold-light)] text-[10px] font-mono font-bold inline-flex items-center justify-center shadow-md transition-transform ${
                          badgeBounced ? 'scale-125' : 'scale-100'
                        }`}
                      >
                        {cartCount}
                      </span>
                    </>
                  )}
                </div>
                <span>
                  {cartCount > 0 ? `Cart (${cartCount})` : 'Cart'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateStoreFromAdmin()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--brand-gold)] bg-[var(--brand-primary)] text-white font-semibold text-xs sm:text-sm whitespace-nowrap cursor-pointer hover:bg-[var(--brand-primary-hover)] transition-colors shrink-0"
              >
                <span>Storefront</span>
              </button>
            )}

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open mobile menu"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border border-[var(--brand-gold)]/60 bg-transparent text-[var(--brand-cream)] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 text-[var(--brand-gold-light)]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Height Slide-In Panel */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="lg:hidden fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-xs bg-gradient-to-b from-[#1c1617] to-[#161212] text-[var(--brand-cream)] h-full shadow-2xl flex flex-col justify-between border-l border-[var(--brand-gold)] z-10 animate-in slide-in-from-right duration-250">
            <div className="p-5 border-b border-[var(--brand-gold)]/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandEmblem variant="compact" shimmer />
                <span className="font-display text-base font-bold text-[var(--brand-cream)] truncate">
                  {BUSINESS_INFO.shortName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-10 h-10 rounded-full border border-[var(--brand-gold)]/40 text-[var(--brand-cream)] hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--brand-gold-light)] px-3 mb-1">
                Store Navigation
              </p>
              {NAV_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(link.id);
                    }}
                    className={`block px-5 py-3.5 rounded-full text-base font-medium transition-colors duration-200 ${
                      isActive
                        ? 'bg-[var(--brand-gold)]/20 border border-[var(--brand-gold)] text-[var(--brand-gold-light)] font-semibold'
                        : 'text-[var(--brand-cream)]/90 hover:bg-white/10 hover:text-[var(--brand-gold-light)] border border-transparent'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}

              <div className="pt-4 mt-4 border-t border-[var(--brand-gold)]/30">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('admin');
                  }}
                  className="w-full text-left px-5 py-3 rounded-full text-xs font-semibold text-[var(--brand-cream)]/80 hover:bg-white/10 hover:text-[var(--brand-gold-light)] flex items-center justify-between cursor-pointer border border-[var(--brand-gold)]/30"
                >
                  <span>Admin Portal</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--brand-gold)]" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-4 border-t border-[var(--brand-gold)]/30 bg-[#161212] space-y-3">
              <a
                href={phoneHotline}
                className="vb-btn-primary w-full min-h-[46px] px-4 py-2.5 text-xs sm:text-sm cursor-pointer"
              >
                <Phone className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Call Us ({phoneDisplay})</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-full bg-transparent text-[var(--brand-cream)] text-xs sm:text-sm font-semibold hover:bg-white/10 inline-flex items-center justify-center gap-2 border border-[var(--brand-gold)] transition-colors duration-200 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-[#25D366]" aria-hidden="true" />
                <span>WhatsApp Desk</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );

  function navigateStoreFromAdmin() {
    onNavigate('store', 'top');
  }
}
