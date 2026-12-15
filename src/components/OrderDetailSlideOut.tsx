import { useEffect, useState } from 'react';
import {
  Edit2,
  History,
  Lock,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Printer,
  Save,
  X,
} from 'lucide-react';
import { buildCustomerDirectWhatsAppUrl } from '../lib/adminDashboardLogic';
import {
  calculateOrderTotalWeightKg,
  formatKg,
  ORDER_STATUS_META,
  ORDER_STATUS_WORKFLOW,
  roundWeightKg,
} from '../lib/butcheryLogic';
import type {
  ClientType,
  Order,
  OrderItem,
  OrderInternalNotes,
  OrderStatus,
} from '../types';

interface OrderDetailSlideOutProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<'deducted' | 'restored' | 'none'>;
  onUpdateOrderDetails?: (
    orderId: string,
    patch: {
      deliveryAddress?: string;
      deliveryZone?: string;
      deliveryInstructions?: string;
      items?: OrderItem[];
      clientType?: ClientType;
      orderNotes?: string;
    }
  ) => Promise<void>;
  onLoadInternalNotes?: (orderId: string) => Promise<OrderInternalNotes | null>;
  onSaveInternalNotes?: (orderId: string, text: string) => Promise<void>;
  onViewOrderSlip: (order: Order) => void;
  onNotify: (message: string) => void;
}

export function OrderDetailSlideOut({
  order,
  isOpen,
  onClose,
  onUpdateStatus,
  onUpdateOrderDetails,
  onLoadInternalNotes,
  onSaveInternalNotes,
  onViewOrderSlip,
  onNotify,
}: OrderDetailSlideOutProps) {
  const [internalNotesText, setInternalNotesText] = useState('');
  const [internalNotesMeta, setInternalNotesMeta] = useState<OrderInternalNotes | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);

  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [editAddress, setEditAddress] = useState('');
  const [editZone, setEditZone] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editOrderNotes, setEditOrderNotes] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const [itemsDraft, setItemsDraft] = useState<OrderItem[]>([]);
  const [isEditingWeights, setIsEditingWeights] = useState(false);
  const [savingWeights, setSavingWeights] = useState(false);

  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [renderedOrder, setRenderedOrder] = useState<Order | null>(isOpen ? order : null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

    if (isOpen && order) {
      setRenderedOrder(order);
      if (prefersReduced) {
        setDrawerVisible(true);
        return;
      }
      const rafId = window.requestAnimationFrame(() => {
        setDrawerVisible(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    setDrawerVisible(false);
    if (prefersReduced) {
      setRenderedOrder(null);
      return;
    }
    const timeoutId = window.setTimeout(() => {
      setRenderedOrder(null);
    }, 240);
    return () => window.clearTimeout(timeoutId);
  }, [isOpen, order]);

  useEffect(() => {
    if (!order || !isOpen) return;

    setEditAddress(order.deliveryAddress);
    setEditZone(order.deliveryZone);
    setEditInstructions(order.deliveryInstructions);
    setEditOrderNotes(order.orderNotes);
    setIsEditingAddress(false);

    setItemsDraft(order.items.map((it) => ({ ...it })));
    setIsEditingWeights(false);

    setInternalNotesText('');
    setInternalNotesMeta(null);
    setNotesDirty(false);

    if (onLoadInternalNotes) {
      onLoadInternalNotes(order.id).then((notes) => {
        if (notes) {
          setInternalNotesText(notes.text);
          setInternalNotesMeta(notes);
        }
      });
    }
  }, [order, isOpen, onLoadInternalNotes]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeOrder = isOpen && order ? order : renderedOrder;
  if (!activeOrder) return null;

  const currentStatusMeta = ORDER_STATUS_META[activeOrder.status] ?? ORDER_STATUS_META.New;
  const totalWeightKg = calculateOrderTotalWeightKg(activeOrder.items);

  const telHref = `tel:${activeOrder.customerPhone.replace(/\s+/g, '')}`;
  const whatsappUrl = buildCustomerDirectWhatsAppUrl(
    activeOrder.customerPhone,
    activeOrder.orderNumber,
    activeOrder.customerName
  );

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    if (updatingStatus || nextStatus === activeOrder.status) return;
    setUpdatingStatus(true);
    try {
      const stockAction = await onUpdateStatus(activeOrder.id, nextStatus);
      if (stockAction === 'restored') {
        onNotify(`Status updated to ${nextStatus}. Ordered weights restored to inventory.`);
      } else if (stockAction === 'deducted') {
        onNotify(`Status updated to ${nextStatus}. Ordered weights deducted from inventory.`);
      } else {
        onNotify(`Order status updated to ${nextStatus}.`);
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!onUpdateOrderDetails) return;
    setSavingAddress(true);
    try {
      await onUpdateOrderDetails(activeOrder.id, {
        deliveryAddress: editAddress.trim().slice(0, 200),
        deliveryZone: editZone.trim().slice(0, 100),
        deliveryInstructions: editInstructions.trim().slice(0, 240),
        orderNotes: editOrderNotes.trim().slice(0, 500),
      });
      setIsEditingAddress(false);
      onNotify('Order location and notes updated.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSaveWeights = async () => {
    if (!onUpdateOrderDetails) return;
    setSavingWeights(true);
    try {
      await onUpdateOrderDetails(activeOrder.id, {
        items: itemsDraft.map((item) => ({
          ...item,
          weightKg: roundWeightKg(item.weightKg),
        })),
      });
      setIsEditingWeights(false);
      onNotify('Order item weights updated.');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!onSaveInternalNotes) return;
    setSavingNotes(true);
    try {
      await onSaveInternalNotes(activeOrder.id, internalNotesText.trim());
      setNotesDirty(false);
      onNotify('Internal staff notes saved.');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-all duration-240 ease-out ${
        drawerVisible
          ? 'bg-black/60 backdrop-blur-[3px] opacity-100'
          : 'bg-black/0 backdrop-blur-none opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-drawer-title"
      data-testid="order-details-slideout"
    >
      <button
        type="button"
        aria-label="Close order details drawer"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <div
        className={`w-full max-w-xl bg-[var(--bg-surface)] text-[var(--text-primary)] h-full flex flex-col shadow-2xl border-l border-[var(--brand-gold)]/35 overflow-hidden transform transition-transform duration-240 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          drawerVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Top Header */}
        <div className="px-6 py-4 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/30 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="order-details-drawer-title"
                className="font-mono tabular-nums font-bold text-base sm:text-lg text-white"
              >
                {activeOrder.orderNumber}
              </h2>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  activeOrder.clientType === 'Hotel'
                    ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/60'
                    : 'bg-white/15 text-white'
                }`}
              >
                {activeOrder.clientType}
              </span>
              <span className="text-[11px] text-white/70 hidden sm:inline">
                {activeOrder.source === 'inquiry' ? 'Inquiry Form' : 'Cart Order'}
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">
              Logged {new Date(activeOrder.createdAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewOrderSlip(activeOrder)}
              aria-label="Print order slip"
              className="min-h-[44px] px-3.5 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-[0.97]"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print slip</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer active:scale-[0.95]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-[var(--bg-canvas)] transition-colors duration-200">
          {/* Quick Communication Actions */}
          <div className="vb-card rounded-2xl p-4 border border-[var(--brand-gold)]/25">
            <p className="vb-eyebrow mb-2.5">Contact &amp; Dispatch Shortcuts</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={telHref}
                data-testid="order-call-button"
                className="vb-btn-outline min-h-[44px] px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Call ({activeOrder.customerPhone})</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="order-whatsapp-button"
                className="vb-btn-primary min-h-[44px] px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Workflow Status Switcher */}
          <div className="vb-card rounded-2xl p-4 border border-[var(--brand-gold)]/25">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="vb-eyebrow">Workflow Status</span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border transition-colors duration-300 ${currentStatusMeta.textClass} ${currentStatusMeta.bgClass} ${currentStatusMeta.borderClass}`}
              >
                Current: {activeOrder.status}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5" role="group" aria-label="Update order status">
              {ORDER_STATUS_WORKFLOW.map((statusOption) => {
                const isSelected = activeOrder.status === statusOption;
                const meta = ORDER_STATUS_META[statusOption];
                return (
                  <button
                    key={statusOption}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange(statusOption)}
                    data-testid={`status-button-${statusOption.toLowerCase()}`}
                    className={`min-h-[44px] px-2 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200 cursor-pointer active:scale-[0.97] ${
                      isSelected
                        ? `${meta.bgClass} ${meta.textClass} ${meta.borderClass} ring-2 ring-[var(--text-primary)]/35`
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--brand-gold)]/55 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {statusOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer & Delivery Schedule */}
          <div className="vb-card rounded-2xl p-5 space-y-4 border border-[var(--brand-gold)]/25">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{activeOrder.customerName}</h3>
                <p className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">{activeOrder.customerPhone}</p>
              </div>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {activeOrder.clientType} Delivery
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Delivery Location &amp; Instructions
                </span>
                {!isEditingAddress ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingAddress(true)}
                    className="text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingAddress(false)}
                      className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingAddress}
                      onClick={() => void handleSaveAddress()}
                      className="vb-btn-primary px-3 py-1 text-xs cursor-pointer"
                    >
                      {savingAddress ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                )}
              </div>

              {!isEditingAddress ? (
                <div className="rounded-xl vb-surface-muted p-3 text-xs space-y-1 text-[var(--text-secondary)]">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {activeOrder.deliveryZone}
                  </p>
                  <p>{activeOrder.deliveryAddress}</p>
                  {activeOrder.deliveryInstructions && (
                    <p className="text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                      Note: {activeOrder.deliveryInstructions}
                    </p>
                  )}
                  <p className="text-[var(--brand-accent-ink)] font-medium pt-1">
                    Slot: {activeOrder.deliveryDate} · {activeOrder.deliverySlot}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pt-1 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Region</label>
                    <input
                      type="text"
                      value={editZone}
                      onChange={(e) => setEditZone(e.target.value)}
                      className="vb-input w-full px-3 py-1.5 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Address / Landmark</label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="vb-input w-full px-3 py-1.5 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Drop-off Instructions</label>
                    <input
                      type="text"
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      className="vb-input w-full px-3 py-1.5 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Order Notes</label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={editOrderNotes}
                      onChange={(e) => setEditOrderNotes(e.target.value)}
                      className="vb-input w-full px-3 py-1.5 rounded-xl text-sm resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ordered Cuts & Weights */}
          <div className="vb-card rounded-2xl p-5 space-y-3 border border-[var(--brand-gold)]/25">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Ordered Cuts &amp; Weights</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Total Weight: <span className="font-mono font-bold text-[var(--brand-accent-ink)]">{formatKg(totalWeightKg)}</span>
                </p>
              </div>

              {!isEditingWeights ? (
                <button
                  type="button"
                  onClick={() => setIsEditingWeights(true)}
                  className="text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Adjust kg</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setItemsDraft(activeOrder.items.map((it) => ({ ...it })));
                      setIsEditingWeights(false);
                    }}
                    className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingWeights}
                    onClick={() => void handleSaveWeights()}
                    className="vb-btn-primary px-3 py-1 text-xs cursor-pointer"
                  >
                    {savingWeights ? 'Saving...' : 'Save'}
                  </button>
                </div>
              )}
            </div>

            <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] pt-1">
              {(isEditingWeights ? itemsDraft : activeOrder.items).map((item, idx) => (
                <li key={`${item.productId}-${idx}`} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text-primary)] truncate">{item.productName}</p>
                    <p className="text-[var(--text-muted)]">{item.category}</p>
                    {item.prepNotes && (
                      <p className="text-[var(--brand-accent-ink)] mt-0.5">Prep: {item.prepNotes}</p>
                    )}
                  </div>

                  {isEditingWeights ? (
                    <div className="inline-flex items-center border border-[var(--border-strong)] rounded-full vb-surface-muted overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...itemsDraft];
                          next[idx] = { ...next[idx], weightKg: Math.max(0.25, roundWeightKg(next[idx].weightKg - 0.5)) };
                          setItemsDraft(next);
                        }}
                        className="w-7 h-7 inline-flex items-center justify-center hover:bg-[var(--border-subtle)] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                        {formatKg(item.weightKg)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...itemsDraft];
                          next[idx] = { ...next[idx], weightKg: roundWeightKg(next[idx].weightKg + 0.5) };
                          setItemsDraft(next);
                        }}
                        className="w-7 h-7 inline-flex items-center justify-center hover:bg-[var(--border-subtle)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)] shrink-0">
                      {formatKg(item.weightKg)}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {activeOrder.orderNotes && (
              <div className="rounded-xl vb-surface-muted p-3 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)] mb-0.5">Customer Inquiry Notes</p>
                <p className="whitespace-pre-wrap">{activeOrder.orderNotes}</p>
              </div>
            )}
          </div>

          {/* Internal Staff Notes Card */}
          <div className="vb-card rounded-2xl p-5 space-y-3 border border-[var(--brand-gold)]/25">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[var(--brand-accent-ink)]">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="vb-eyebrow">Internal Staff Notes (Private)</span>
              </div>
              {internalNotesMeta && (
                <span className="text-[10px] text-[var(--text-muted)] font-mono">
                  Updated by {internalNotesMeta.updatedByName}
                </span>
              )}
            </div>

            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              These notes are strictly private to approved Victoria Butcheries staff. Customers never see this section.
            </p>

            <textarea
              rows={3}
              maxLength={2000}
              value={internalNotesText}
              onChange={(e) => {
                setInternalNotesText(e.target.value);
                setNotesDirty(true);
              }}
              placeholder="e.g. Called customer at 10:15 AM. Wants beef bone-in cut into 2-inch chunks. Rider will drop off at back kitchen entrance. Confirmed cash on delivery."
              className="vb-input w-full px-3.5 py-2.5 text-xs rounded-xl resize-none"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] text-[var(--text-muted)]">
                {2000 - internalNotesText.length} characters remaining
              </span>

              <button
                type="button"
                disabled={savingNotes || !notesDirty}
                onClick={() => void handleSaveNotes()}
                data-testid="save-internal-notes-button"
                className="vb-btn-primary min-h-[44px] px-4 py-2 text-xs disabled:opacity-40 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
              </button>
            </div>
          </div>

          {/* Status History Audit Trail */}
          {activeOrder.statusHistory && activeOrder.statusHistory.length > 0 && (
            <div className="vb-card rounded-2xl p-5 space-y-3 border border-[var(--brand-gold)]/25">
              <div className="flex items-center gap-1.5 text-[var(--brand-accent-ink)]">
                <History className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="vb-eyebrow">Status History</span>
              </div>

              <ol className="space-y-2 border-l-2 border-[var(--brand-gold)]/40 pl-3.5">
                {[...activeOrder.statusHistory].reverse().map((entry, idx) => {
                  const meta = ORDER_STATUS_META[entry.status] ?? ORDER_STATUS_META.New;
                  return (
                    <li key={`${entry.status}-${entry.time}-${idx}`} className="text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`font-semibold ${meta.textClass}`}>{entry.status}</span>
                        <span className="text-[11px] text-[var(--text-muted)] truncate">
                          by {entry.adminName || (entry.adminUid === 'customer' ? 'Customer' : entry.adminUid)}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                        {new Date(entry.time).toLocaleString('en-KE', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
