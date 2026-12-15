import { ArrowRight } from 'lucide-react';
import { SITE_IMAGES } from '../lib/images';
import { ScrollReveal } from './ScrollReveal';
import type { MeatCategory } from '../types';

interface ProductsTeaserProps {
  onViewAllProducts: () => void;
  onOpenOrderPanel: (category: MeatCategory) => void;
}

const TEASER_CATEGORIES: { category: MeatCategory; title: string; image: string }[] = [
  { category: 'Beef', title: 'Beef Cuts', image: SITE_IMAGES.categories.beef },
  { category: 'Goat', title: 'Goat Cuts', image: SITE_IMAGES.categories.goat },
  { category: 'Chicken', title: 'Chicken', image: SITE_IMAGES.categories.chicken },
  { category: 'Pork', title: 'Pork Cuts', image: SITE_IMAGES.categories.pork },
];

export function ProductsTeaser({
  onViewAllProducts,
  onOpenOrderPanel,
}: ProductsTeaserProps) {
  return (
    <section
      id="products"
      className="scroll-mt-24 relative bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200"
      style={{
        paddingTop: 'clamp(56px, 8vw, 96px)',
        paddingBottom: 'clamp(64px, 9vw, 128px)',
      }}
      aria-labelledby="products-teaser-heading"
    >
      {/* Subtle radial antique gold ambient glow at the top of the cream section */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-72 sm:h-96 pointer-events-none overflow-hidden"
      >
        <div
          className="w-full h-full opacity-60 dark:opacity-35"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(201, 162, 75, 0.18), transparent 75%)',
          }}
        />
      </div>

      <div className="relative z-10 w-full site-container space-y-8">
        <ScrollReveal>
          <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-6 sm:w-8 bg-[var(--brand-gold)]" aria-hidden="true" />
              <p className="vb-eyebrow">OUR SELECTION</p>
              <span className="h-px w-6 sm:w-8 bg-[var(--brand-gold)]" aria-hidden="true" />
            </div>

            <h2
              id="products-teaser-heading"
              className="mt-2 font-display text-[clamp(1.75rem,4vw,2.75rem)] font-bold text-[var(--text-primary)] tracking-tight"
            >
              Fresh Cuts &amp; Meats
            </h2>

            <p className="mt-2.5 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              Order fresh beef, goat, chicken, and pork trimmed to exact kilogram weights and cut instructions.
            </p>
          </div>
        </ScrollReveal>

        {/* 4 Category Teaser Cards: start cleanly below the faded transition */}
        <div
          className="grid gap-4 sm:gap-6 w-full"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))' }}
        >
          {TEASER_CATEGORIES.map((item, idx) => (
            <ScrollReveal key={item.category} delayMs={idx * 60}>
              <div
                onClick={() => onOpenOrderPanel(item.category)}
                className="group relative h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] bg-[var(--chrome-dark)] cursor-pointer shadow-md transition-all duration-200"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#161212]/90 via-[#161212]/30 to-transparent"
                />
                <div className="relative z-10 h-full p-5 flex flex-col justify-end">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--brand-gold-light)] font-semibold flex items-center gap-1 group-hover:underline">
                    <span>Add to order</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </p>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* View All Products CTA */}
        <div className="pt-4 text-center">
          <button
            type="button"
            onClick={onViewAllProducts}
            className="vb-btn-primary px-8 py-3.5 min-h-[48px] text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer shadow-lg"
          >
            <span>View all products &amp; catalog</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
