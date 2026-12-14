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
      className="no-print fixed bottom-18 sm:bottom-6 right-3.5 sm:right-6 z-30 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-[#171412]/95 text-white border border-[#B8935A]/60 shadow-lg hover:bg-[#6E0F1F] hover:border-[#B8935A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-all duration-200 cursor-pointer active:scale-95"
    >
      <ArrowUp className="w-5 h-5 text-[#D8C19A]" aria-hidden="true" />
    </button>
  );
}
