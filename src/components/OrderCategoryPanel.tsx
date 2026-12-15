import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  canOrderWeight,
  formatKg,
  getDefaultCutForCategory,
  getProductsForCategory,
  getProductStockStatus,
  PRESET_WEIGHTS_KG,
} from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import type { CartItem, ImageKey, MeatCategory, Product } from '../types';

interface OrderCategoryPanelProps {
  category: MeatCategory | null;
  products: Product[];
  cart: CartItem[];
  onClose: () => void;
  onAddToCart: (product: Product, weightKg: number, prepNotes: string) => void;
}

const CATEGORY_IMAGE_KEY: Record<MeatCategory, ImageKey> = {
  Beef: 'beef',
  Goat: 'goat',
  Chicken: 'chicken',
  Pork: 'pork',
};

export function OrderCategoryPanel({
  category,
  products,
  cart,
  onClose,
  onAddToCart,
}: OrderCategoryPanelProps) {
  const [selectedCutId, setSelectedCutId] = useState<string>('');
  const [weightInput, setWeightInput] = useState<string>('1');
  const [prepNotes, setPrepNotes] = useState<string>('');

  const categoryProducts = category
    ? getProductsForCategory(products, category)
    : [];

  useEffect(() => {
    if (!category) return;
    const defaultCut = getDefaultCutForCategory(products, category);
    setSelectedCutId(defaultCut?.id ?? '');
    setWeightInput('1');
    setPrepNotes('');
  }, [category, products]);

  useEffect(() => {
    if (!category) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [category, onClose]);

  if (!category) return null;

  const selectedProduct =
    categoryProducts.find((p) => p.id === selectedCutId) ??
    categoryProducts[0] ??
    null;

  const inCartKg = selectedProduct
    ? cart
        .filter((item) => item.productId === selectedProduct.id)
        .reduce((sum, item) => sum + item.weightKg, 0)
    : 0;

  const parsedWeight = parseFloat(weightInput);
  const validWeight =
    Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : 0;

  const orderCheck = selectedProduct
    ? canOrderWeight(selectedProduct, validWeight, inCartKg)
    : { allowed: false, reason: 'Please select an available cut.' };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !orderCheck.allowed) return;
    onAddToCart(selectedProduct, validWeight, prepNotes.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-panel-title"
      data-testid="order-category-panel"
    >
      <button
        type="button"
        aria-label="Close order panel overlay"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <div className="w-full max-w-lg bg-[var(--bg-surface)] text-[var(--text-primary)] h-full flex flex-col shadow-2xl overflow-hidden border-l border-[var(--border-subtle)] transition-colors duration-200">
        {/* Panel Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={SITE_IMAGES.categories[CATEGORY_IMAGE_KEY[category]]}
              alt=""
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0"
            />
            <div className="min-w-0">
              <p className="vb-eyebrow">Add to Order</p>
              <h2
                id="order-panel-title"
                className="font-display text-xl font-bold text-[var(--text-primary)] truncate"
              >
                {category}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order panel"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="order-category-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
        >
          {/* Step 1: Select Cut */}
          <fieldset>
            <legend className="text-xs font-semibold tracking-wide text-[var(--text-primary)] mb-2.5">
              1. Choose your {category.toLowerCase()} cut
            </legend>
            {categoryProducts.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-5 text-center space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  No {category.toLowerCase()} cuts listed right now
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Our butchers are updating today&rsquo;s list. Reach us on WhatsApp or Phone for custom {category.toLowerCase()} cuts.
                </p>
              </div>
            ) : (
            <div className="space-y-2.5">
              {categoryProducts.map((cut) => {
                const isSoldOutToday =
                  cut.availableToday === false || cut.isAvailableToday === false;
                const status = isSoldOutToday ? 'Sold out today' : getProductStockStatus(cut);
                const disabled = status === 'Out of Stock' || isSoldOutToday;
                const isSelected = selectedProduct?.id === cut.id;

                return (
                  <label
                    key={cut.id}
                    className={`block rounded-2xl border p-3.5 transition-colors ${
                      disabled
                        ? 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] opacity-50 grayscale cursor-not-allowed'
                        : isSelected
                        ? 'bg-[var(--brand-surface-tint)] border-[var(--brand-gold)] ring-1 ring-[var(--brand-gold)] cursor-pointer'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="selected-cut"
                        value={cut.id}
                        checked={isSelected}
                        disabled={disabled}
                        onChange={() => setSelectedCutId(cut.id)}
                        className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {cut.name}
                          </span>
                          <span
                            className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                              isSoldOutToday
                                ? 'text-[#DC2626] dark:text-[#F87171] font-bold'
                                : status === 'Out of Stock'
                                ? 'text-[#991B1B] dark:text-[#FCA5A5]'
                                : status === 'Low Stock'
                                ? 'text-[#9A5B13] dark:text-[#FCD34D]'
                                : 'text-[#1E6B3A] dark:text-[#86EFAC]'
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                          {cut.description}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
            )}
          </fieldset>

          {/* Step 2: Quantity in kg */}
          <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
            <p className="text-xs font-semibold tracking-wide text-[var(--text-primary)]">
              2. Quantity (kg)
            </p>

            <div
              className="grid grid-cols-4 gap-2"
              role="group"
              aria-label={`Preset kilogram weights for ${category}`}
            >
              {PRESET_WEIGHTS_KG.map((kg) => {
                const isSelected = validWeight === kg;
                const disabledPreset =
                  !selectedProduct ||
                  selectedProduct.isOutOfStock ||
                  kg > selectedProduct.stockKg;

                return (
                  <button
                    key={kg}
                    type="button"
                    disabled={disabledPreset}
                    onClick={() => setWeightInput(String(kg))}
                    className={`min-h-[42px] px-2 py-2 rounded-full text-xs font-mono tabular-nums font-semibold border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--brand-gold)]'
                    }`}
                  >
                    {kg} kg
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="order-panel-weight"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Or enter custom quantity in kg
              </label>
              <input
                id="order-panel-weight"
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0.25"
                max={Math.max(0.25, selectedProduct?.stockKg ?? 50)}
                disabled={
                  !selectedProduct ||
                  getProductStockStatus(selectedProduct) === 'Out of Stock'
                }
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="e.g. 1.5"
                className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl disabled:opacity-50"
              />
            </div>

            {inCartKg > 0 && (
              <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                Already in cart for this cut: {formatKg(inCartKg)}
              </p>
            )}

            {!orderCheck.allowed && (
              <p className="text-xs font-medium text-[var(--text-error)]" role="alert">
                {orderCheck.reason}
              </p>
            )}
          </div>

          {/* Step 3: Preparation Notes */}
          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <label
              htmlFor="order-panel-notes"
              className="block text-xs font-semibold tracking-wide text-[var(--text-primary)] mb-1.5"
            >
              3. Preparation Notes (optional)
            </label>
            <textarea
              id="order-panel-notes"
              rows={3}
              maxLength={160}
              disabled={
                !selectedProduct ||
                getProductStockStatus(selectedProduct) === 'Out of Stock'
              }
              value={prepNotes}
              onChange={(e) => setPrepNotes(e.target.value)}
              placeholder="e.g. Cut into small stew cubes, keep fat on, mince twice, pack in 1 kg portions"
              className="vb-input w-full px-3.5 py-2.5 text-sm rounded-xl disabled:opacity-50 resize-none"
            />
          </div>
        </form>

        {/* Sticky Panel Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]">
          <button
            type="submit"
            form="order-category-form"
            disabled={!orderCheck.allowed}
            className="vb-btn-primary w-full min-h-[48px] px-5 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {orderCheck.allowed
                ? `Add ${formatKg(validWeight)} to Cart`
                : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
