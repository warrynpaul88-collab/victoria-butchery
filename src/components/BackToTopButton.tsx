import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 400);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top of page"
      data-testid="back-to-top-button"
      className="no-print fixed bottom-18 sm:bottom-6 right-3.5 sm:right-6 z-30 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--brand-gold)]/70 shadow-lg hover:bg-[var(--brand-primary)] hover:text-white hover:border-[var(--brand-gold-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] transition-all duration-200 cursor-pointer active:scale-95"
    >
      <ArrowUp className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
