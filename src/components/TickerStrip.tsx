export function TickerStrip() {
  const items = [
    'Fresh Beef',
    'Goat',
    'Chicken',
    'Pork',
    'Delivered Across Kenya',
    'Hand-Trimmed Cuts',
    'Clean Preparation',
    'Quality You Can Trust',
  ];

  return (
    <div
      aria-label="Fresh Cuts Ticker"
      className="relative z-20 w-full px-4 sm:px-6 -mt-7 sm:-mt-9 md:-mt-11 flex justify-center pointer-events-auto select-none"
    >
      <div className="w-full max-w-5xl overflow-hidden rounded-full border border-[var(--brand-gold)]/60 bg-[#161212]/92 backdrop-blur-md shadow-[0_16px_40px_rgba(0,0,0,0.55)] py-2.5 sm:py-3 text-[var(--brand-cream)] group">
        <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused] group-active:[animation-play-state:paused]">
          {[...items, ...items, ...items].map((text, idx) => (
            <div key={idx} className="flex items-center mx-5 sm:mx-8 whitespace-nowrap">
              <span className="font-display text-xs sm:text-sm font-semibold tracking-wider uppercase text-[var(--brand-cream)]">
                {text}
              </span>
              <span
                className="ml-5 sm:ml-8 text-[var(--brand-gold)] font-bold text-xs"
                aria-hidden="true"
              >
                ◆
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
