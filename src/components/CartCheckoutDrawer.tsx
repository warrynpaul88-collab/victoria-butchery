import { useState } from 'react';
import { Mail, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  calculateCartTotals,
  CLIENT_TYPES,
  DELIVERY_SLOTS,
  DELIVERY_ZONES,
  formatKg,
  roundWeightKg,
  validateCheckoutForm,
} from '../lib/butcheryLogic';
import type {
  CartItem,
  CheckoutFormInput,
  ClientType,
  DeliveryTimeSlot,
  DispatchChannel,
  Product,
  ValidationErrors,
} from '../types';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateWeight: (cartItemId: string, weightKg: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onSubmitOrder: (form: CheckoutFormInput) => Promise<void>;
}

export function CartCheckoutDrawer({
  isOpen,
  cart,
  products,
  onClose,
  onUpdateWeight,
  onRemoveItem,
  onSubmitOrder,
}: CartCheckoutDrawerProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [clientType, setClientType] = useState<ClientType>('Household');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<string>(DELIVERY_ZONES[0]);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(todayIso);
  const [deliverySlot, setDeliverySlot] = useState<DeliveryTimeSlot>(DELIVERY_SLOTS[0]);
  const [channel, setChannel] = useState<DispatchChannel>('whatsapp');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const totals = calculateCartTotals(cart);

  const getMaxWeightForItem = (item: CartItem): number => {
    const prod = products.find((p) => p.id === item.productId);
    if (!prod) return item.weightKg;
    const otherWeight = cart
      .filter((c) => c.productId === item.productId && c.id !== item.id)
      .reduce((sum, c) => sum + c.weightKg, 0);
    return roundWeightKg(Math.max(0.25, prod.stockKg - otherWeight));
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const formData: CheckoutFormInput = {
      clientType,
      customerName,
      customerPhone,
      deliveryZone,
      deliveryAddress,
      deliveryInstructions,
      deliveryDate,
      deliverySlot,
      channel,
    };

    const validationErrors = validateCheckoutForm(formData);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmitOrder(formData);
      setClientType('Household');
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
      setDeliveryInstructions('');
      setErrors({});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171412]/60"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      data-testid="cart-checkout-drawer"
    >
      {/* Backdrop click target */}
      <button
        type="button"
        aria-label="Close order cart overlay"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      {/* Drawer Panel */}
      <div className="w-full max-w-2xl bg-white h-full flex flex-col shadow-2xl overflow-hidden border-l border-[#E5DCCD]">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E5DCCD] flex items-center justify-between gap-4 bg-[#F8F4EC]">
          <div>
            <h2 id="cart-drawer-title" className="font-display text-xl font-bold text-[#171412]">
              Your Meat Order Cart
            </h2>
            <p className="text-xs text-[#6B6157] font-mono tabular-nums mt-0.5">
              {cart.length} {cart.length === 1 ? 'cut' : 'cuts'} · {formatKg(totals.totalWeightKg)} total
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order cart"
            className="w-10 h-10 rounded-md inline-flex items-center justify-center text-[#575049] hover:bg-white hover:text-[#171412] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-10 h-10 text-[#B8935A] mx-auto" aria-hidden="true" />
              <p className="mt-4 text-base font-semibold text-[#171412]">
                Your meat cart is empty
              </p>
              <p className="mt-1 text-sm text-[#575049]">
                Select beef, goat, chicken, or pork from our Products section to begin.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 px-5 py-2.5 min-h-[44px] rounded-md bg-[#6E0F1F] text-white text-sm font-semibold hover:bg-[#540B17] cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <>
              {/* Cart Items List */}
              <ul className="divide-y divide-[#EFE8DC] border-y border-[#E5DCCD]">
                {cart.map((item) => {
                  const maxKg = getMaxWeightForItem(item);
                  return (
                    <li key={item.id} className="py-4 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#171412]">{item.productName}</p>
                          <p className="text-xs text-[#756A5F] mt-0.5">
                            {item.category} · Cut fresh to order
                          </p>
                          {item.prepNotes && (
                            <p className="mt-1 text-xs text-[#463F39]">
                              Prep: {item.prepNotes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.productName} from cart`}
                          className="p-2 rounded text-[#756A5F] hover:text-[#6E0F1F] hover:bg-[#F8F4EC] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 pt-1">
                        <div className="inline-flex items-center border border-[#D8CEBE] rounded-md overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWeight(item.id, roundWeightKg(item.weightKg - 0.5))
                            }
                            aria-label={`Decrease weight for ${item.productName}`}
                            className="w-9 h-9 inline-flex items-center justify-center bg-[#F8F4EC] text-[#171412] hover:bg-[#EFE8DC] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-mono tabular-nums font-semibold text-[#171412]">
                            {formatKg(item.weightKg)}
                          </span>
                          <button
                            type="button"
                            disabled={item.weightKg + 0.5 > maxKg}
                            onClick={() =>
                              onUpdateWeight(
                                item.id,
                                Math.min(maxKg, roundWeightKg(item.weightKg + 0.5))
                              )
                            }
                            aria-label={`Increase weight for ${item.productName}`}
                            className="w-9 h-9 inline-flex items-center justify-center bg-[#F8F4EC] text-[#171412] hover:bg-[#EFE8DC] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="font-mono tabular-nums text-xs font-semibold text-[#575049]">
                          {formatKg(item.weightKg)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Weight Summary (No Prices) */}
              <div className="bg-[#F8F4EC] border border-[#E5DCCD] rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#575049]">
                  <span>Selected Cuts</span>
                  <span className="font-mono tabular-nums font-medium text-[#171412]">
                    {cart.length} {cart.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#E5DCCD] flex justify-between items-baseline">
                  <span className="font-bold text-[#171412]">Total Order Weight</span>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#6E0F1F]">
                    {formatKg(totals.totalWeightKg)}
                  </span>
                </div>
                <p className="text-xs text-[#6B6157] pt-1">
                  Our team will call you to confirm availability, final preparation, and delivery details before dispatch.
                </p>
              </div>

              {/* Checkout Form */}
              <form id="checkout-form" onSubmit={handleCheckoutSubmit} noValidate className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#171412]">
                    Delivery &amp; Order Dispatch Details
                  </h3>
                  <p className="text-xs text-[#6B6157] mt-0.5">
                    We deliver across different parts of Kenya and call to confirm every order before dispatch.
                  </p>
                </div>

                {/* Client Type Selector */}
                <fieldset>
                  <legend className="text-xs font-semibold text-[#171412] mb-2">
                    Ordering For
                  </legend>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Client type"
                  >
                    {CLIENT_TYPES.map((typeOption) => {
                      const isSelected = clientType === typeOption;
                      return (
                        <button
                          key={typeOption}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setClientType(typeOption)}
                          data-testid={`checkout-client-type-${typeOption.toLowerCase()}`}
                          className={`min-h-[42px] px-3 py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                            isSelected
                              ? 'bg-[#171412] text-white border-[#171412]'
                              : 'bg-[#F8F4EC] text-[#463F39] border-[#E5DCCD] hover:border-[#B8935A]'
                          }`}
                        >
                          {typeOption}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {/* Full Name */}
                  <div>
                    <label htmlFor="checkout-name" className="block text-xs font-semibold text-[#171412] mb-1">
                      Full Name or Business Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      maxLength={100}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Faith Wambui or Savanna Hotel"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {errors.customerName && (
                      <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                        {errors.customerName}
                      </p>
                    )}
                  </div>

                  {/* Phone / WhatsApp Number */}
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold text-[#171412] mb-1">
                      Phone / WhatsApp Number
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      maxLength={24}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. 0712 345 678 or 0115 593 115"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {errors.customerPhone && (
                      <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                        {errors.customerPhone}
                      </p>
                    )}
                  </div>

                  {/* Region in Kenya */}
                  <div>
                    <label htmlFor="checkout-zone" className="block text-xs font-semibold text-[#171412] mb-1">
                      Region in Kenya
                    </label>
                    <select
                      id="checkout-zone"
                      value={deliveryZone}
                      onChange={(e) => setDeliveryZone(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    >
                      {DELIVERY_ZONES.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                    {errors.deliveryZone && (
                      <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                        {errors.deliveryZone}
                      </p>
                    )}
                  </div>

                  {/* Preferred Delivery Date */}
                  <div>
                    <label htmlFor="checkout-date" className="block text-xs font-semibold text-[#171412] mb-1">
                      Preferred Delivery Date
                    </label>
                    <input
                      id="checkout-date"
                      type="date"
                      min={todayIso}
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {errors.deliveryDate && (
                      <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                        {errors.deliveryDate}
                      </p>
                    )}
                  </div>

                  {/* Town, Estate & Landmark - Spans 2 columns on desktop */}
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-address" className="block text-xs font-semibold text-[#171412] mb-1">
                      Town, Estate, Building &amp; Landmark
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      required
                      maxLength={200}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. Nakuru, Milimani Rd, Cedar Court House 8B"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {errors.deliveryAddress && (
                      <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                        {errors.deliveryAddress}
                      </p>
                    )}
                  </div>

                  {/* Instructions - Spans 2 columns on desktop */}
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-instructions" className="block text-xs font-semibold text-[#171412] mb-1">
                      Pin / Drop-off Instructions (optional)
                    </label>
                    <input
                      id="checkout-instructions"
                      type="text"
                      maxLength={240}
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                      placeholder="e.g. Call rider at gate, kitchen receiving entrance"
                      className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    />
                  </div>

                  {/* Delivery Time Slot - Spans 2 columns or 1 */}
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-slot" className="block text-xs font-semibold text-[#171412] mb-1">
                      Delivery Time Slot
                    </label>
                    <select
                      id="checkout-slot"
                      value={deliverySlot}
                      onChange={(e) => setDeliverySlot(e.target.value as DeliveryTimeSlot)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                    >
                      {DELIVERY_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Channel Selection */}
                <fieldset>
                  <legend className="text-xs font-semibold text-[#171412] mb-2">
                    Preferred Order Submission Channel
                  </legend>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setChannel('whatsapp')}
                      aria-pressed={channel === 'whatsapp'}
                      className={`min-h-[46px] px-3 py-2.5 rounded-md border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        channel === 'whatsapp'
                          ? 'bg-[#171412] text-white border-[#171412]'
                          : 'bg-white text-[#171412] border-[#D8CEBE] hover:border-[#B8935A]'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setChannel('email')}
                      aria-pressed={channel === 'email'}
                      className={`min-h-[46px] px-3 py-2.5 rounded-md border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        channel === 'email'
                          ? 'bg-[#171412] text-white border-[#171412]'
                          : 'bg-white text-[#171412] border-[#D8CEBE] hover:border-[#B8935A]'
                      }`}
                    >
                      <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Email</span>
                    </button>
                  </div>
                </fieldset>
              </form>
            </>
          )}
        </div>

        {/* Sticky Drawer Footer CTA */}
        {cart.length > 0 && (
          <div className="px-6 py-4 border-t border-[#E5DCCD] bg-[#F8F4EC]">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              data-testid="checkout-submit-button"
              className="w-full min-h-[48px] px-5 py-3 rounded-md bg-[#6E0F1F] text-white text-sm font-semibold hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E0F1F] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Generating Digital Order Slip...'
                : channel === 'whatsapp'
                ? `Place Order & Send via WhatsApp (${formatKg(totals.totalWeightKg)})`
                : `Place Order & Send via Email (${formatKg(totals.totalWeightKg)})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
