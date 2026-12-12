import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Eye,
  FileText,
  Lock,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildWhatsAppOrderUrl,
  BUSINESS_INFO,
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
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);

  // Address edit state
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [editAddress, setEditAddress] = useState('');
  const [editZone, setEditZone] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  // Items weight edit state
  const [itemsDraft, setItemsDraft] = useState<OrderItem[]>([]);
  const [isEditingWeights, setIsEditingWeights] = useState(false);
  const [savingWeights, setSavingWeights] = useState(false);

  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Synchronize order state whenever a new order is opened
  useEffect(() => {
    if (!order || !isOpen) return;

    setEditAddress(order.deliveryAddress);
    setEditZone(order.deliveryZone);
    setEditInstructions(order.deliveryInstructions);
    setIsEditingAddress(false);

    setItemsDraft(order.items.map((it) => ({ ...it })));
    setIsEditingWeights(false);

    setInternalNotesText('');
    setInternalNotesMeta(null);
    setNotesDirty(false);

    if (onLoadInternalNotes) {
      setLoadingNotes(true);
      onLoadInternalNotes(order.id)
        .then((notes) => {
          if (notes) {
            setInternalNotesText(notes.text);
            setInternalNotesMeta(notes);
          }
        })
        .finally(() => setLoadingNotes(false));
    }
  }, [order, isOpen, onLoadInternalNotes]);

  // Keyboard escape listener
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

  if (!isOpen || !order) return null;

  const currentStatusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
  const totalWeightKg = calculateOrderTotalWeightKg(order.items);
  const draftTotalWeightKg = calculateOrderTotalWeightKg(itemsDraft);

  const cleanPhoneDigits = order.customerPhone.replace(/\D/g, '');
  const telHref = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
  const whatsappUrl = buildWhatsAppOrderUrl(order);

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    if (updatingStatus || nextStatus === order.status) return;
    setUpdatingStatus(true);
    try {
      const stockAction = await onUpdateStatus(order.id, nextStatus);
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
      await onUpdateOrderDetails(order.id, {
        deliveryAddress: editAddress.trim().slice(0, 200),
        deliveryZone: editZone.trim().slice(0, 100),
        deliveryInstructions: editInstructions.trim().slice(0, 240),
      });
      setIsEditingAddress(false);
      onNotify('Delivery details updated.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSaveWeights = async () => {
    if (!onUpdateOrderDetails) return;
    setSavingWeights(true);
    try {
      await onUpdateOrderDetails(order.id, {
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
      await onSaveInternalNotes(order.id, internalNotesText.trim());
      setNotesDirty(false);
      onNotify('Internal staff notes saved.');
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171412]/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-drawer-title"
      data-testid="order-details-slideout"
    >
      {/* Backdrop overlay */}
      <button
        type="button"
        aria-label="Close order details drawer"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      {/* Drawer Container */}
      <div className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl border-l border-[#E5DCCD] overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-4 bg-[#171412] text-white border-b border-[#B8935A]/35 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums font-bold text-base sm:text-lg text-[#D8C19A]">
                {order.orderNumber}
              </span>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  order.clientType === 'Hotel'
                    ? 'bg-[#6E0F1F] text-[#F8F4EC]'
                    : order.clientType === 'Supermarket'
                    ? 'bg-[#B8935A] text-[#171412]'
                    : 'bg-white/15 text-white'
                }`}
              >
                {order.clientType}
              </span>
              <span className="text-[11px] text-[#A89E92] hidden sm:inline">
                {order.source === 'inquiry' ? 'Inquiry Form' : 'Cart Order'}
              </span>
            </div>
            <p className="text-xs text-[#A89E92] mt-0.5">
              Logged {new Date(order.createdAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewOrderSlip(order)}
              aria-label="View printable slip"
              className="h-9 px-3 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#D8C19A]" aria-hidden="true" />
              <span className="hidden sm:inline">Slip</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="w-9 h-9 rounded-md inline-flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 bg-[#F8F4EC]/40">
          {/* Quick Communication Actions Bar */}
          <div className="bg-white border border-[#E5DCCD] rounded-xl p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6157] mb-2.5">
              Contact &amp; Dispatch Shortcuts
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={telHref}
                data-testid="order-call-button"
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#171412] text-white text-xs sm:text-sm font-semibold hover:bg-[#2F2A26] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Phone className="w-4 h-4 text-[#D8C19A] shrink-0" aria-hidden="true" />
                <span>Call ({order.customerPhone})</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="order-whatsapp-button"
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#6E0F1F] text-white text-xs sm:text-sm font-semibold hover:bg-[#540B17] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Workflow Status Switcher Card */}
          <div className="bg-white border border-[#E5DCCD] rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6157]">
                Workflow Status
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${currentStatusMeta.textClass} ${currentStatusMeta.bgClass} ${currentStatusMeta.borderClass}`}
              >
                Current: {order.status}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5" role="group" aria-label="Update order status">
              {ORDER_STATUS_WORKFLOW.map((statusOption) => {
                const isSelected = order.status === statusOption;
                const meta = ORDER_STATUS_META[statusOption];
                return (
                  <button
                    key={statusOption}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange(statusOption)}
                    data-testid={`status-button-${statusOption.toLowerCase()}`}
                    className={`min-h-[38px] px-2 py-1.5 rounded-md text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? `${meta.bgClass} ${meta.textClass} ${meta.borderClass} ring-2 ring-[#B8935A]/50`
                        : 'bg-[#F8F4EC] text-[#575049] border-[#E5DCCD] hover:border-[#B8935A]'
                    }`}
                  >
                    {statusOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer & Delivery Schedule */}
          <div className="bg-white border border-[#E5DCCD] rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE8DC]">
              <div>
                <h3 className="text-sm font-bold text-[#171412]">{order.customerName}</h3>
                <p className="text-xs font-mono text-[#575049] mt-0.5">{order.customerPhone}</p>
              </div>
              <span className="text-xs font-medium text-[#756A5F]">
                {order.clientType} Delivery
              </span>
            </div>

            {/* Delivery Location Section */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[#171412]">Delivery Location &amp; Instructions</span>
                {!isEditingAddress ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingAddress(true)}
                    className="text-xs font-semibold text-[#6E0F1F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingAddress(false)}
                      className="text-xs text-[#575049] hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingAddress}
                      onClick={() => void handleSaveAddress()}
                      className="px-2.5 py-1 rounded bg-[#6E0F1F] text-white text-xs font-semibold hover:bg-[#540B17] cursor-pointer"
                    >
                      {savingAddress ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                )}
              </div>

              {!isEditingAddress ? (
                <div className="rounded-lg bg-[#F8F4EC] p-3 text-xs space-y-1 text-[#463F39]">
                  <p className="font-semibold text-[#171412]">
                    {order.deliveryZone}
                  </p>
                  <p>{order.deliveryAddress}</p>
                  {order.deliveryInstructions && (
                    <p className="text-[#6B6157] pt-1 border-t border-[#E5DCCD]">
                      Note: {order.deliveryInstructions}
                    </p>
                  )}
                  <p className="text-[#6E0F1F] font-medium pt-1">
                    Slot: {order.deliveryDate} · {order.deliverySlot}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pt-1 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-[#575049] mb-1">Region</label>
                    <input
                      type="text"
                      value={editZone}
                      onChange={(e) => setEditZone(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8CEBE] rounded text-sm text-[#171412]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#575049] mb-1">Address / Landmark</label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8CEBE] rounded text-sm text-[#171412]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#575049] mb-1">Drop-off Instructions</label>
                    <input
                      type="text"
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8CEBE] rounded text-sm text-[#171412]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ordered Cuts & Weights (No Prices) */}
          <div className="bg-white border border-[#E5DCCD] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#171412]">Ordered Cuts &amp; Weights</h3>
                <p className="text-xs text-[#6B6157]">
                  Total Weight: <span className="font-mono font-bold text-[#6E0F1F]">{formatKg(totalWeightKg)}</span>
                </p>
              </div>

              {!isEditingWeights ? (
                <button
                  type="button"
                  onClick={() => setIsEditingWeights(true)}
                  className="text-xs font-semibold text-[#6E0F1F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Adjust kg</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setItemsDraft(order.items.map((it) => ({ ...it })));
                      setIsEditingWeights(false);
                    }}
                    className="text-xs text-[#575049] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingWeights}
                    onClick={() => void handleSaveWeights()}
                    className="px-2.5 py-1 rounded bg-[#6E0F1F] text-white text-xs font-semibold hover:bg-[#540B17] cursor-pointer"
                  >
                    {savingWeights ? 'Saving...' : 'Save'}
                  </button>
                </div>
              )}
            </div>

            <ul className="divide-y divide-[#EFE8DC] border-t border-[#EFE8DC] pt-1">
              {(isEditingWeights ? itemsDraft : order.items).map((item, idx) => (
                <li key={`${item.productId}-${idx}`} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#171412] truncate">{item.productName}</p>
                    <p className="text-[#756A5F]">{item.category}</p>
                    {item.prepNotes && (
                      <p className="text-[#6E0F1F] mt-0.5">Prep: {item.prepNotes}</p>
                    )}
                  </div>

                  {isEditingWeights ? (
                    <div className="inline-flex items-center border border-[#D8CEBE] rounded bg-[#F8F4EC] overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...itemsDraft];
                          next[idx] = { ...next[idx], weightKg: Math.max(0.25, roundWeightKg(next[idx].weightKg - 0.5)) };
                          setItemsDraft(next);
                        }}
                        className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#EFE8DC] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 font-mono tabular-nums font-semibold text-[#171412]">
                        {formatKg(item.weightKg)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...itemsDraft];
                          next[idx] = { ...next[idx], weightKg: roundWeightKg(next[idx].weightKg + 0.5) };
                          setItemsDraft(next);
                        }}
                        className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#EFE8DC] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="font-mono tabular-nums font-bold text-sm text-[#171412] shrink-0">
                      {formatKg(item.weightKg)}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {order.orderNotes && (
              <div className="rounded bg-[#F8F4EC] p-3 text-xs text-[#575049] border border-[#E5DCCD]">
                <p className="font-semibold text-[#171412] mb-0.5">Customer Inquiry Notes</p>
                <p className="whitespace-pre-wrap">{order.orderNotes}</p>
              </div>
            )}
          </div>

          {/* Strictly Private Internal Notes Card */}
          <div className="bg-white border border-[#E5DCCD] rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#6E0F1F]">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Internal Staff Notes (Private)
                </span>
              </div>
              {internalNotesMeta && (
                <span className="text-[10px] text-[#756A5F] font-mono">
                  Updated by {internalNotesMeta.updatedByName}
                </span>
              )}
            </div>

            <p className="text-[11px] text-[#6B6157] leading-relaxed">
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
              className="w-full px-3.5 py-2.5 text-xs bg-[#F8F4EC] border border-[#D8CEBE] rounded-lg text-[#171412] placeholder:text-[#8C8277] focus:outline-none focus:border-[#6E0F1F] resize-none"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] text-[#8C8277]">
                {2000 - internalNotesText.length} characters remaining
              </span>

              <button
                type="button"
                disabled={savingNotes || !notesDirty}
                onClick={() => void handleSaveNotes()}
                data-testid="save-internal-notes-button"
                className="min-h-[36px] px-3.5 py-1.5 rounded-md bg-[#6E0F1F] text-white text-xs font-semibold hover:bg-[#540B17] disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingNotes ? 'Saving...' : 'Save Notes'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
