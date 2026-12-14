import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Menu,
  MessageCircle,
  MessageSquareText,
  Phone,
  ShoppingBag,
  X,
} from 'lucide-react';
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';
import { BrandEmblem } from './BrandEmblem';
import { ThemeToggleButton } from './ThemeToggleButton';

interface HeaderProps {
  currentRoute: 'store' | 'admin';
  cartCount: number;
  onNavigate: (route: 'store' | 'admin', sectionId?: string) => void;
  onOpenCart: () => void;
}

type NavSectionId = 'products' | 'about' | 'who-we-serve' | 'how-it-works' | 'contact';

const NAV_LINKS: { id: NavSectionId; label: string; href: string }[] = [
  { id: 'products', label: 'Products', href: '#products' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'who-we-serve', label: 'Who We Serve', href: '#who-we-serve' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export function Header({
  currentRoute,
  cartCount,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSectionId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badgeBounced, setBadgeBounced] = useState(false);
  const prevCartCountRef = useRef(cartCount);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setBadgeBounced(true);
      const timer = setTimeout(() => setBadgeBounced(false), 500);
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
    onNavigate('store', sectionId);
    const targetEl = document.getElementById(sectionId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleChatShortcut = () => {
    window.dispatchEvent(new CustomEvent('open-live-chat'));
  };

  const whatsappUrl = buildWhatsAppInquiryUrl();
  const phoneHotline = `tel:+${BUSINESS_INFO.primaryWhatsApp}`;
  const phoneDisplay = BUSINESS_INFO.primaryPhoneDisplay;

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          isScrolled
            ? 'bg-[var(--chrome-dark)]/95 backdrop-blur-md border-b border-[var(--brand-gold)]/45 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.68)]'
            : 'bg-[var(--chrome-dark)] border-b border-[var(--brand-gold)]/30'
        }`}
      >
        <div className="w-full site-container h-[68px] sm:h-[76px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Circular Emblem on Cream Badge + Antique Gold Ring + Serif Wordmark */}
          <div className="flex items-center min-w-0 shrink-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(undefined);
              }}
              aria-label="Victoria Butcheries Limited — Home"
              className="group flex items-center gap-2.5 sm:gap-3 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] rounded-full py-1 pr-2"
            >
              <BrandEmblem variant="header" />
              <div className="min-w-0 leading-none">
                <span className="block font-display text-[15px] sm:text-lg xl:text-xl font-bold tracking-tight text-[var(--brand-cream)] group-hover:text-[var(--brand-gold-light)] transition-colors duration-200 whitespace-nowrap">
                  {BUSINESS_INFO.shortName}
                </span>
                <span className="hidden sm:block mt-0.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-[var(--brand-gold)]">
                  Limited
                </span>
              </div>
            </a>
          </div>

          {/* Center Links (Desktop): Products, About, Who We Serve, How It Works, Contact */}
          {currentRoute === 'store' && (
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-4 xl:gap-6 text-sm font-medium text-[var(--brand-cream)]/85"
            >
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
                    className={`relative py-1.5 transition-all duration-200 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] rounded ${
                      isActive
                        ? 'text-[var(--brand-gold-light)] font-semibold'
                        : 'text-[var(--brand-cream)]/85 hover:text-[var(--brand-gold-light)]'
                    }`}
                  >
                    <span>{link.label}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 inset-x-0 h-[1.5px] bg-[var(--brand-gold)] transition-all duration-200 ${
                        isActive
                          ? 'opacity-100 scale-x-100'
                          : 'opacity-0 scale-x-0 group-hover:opacity-100 group-hover:scale-x-100'
                      }`}
                    />
                  </a>
                );
              })}
            </nav>
          )}

          {/* Right: Phone Hotline, Chat with us, Theme Toggle, Burgundy/Gold Cart & Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Phone shortcut (Desktop) */}
            <a
              href={phoneHotline}
              title="Call Victoria Butcheries Hotline"
              className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--brand-cream)] hover:bg-white/10 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] whitespace-nowrap shrink-0"
            >
              <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] border border-[var(--brand-gold)]/70 text-white flex items-center justify-center shrink-0">
                <Phone className="w-3 h-3" aria-hidden="true" />
              </span>
              <span className="font-mono tabular-nums text-xs">{phoneDisplay}</span>
            </a>

            {/* Chat shortcut (Desktop/Tablet): Thin Antique Gold outline */}
            <button
              type="button"
              onClick={handleChatShortcut}
              title="Open customer chat"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--brand-cream)] border border-[var(--brand-gold)]/75 hover:bg-[var(--brand-primary)] hover:border-[var(--brand-gold-light)] hover:text-white transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
              <span>Chat with us</span>
            </button>

            {/* Light / Dark Mode Round Toggle */}
            <ThemeToggleButton testId="header-theme-toggle" />

            {/* Pill-Shaped Burgundy + Gold Cart Button */}
            {currentRoute === 'store' ? (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open order cart (${cartCount} items)`}
                data-testid="header-cart-button"
                className="vb-btn-primary px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <div className="relative">
                  <ShoppingBag className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                  {cartCount > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-cream)] text-[var(--chrome-dark)] border border-[var(--brand-gold)] text-[10px] font-mono font-bold inline-flex items-center justify-center shadow-xs transition-transform ${
                        badgeBounced ? 'scale-125 animate-bounce' : 'scale-100'
                      }`}
                    >
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="hidden sm:inline whitespace-nowrap">
                  {cartCount > 0 ? `Cart (${cartCount})` : 'Order Cart'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('store', 'top')}
                className="vb-btn-primary px-4 py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] shrink-0"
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
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[var(--brand-cream)] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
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
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-xs bg-[var(--chrome-dark)] text-[var(--brand-cream)] h-full shadow-2xl flex flex-col justify-between border-l border-[var(--brand-gold)]/30 z-10 animate-in slide-in-from-right duration-250">
            <div className="p-5 border-b border-[var(--brand-gold)]/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandEmblem variant="compact" />
                <span className="font-display text-base font-bold text-[var(--brand-cream)] truncate">
                  {BUSINESS_INFO.shortName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-full text-[var(--brand-cream)]/80 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--brand-gold-light)] px-3 mb-2">
                Navigation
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
                    className={`block px-4 py-3 rounded-full text-sm font-semibold transition-colors duration-200 ${
                      isActive
                        ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/60'
                        : 'text-[var(--brand-cream)]/90 hover:bg-white/10 hover:text-[var(--brand-gold-light)]'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}

              <div className="pt-4 mt-4 border-t border-[var(--brand-gold)]/20">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('admin');
                  }}
                  className="w-full text-left px-4 py-2.5 rounded-full text-xs font-semibold text-[var(--brand-cream)]/80 hover:bg-white/10 hover:text-[var(--brand-gold-light)] flex items-center justify-between cursor-pointer"
                >
                  <span>Admin Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-4 border-t border-[var(--brand-gold)]/20 bg-[var(--chrome-dark-elevated)] space-y-2.5">
              <a
                href={phoneHotline}
                className="vb-btn-primary w-full min-h-[44px] px-4 py-2.5 text-xs cursor-pointer"
              >
                <Phone className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Call Us ({phoneDisplay})</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-transparent text-[var(--brand-cream)] text-xs font-semibold hover:bg-white/10 inline-flex items-center justify-center gap-2 border border-[var(--brand-gold)]/65 transition-colors duration-200 cursor-pointer"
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
}
