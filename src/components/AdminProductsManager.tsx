import { useState } from 'react';
import { Check, CheckCircle2, Package, Power, RefreshCw } from 'lucide-react';
import { formatKg, getProductStockStatus } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import type { Product } from '../types';

interface AdminProductsManagerProps {
  products: Product[];
  onUpdateAvailability: (productId: string, isAvailable: boolean) => Promise<void>;
  onResetAllAvailability: () => Promise<void>;
  onNotify: (message: string) => void;
}

export function AdminProductsManager({
  products,
  onUpdateAvailability,
  onResetAllAvailability,
  onNotify,
}: AdminProductsManagerProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [resettingAll, setResettingAll] = useState(false);

  const handleToggle = async (product: Product) => {
    const nextState = product.isAvailableToday === false ? true : false;
    setUpdatingId(product.id);
    try {
      await onUpdateAvailability(product.id, nextState);
      onNotify(
        `"${product.name}" marked as ${nextState ? 'Available today' : 'Sold out today'}.`
      );
    } catch {
      onNotify(`Failed to update availability for ${product.name}.`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetAll = async () => {
    setResettingAll(true);
    try {
      await onResetAllAvailability();
      onNotify('All products marked available for today.');
    } catch {
      onNotify('Failed to reset product availability.');
    } finally {
      setResettingAll(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-products-manager">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="vb-eyebrow">Catalog &amp; Stock Control</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Products &amp; Daily Availability
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
            Toggle product availability for today. When disabled, customers see &ldquo;Sold out today&rdquo; on the public store.
          </p>
        </div>

        <button
          type="button"
          disabled={resettingAll}
          onClick={handleResetAll}
          className="vb-btn-primary px-5 py-3 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-md shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${resettingAll ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Mark everything available (Morning Reset)</span>
        </button>
      </div>

      {/* Products Table / Cards Grid */}
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' }}>
        {products.map((product) => {
          const isAvailable = product.isAvailableToday !== false;
          const isUpdating = updatingId === product.id;
          const stockStatus = getProductStockStatus(product);

          return (
            <div
              key={product.id}
              className={`vb-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 border ${
                isAvailable
                  ? 'border-[var(--border-subtle)] hover:border-[var(--brand-gold)]'
                  : 'border-[#EF4444]/40 bg-[#EF4444]/5 dark:bg-[#EF4444]/10'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[var(--bg-surface-muted)] shrink-0 border border-[var(--border-subtle)]">
                  <img
                    src={SITE_IMAGES.categories[product.imageKey]}
                    alt={product.name}
                    className={`w-full h-full object-cover ${!isAvailable ? 'grayscale opacity-50' : ''}`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--brand-accent-ink)] px-2 py-0.5 rounded-full bg-[var(--brand-surface-tint)]">
                      {product.category}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        stockStatus === 'In Stock'
                          ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                          : stockStatus === 'Low Stock'
                          ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {stockStatus} ({formatKg(product.stockKg)})
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[var(--text-primary)] mt-1 truncate">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                    {product.cutType} · {formatKg(product.stockKg)} stock
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Status Today
                  </span>
                  <span
                    className={`text-xs font-bold inline-flex items-center gap-1 ${
                      isAvailable ? 'text-[#16A34A] dark:text-[#4ADE80]' : 'text-[#DC2626] dark:text-[#F87171]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isAvailable ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-[#DC2626] dark:bg-[#F87171]'
                      }`}
                    />
                    {isAvailable ? 'Available Today' : 'Sold Out Today'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => handleToggle(product)}
                  aria-label={`Toggle availability for ${product.name}`}
                  className="min-h-[44px] min-w-[56px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] rounded-full disabled:opacity-50"
                >
                  <span
                    className={`relative inline-flex h-7 w-14 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                      isAvailable ? 'bg-[var(--brand-primary)]' : 'bg-stone-400 dark:bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        isAvailable ? 'translate-x-7' : 'translate-x-0'
                      }`}
                    >
                      {isUpdating ? (
                        <span className="w-3 h-3 border-2 border-[var(--brand-primary)] border-t-transparent rounded-full animate-spin" />
                      ) : isAvailable ? (
                        <Check className="w-3 h-3 text-[var(--brand-primary)]" />
                      ) : (
                        <Power className="w-3 h-3 text-stone-500" />
                      )}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
