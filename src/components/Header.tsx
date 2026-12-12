import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';

interface HeaderProps {
  currentRoute: 'store' | 'admin';
  cartCount: number;
  onNavigate: (route: 'store' | 'admin', sectionId?: string) => void;
  onOpenCart: () => void;
}

export function Header({
  currentRoute,
  cartCount,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (route: 'store' | 'admin', sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(route, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F4EC]/95 backdrop-blur-sm border-b border-[#E5DCCD]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('store', 'top');
          }}
          className="font-display text-base sm:text-xl font-bold tracking-tight text-[#171412] hover:text-[#6E0F1F] transition-colors whitespace-nowrap shrink-0"
        >
          {BUSINESS_INFO.shortName}
        </a>

        {/* Zone 2: 3 clean single-line public navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#575049]"
        >
          <a
            href="#products"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'products');
            }}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#171412] hover:underline decoration-[#B8935A] underline-offset-4"
          >
            Products
          </a>
          <a
            href="#who-we-serve"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'who-we-serve');
            }}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#171412] hover:underline decoration-[#B8935A] underline-offset-4"
          >
            Who We Serve
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'how-it-works');
            }}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#171412] hover:underline decoration-[#B8935A] underline-offset-4"
          >
            How It Works
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {currentRoute === 'store' ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open order cart (${cartCount} items)`}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E0F1F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{cartCount > 0 ? `Cart (${cartCount})` : 'Order Cart'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNavClick('store', 'top')}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#171412] text-white text-sm font-semibold hover:bg-[#2F2A26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Storefront
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-md text-[#171412] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#6E0F1F] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-[#E5DCCD] bg-[#F8F4EC] px-4 py-3 space-y-1"
        >
          <a
            href="#products"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'products');
            }}
            className="block px-3 py-2.5 rounded-md text-sm font-medium text-[#171412] hover:bg-white"
          >
            Products
          </a>
          <a
            href="#who-we-serve"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'who-we-serve');
            }}
            className="block px-3 py-2.5 rounded-md text-sm font-medium text-[#171412] hover:bg-white"
          >
            Who We Serve
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('store', 'how-it-works');
            }}
            className="block px-3 py-2.5 rounded-md text-sm font-medium text-[#171412] hover:bg-white"
          >
            How It Works
          </a>
        </nav>
      )}
    </header>
  );
}
