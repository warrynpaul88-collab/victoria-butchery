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
      className="relative w-full overflow-hidden bg-[var(--chrome-dark)] text-[var(--brand-cream)] py-3 border-y border-[var(--brand-gold)]/60 shadow-[inset_0_2px_8px_rgba(0,0,0,0.5)] group select-none"
    >
      <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused] group-active:[animation-play-state:paused]">
        {[...items, ...items, ...items].map((text, idx) => (
          <div key={idx} className="flex items-center mx-6 sm:mx-8 whitespace-nowrap">
            <span className="font-display text-xs sm:text-sm font-semibold tracking-wide uppercase text-[var(--brand-cream)]">
              {text}
            </span>
            <span className="ml-6 sm:ml-8 text-[var(--brand-gold)] font-bold text-xs" aria-hidden="true">
              ◆
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
