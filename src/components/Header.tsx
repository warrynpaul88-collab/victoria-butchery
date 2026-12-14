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

interface HeaderProps {
  currentRoute: 'store' | 'admin';
  cartCount: number;
  onNavigate: (route: 'store' | 'admin', sectionId?: string) => void;
  onOpenCart: () => void;
}

type NavSectionId = 'products' | 'who-we-serve' | 'how-it-works' | 'contact';

const NAV_LINKS: { id: NavSectionId; label: string; href: string }[] = [
  { id: 'products', label: 'Products', href: '#products' },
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

  // Scroll detection for sticky header transition (blur and opacity)
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Cart count bounce animation on item addition
  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setBadgeBounced(true);
      const timer = setTimeout(() => setBadgeBounced(false), 500);
      return () => clearTimeout(timer);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Scroll-spy observer for current active section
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
  const phoneHotline = 'tel:+254700000000';
  const phoneDisplay = '+254 700 000 000';

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          isScrolled
            ? 'bg-[#171412]/92 backdrop-blur-md border-b border-[#B8935A]/35 shadow-[0_6px_28px_-6px_rgba(0,0,0,0.5)]'
            : 'bg-gradient-to-r from-[#171412] to-[#1F1A17] border-b border-[#B8935A]/35'
        }`}
      >
        <div className="w-full site-container h-16 flex items-center justify-between gap-4">
          {/* Left: Brand Logo with small gold line */}
          <div className="flex items-center min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(undefined);
              }}
              className="group flex flex-col justify-center min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] rounded"
            >
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F8F4EC] group-hover:text-white transition-colors duration-200 whitespace-nowrap">
                {BUSINESS_INFO.shortName}
              </span>
              <span
                className="h-0.5 w-7 bg-[#B8935A] rounded-full mt-0.5 transition-all duration-200 group-hover:w-full"
                aria-hidden="true"
              />
            </a>
          </div>

          {/* Center Links (Desktop): Products, Who We Serve, How It Works, Contact */}
          {currentRoute === 'store' && (
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#F8F4EC]/80"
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
                    className={`relative py-1 transition-all duration-200 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] rounded ${
                      isActive
                        ? 'text-[#F8F4EC] font-semibold'
                        : 'text-[#F8F4EC]/80 hover:text-[#F8F4EC]'
                    }`}
                  >
                    <span>{link.label}</span>
                    {/* Thin gold underline */}
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-0 inset-x-0 h-0.5 bg-[#B8935A] transition-all duration-200 ${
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

          {/* Right: Phone Hotline, Chat with us shortcut, and Oxblood Cart */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Phone shortcut (Desktop) */}
            <a
              href={phoneHotline}
              title="Call Victoria Butcheries Hotline"
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold text-[#F8F4EC] hover:bg-white/5 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A]"
            >
              <span className="w-6 h-6 rounded-full bg-[#B8935A] text-[#171412] flex items-center justify-center shrink-0">
                <Phone className="w-3 h-3" aria-hidden="true" />
              </span>
              <span className="font-mono tabular-nums text-xs">{phoneDisplay}</span>
            </a>

            {/* Chat shortcut (Desktop): cream text & icon, thin gold outline that fills gold on hover */}
            <button
              type="button"
              onClick={handleChatShortcut}
              title="Open customer chat"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold text-[#F8F4EC] border border-[#B8935A] hover:bg-[#B8935A] hover:text-[#171412] transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A]"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[#F8F4EC] group-hover:text-[#171412]" aria-hidden="true" />
              <span>Chat with us</span>
            </button>

            {/* Oxblood Cart Button with thin gold border */}
            {currentRoute === 'store' ? (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open order cart (${cartCount} items)`}
                data-testid="header-cart-button"
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[40px] rounded-md bg-[#6E0F1F] text-white border border-[#B8935A] text-xs sm:text-sm font-semibold hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] shadow-sm transition-all duration-200 cursor-pointer"
              >
                <div className="relative">
                  <ShoppingBag className="w-4 h-4 text-[#F8F4EC] shrink-0" aria-hidden="true" />
                  {cartCount > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B8935A] text-[#171412] text-[10px] font-mono font-bold inline-flex items-center justify-center transition-transform ${
                        badgeBounced ? 'scale-130 animate-bounce' : 'scale-100'
                      }`}
                    >
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="hidden xs:inline">
                  {cartCount > 0 ? `Cart (${cartCount})` : 'Order Cart'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('store', 'top')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md bg-[#171412] text-white border border-[#B8935A] text-xs sm:text-sm font-semibold hover:bg-[#2F2A26] transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A]"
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
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#F8F4EC] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#B8935A] cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Height Slide-In Panel (Charcoal #171412 with gold accents) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="lg:hidden fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Slide-in Sheet */}
          <div className="relative w-full max-w-xs bg-[#171412] text-[#F8F4EC] h-full shadow-2xl flex flex-col justify-between border-l border-[#B8935A]/30 z-10 animate-in slide-in-from-right duration-250">
            {/* Drawer Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <span className="font-display text-lg font-bold text-white tracking-tight">
                  {BUSINESS_INFO.shortName}
                </span>
                <span className="block h-0.5 w-6 bg-[#B8935A] rounded-full mt-0.5" />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-md text-[#F8F4EC]/75 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B8935A]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Nav Links */}
            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8C19A] px-3 mb-2">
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
                    className={`block px-3 py-3 rounded-lg text-base font-semibold transition-colors duration-200 ${
                      isActive
                        ? 'bg-[#6E0F1F] text-white border border-[#B8935A]/50'
                        : 'text-[#F8F4EC]/90 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}

              <div className="pt-4 mt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('admin');
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold text-[#D8C19A] hover:bg-white/10 flex items-center justify-between"
                >
                  <span>Admin Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Drawer Footer Actions (Call us, WhatsApp) */}
            <div className="p-4 border-t border-white/10 bg-[#12100E] space-y-2">
              <a
                href={phoneHotline}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#6E0F1F] text-white text-xs font-semibold border border-[#B8935A]/60 hover:bg-[#540B17] inline-flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer"
              >
                <Phone className="w-4 h-4 text-[#D8C19A]" aria-hidden="true" />
                <span>Call Us ({phoneDisplay})</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-white/10 text-white text-xs font-semibold hover:bg-white/15 inline-flex items-center justify-center gap-2 border border-white/10 transition-colors duration-200 cursor-pointer"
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
