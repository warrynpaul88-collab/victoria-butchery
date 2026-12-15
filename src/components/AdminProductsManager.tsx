import { useState } from 'react';
import {
  Check,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Package,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { MEAT_CATEGORIES } from '../lib/butcheryLogic';
import { SITE_IMAGES } from '../lib/images';
import type { ImageKey, MeatCategory, Product, ProductFormInput } from '../types';

interface AdminProductsManagerProps {
  products: Product[];
  productsLoading?: boolean;
  onAddProduct?: (input: ProductFormInput) => Promise<void>;
  onUpdateProduct?: (productId: string, input: ProductFormInput) => Promise<void>;
  onDeleteProduct?: (productId: string) => Promise<void>;
  onUpdateAvailability: (productId: string, isAvailable: boolean) => Promise<void>;
  onUpdateVisibility?: (productId: string, visible: boolean) => Promise<void>;
  onResetAllAvailability: () => Promise<void>;
  onNotify: (message: string) => void;
}

const DEFAULT_IMAGE_KEY_FOR_CATEGORY: Record<MeatCategory, ImageKey> = {
  Beef: 'beef',
  Goat: 'goat',
  Chicken: 'chicken',
  Pork: 'pork',
};

const EMPTY_FORM: ProductFormInput = {
  name: '',
  category: 'Beef',
  description: '',
  cuts: [],
  imageUrl: '',
  imageKey: 'beef',
  visible: true,
  availableToday: true,
};

export function AdminProductsManager({
  products,
  productsLoading = false,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateAvailability,
  onUpdateVisibility,
  onResetAllAvailability,
  onNotify,
}: AdminProductsManagerProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [resettingAll, setResettingAll] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ProductFormInput>(EMPTY_FORM);
  const [cutsText, setCutsText] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  const openAddModal = () => {
    setEditingProductId(null);
    setFormState(EMPTY_FORM);
    setCutsText('Standard Cut');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProductId(product.id);
    const cutsList =
      product.cuts && product.cuts.length > 0
        ? product.cuts
        : product.cutType
        ? [product.cutType]
        : ['Standard Cut'];
    setFormState({
      id: product.id,
      name: product.name,
      category: product.category,
      description: product.description,
      cuts: cutsList,
      imageUrl: product.imageUrl ?? '',
      imageKey: product.imageKey,
      visible: product.visible !== false && product.isVisible !== false,
      availableToday:
        product.availableToday !== false && product.isAvailableToday !== false,
    });
    setCutsText(cutsList.join(', '));
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.description.trim()) {
      onNotify('Please enter a product name and short description.');
      return;
    }
    const parsedCuts = cutsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const payload: ProductFormInput = {
      ...formState,
      cuts: parsedCuts.length > 0 ? parsedCuts : ['Standard Cut'],
      imageKey: DEFAULT_IMAGE_KEY_FOR_CATEGORY[formState.category],
    };

    setSavingProduct(true);
    try {
      if (editingProductId && onUpdateProduct) {
        await onUpdateProduct(editingProductId, payload);
        onNotify(`Updated "${payload.name}".`);
      } else if (onAddProduct) {
        await onAddProduct(payload);
        onNotify(`Added "${payload.name}" to catalog.`);
      }
      setModalOpen(false);
    } catch {
      onNotify('Could not save product. Check your connection and admin permissions.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!onDeleteProduct) return;
    setUpdatingId(product.id);
    try {
      await onDeleteProduct(product.id);
      onNotify(`Removed "${product.name}" from catalog.`);
    } catch {
      onNotify(`Failed to remove ${product.name}.`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggle = async (product: Product) => {
    const currentlyAvailable =
      product.availableToday !== false && product.isAvailableToday !== false;
    const nextState = !currentlyAvailable;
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

  const handleToggleVisibility = async (product: Product) => {
    if (!onUpdateVisibility) return;
    const currentlyVisible = product.visible !== false && product.isVisible !== false;
    const nextVisible = !currentlyVisible;
    setUpdatingId(product.id);
    try {
      await onUpdateVisibility(product.id, nextVisible);
      onNotify(
        `"${product.name}" is now ${nextVisible ? 'visible on public store' : 'hidden from public store'}.`
      );
    } catch {
      onNotify(`Failed to update visibility for ${product.name}.`);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetAll = async () => {
    if (products.length === 0) return;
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="vb-eyebrow">Catalog &amp; Daily Status</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Products &amp; Daily Availability
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
            Manage meat cuts shown on the public store. Unavailable items appear as &ldquo;Sold out today&rdquo;, and hidden items are visible only to staff.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onAddProduct && (
            <button
              type="button"
              onClick={openAddModal}
              data-testid="add-product-button"
              className="vb-btn-outline px-4 py-2.5 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Product</span>
            </button>
          )}

          <button
            type="button"
            disabled={resettingAll || products.length === 0}
            onClick={handleResetAll}
            data-testid="mark-all-available-button"
            className="vb-btn-primary px-5 py-2.5 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-md shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${resettingAll ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Mark everything available</span>
          </button>
        </div>
      </div>

      {productsLoading ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="vb-admin-card rounded-2xl p-5 h-44 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div
          className="vb-admin-card rounded-2xl p-10 sm:p-12 text-center max-w-2xl mx-auto"
          data-testid="products-empty-state"
        >
          <div className="w-12 h-12 rounded-full bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40 flex items-center justify-center mx-auto">
            <Package className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No products in catalog yet
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Add your fresh beef, goat, chicken, or pork cuts to display them on the public storefront.
          </p>
          {onAddProduct && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 vb-btn-primary min-h-[44px] px-5 py-2.5 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add first product</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' }}
        >
          {products.map((product) => {
            const isAvailable =
              product.availableToday !== false && product.isAvailableToday !== false;
            const isVisible = product.visible !== false && product.isVisible !== false;
            const isUpdating = updatingId === product.id;
            const resolvedImg = product.imageUrl || SITE_IMAGES.categories[product.imageKey];
            const cutsLabel =
              product.cuts && product.cuts.length > 0
                ? product.cuts.join(', ')
                : product.cutType;

            return (
              <div
                key={product.id}
                data-testid={`admin-product-card-${product.id}`}
                className={`vb-admin-card rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  !isAvailable
                    ? '!border-[#EF4444]/45 bg-[#EF4444]/5 dark:bg-[#EF4444]/10'
                    : !isVisible
                    ? 'opacity-75'
                    : ''
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[var(--bg-surface-muted)] shrink-0 border border-[var(--border-subtle)]">
                    <img
                      src={resolvedImg}
                      alt={product.name}
                      className={`w-full h-full object-cover ${!isAvailable ? 'grayscale opacity-50' : ''}`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--brand-accent-ink)] px-2 py-0.5 rounded-full bg-[var(--brand-surface-tint)]">
                        {product.category}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isVisible
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {isVisible ? 'Visible' : 'Hidden'}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] mt-1 truncate">
                      {product.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      Cuts: {cutsLabel}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  {product.description}
                </p>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Status Today
                    </span>
                    <span
                      className={`text-xs font-bold inline-flex items-center gap-1 ${
                        isAvailable
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isAvailable
                            ? 'bg-[#16A34A] dark:bg-[#4ADE80]'
                            : 'bg-[#DC2626] dark:bg-[#F87171]'
                        }`}
                      />
                      {isAvailable ? 'Available Today' : 'Sold Out Today'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onUpdateVisibility && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleToggleVisibility(product)}
                        title={isVisible ? 'Hide from public store' : 'Show on public store'}
                        aria-label={isVisible ? `Hide ${product.name}` : `Show ${product.name}`}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                      >
                        {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    )}

                    {onUpdateProduct && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => openEditModal(product)}
                        title={`Edit ${product.name}`}
                        aria-label={`Edit ${product.name}`}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}

                    {onDeleteProduct && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleDelete(product)}
                        title={`Delete ${product.name}`}
                        aria-label={`Delete ${product.name}`}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full border border-[var(--border-subtle)] hover:border-rose-500 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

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
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="vb-admin-card rounded-2xl max-w-lg w-full p-6 space-y-5 bg-[var(--bg-surface)] border border-[var(--brand-gold)]/50 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="vb-eyebrow">Catalog Item</p>
                <h2
                  id="product-modal-title"
                  className="font-display text-xl font-bold text-[var(--text-primary)] mt-0.5"
                >
                  {editingProductId ? 'Edit Product' : 'Add New Product'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product modal"
                className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={formState.name}
                  onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Prime Beef Sirloin"
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Category *
                </label>
                <select
                  value={formState.category}
                  onChange={(e) => {
                    const category = e.target.value as MeatCategory;
                    setFormState((prev) => ({
                      ...prev,
                      category,
                      imageKey: DEFAULT_IMAGE_KEY_FOR_CATEGORY[category],
                    }));
                  }}
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl cursor-pointer"
                >
                  {MEAT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Available Cuts (comma-separated) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={cutsText}
                  onChange={(e) => setCutsText(e.target.value)}
                  placeholder="e.g. Whole Cut, Steak Slices, Stew Cubes"
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Short Description *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  maxLength={280}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Freshly trimmed cut prepared to order..."
                  className="vb-input w-full px-3.5 py-2 text-sm rounded-xl resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Custom Image URL (optional)
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={formState.imageUrl}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="Leave blank to use default category photography"
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer p-3 rounded-xl vb-surface-muted border border-[var(--border-subtle)]">
                  <input
                    type="checkbox"
                    checked={formState.visible}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, visible: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--brand-primary)] rounded"
                  />
                  <span>Visible on public site</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer p-3 rounded-xl vb-surface-muted border border-[var(--border-subtle)]">
                  <input
                    type="checkbox"
                    checked={formState.availableToday}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        availableToday: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[var(--brand-primary)] rounded"
                  />
                  <span>Available today</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="vb-btn-outline min-h-[44px] px-4 py-2 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="vb-btn-primary min-h-[44px] px-5 py-2 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingProduct && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingProductId ? 'Save Changes' : 'Create Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
