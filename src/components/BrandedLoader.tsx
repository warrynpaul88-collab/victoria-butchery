import { useEffect, useState } from 'react';
import { BrandEmblem } from './BrandEmblem';

export function BrandedLoader() {
  const [loading, setLoading] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    try {
      const hasLoaded = sessionStorage.getItem('vb-session-loaded');
      if (!hasLoaded) {
        setLoading(true);
        sessionStorage.setItem('vb-session-loaded', 'true');

        const fadeTimer = setTimeout(() => {
          setFadingOut(true);
        }, 950);

        const removeTimer = setTimeout(() => {
          setLoading(false);
        }, 1350);

        return () => {
          clearTimeout(fadeTimer);
          clearTimeout(removeTimer);
        };
      }
    } catch (e) {
      // fallback if sessionStorage unavailable
    }
  }, []);

  if (!loading) return null;

  return (
    <div
      role="status"
      aria-label="Loading Victoria Butcheries"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#161212] transition-opacity duration-400 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex flex-col items-center space-y-4 animate-in zoom-in-95 duration-500">
        <BrandEmblem variant="hero" glow shimmer />
        <p className="font-display text-sm font-semibold tracking-[0.25em] uppercase text-[var(--brand-gold-light)] animate-pulse">
          Victoria Butcheries
        </p>
      </div>
    </div>
  );
}
