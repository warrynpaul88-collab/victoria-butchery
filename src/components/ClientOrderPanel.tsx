import { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MessageCircle, ShoppingBag, X } from 'lucide-react';
import {
  buildClientOrderEmailUrl,
  buildClientOrderWhatsAppUrl,
  BUSINESS_INFO,
  CLIENT_TYPES,
  DELIVERY_ZONES,
  MEAT_CATEGORIES,
  validateClientOrderInquiry,
} from '../lib/butcheryLogic';
import type {
  ClientOrderInquiryInput,
  ClientOrderValidationErrors,
  ClientType,
  DispatchChannel,
  MeatCategory,
  Order,
} from '../types';

interface ClientOrderPanelProps {
  clientType: ClientType | null;
  cartCount: number;
  onClose: () => void;
  onOpenCart: () => void;
  onSubmitInquiryOrder: (input: ClientOrderInquiryInput) => Promise<Order>;
  onNotify: (message: string) => void;
}

const CLIENT_TYPE_COPY: Record<
  ClientType,
  {
    heading: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    notesPlaceholder: string;
    submitLabel: string;
  }
> = {
  Household: {
    heading: 'Order for Home',
    subtitle:
      'Tell us the cuts and kilogram weights you need for your kitchen. Our team will call to confirm before dispatch.',
    nameLabel: 'Full Name',
    namePlaceholder: 'Your full name',
    notesPlaceholder:
      'e.g. 2 kg beef stew cubes, 1.5 kg goat choma ribs, 1 whole chicken cut into 8 pieces',
    submitLabel: 'Prepare Home Order',
  },
  Hotel: {
    heading: 'Request a Kitchen Supply Call',
    subtitle:
      'Share your kitchen cut requirements and estimated quantities. Our desk will call you to confirm specifications and delivery coordination.',
    nameLabel: 'Contact Name & Hotel / Restaurant Name',
    namePlaceholder: 'Your name and hotel or kitchen name',
    notesPlaceholder:
      'e.g. Daily or weekly beef sirloin, minced beef, goat ribs, and dressed chicken requirements',
    submitLabel: 'Request Hotel Call',
  },
  Supermarket: {
    heading: 'Discuss Retail Counter Supply',
    subtitle:
      'Share your store location and meat counter range. Our wholesale desk will follow up directly to coordinate supply.',
    nameLabel: 'Contact Name & Supermarket / Outlet Name',
    namePlaceholder: 'Your name and retail outlet name',
    notesPlaceholder:
      'e.g. Beef, goat, chicken, and pork counter supply volumes and preferred restock days',
    submitLabel: 'Send Supply Request',
  },
};

export function ClientOrderPanel({
  clientType,
  cartCount,
  onClose,
  onOpenCart,
  onSubmitInquiryOrder,
  onNotify,
}: ClientOrderPanelProps) {
  const [selectedType, setSelectedType] = useState<ClientType>('Household');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<string>(DELIVERY_ZONES[0]);
  const [locationDetails, setLocationDetails] = useState('');
  const [categories, setCategories] = useState<MeatCategory[]>(['Beef']);
  const [orderNotes, setOrderNotes] = useState('');
  const [channel, setChannel] = useState<DispatchChannel>('whatsapp');
  const [errors, setErrors] = useState<ClientOrderValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrderNumber, setSubmittedOrderNumber] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] =
    useState<ClientOrderInquiryInput | null>(null);

  useEffect(() => {
    if (!clientType) return;
    setSelectedType(clientType);
    setSubmittedRequest(null);
    setSubmittedOrderNumber(null);
    setErrors({});
  }, [clientType]);

  useEffect(() => {
    if (!clientType) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clientType, onClose]);

  if (!clientType) return null;

  const copy = CLIENT_TYPE_COPY[selectedType];

  const toggleCategory = (cat: MeatCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: ClientOrderInquiryInput = {
      clientType: selectedType,
      contactName,
      phone,
      deliveryZone,
      locationDetails,
      categories,
      orderNotes,
      channel,
    };
    const nextErrors = validateClientOrderInquiry(payload);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const createdOrder = await onSubmitInquiryOrder(payload);
      setSubmittedOrderNumber(createdOrder.orderNumber);
      setSubmittedRequest(payload);
      onNotify(
        `${selectedType} order ${createdOrder.orderNumber} received. You can also send it via WhatsApp or Email.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const waUrl = submittedRequest
    ? buildClientOrderWhatsAppUrl(submittedRequest)
    : '';
  const emailUrl = submittedRequest
    ? buildClientOrderEmailUrl(submittedRequest)
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171412]/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-order-panel-title"
      data-testid="client-order-panel"
    >
      <button
        type="button"
        aria-label="Close order form overlay"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <div className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl overflow-hidden border-l border-[#E5DCCD]">
        {/* Panel Header */}
        <div className="px-6 py-4 border-b border-[#E5DCCD] bg-[#F8F4EC] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E0F1F]">
              {selectedType} Order Form
            </p>
            <h2
              id="client-order-panel-title"
              className="font-display text-xl font-bold text-[#171412] truncate mt-0.5"
            >
              {copy.heading}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order form"
            className="w-10 h-10 rounded-md inline-flex items-center justify-center text-[#575049] hover:bg-white hover:text-[#171412] focus-visible:outline-2 focus-visible:outline-[#6E0F1F] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cartCount > 0 && !submittedRequest && (
            <div className="rounded-md bg-[#F8F4EC] border border-[#B8935A]/45 px-4 py-3 flex items-center justify-between gap-3">
              <p className="text-xs text-[#463F39]">
                You already have{' '}
                <span className="font-semibold text-[#171412]">
                  {cartCount} {cartCount === 1 ? 'cut' : 'cuts'}
                </span>{' '}
                in your order cart.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCart();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E0F1F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Cart</span>
              </button>
            </div>
          )}

          {submittedRequest ? (
            <div className="space-y-5 py-2" data-testid="client-order-confirmation">
              <div className="rounded-lg bg-[#F8F4EC] border border-[#B8935A]/50 p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-5 h-5 text-[#1E6B3A] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#171412]">
                      {submittedRequest.clientType} Request Ready to Send
                    </h3>
                    <p className="mt-1 text-sm text-[#463F39] leading-relaxed">
                      Send your formatted {submittedRequest.clientType.toLowerCase()} details directly to our desk below. We will call{' '}
                      <span className="font-mono tabular-nums font-semibold text-[#171412]">
                        {submittedRequest.phone}
                      </span>{' '}
                      to confirm.
                    </p>
                  </div>
                </div>

                <dl className="mt-4 pt-4 border-t border-[#E5DCCD] space-y-2 text-xs text-[#463F39]">
                  {submittedOrderNumber && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#756A5F]">Order Reference</dt>
                      <dd className="font-mono tabular-nums font-bold text-[#6E0F1F]">
                        {submittedOrderNumber}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#756A5F]">Client Type</dt>
                    <dd className="font-semibold text-[#171412]">
                      {submittedRequest.clientType}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#756A5F]">Contact</dt>
                    <dd className="font-semibold text-[#171412] text-right">
                      {submittedRequest.contactName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#756A5F]">Location</dt>
                    <dd className="text-right text-[#171412]">
                      {submittedRequest.deliveryZone} — {submittedRequest.locationDetails}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#756A5F]">Selection</dt>
                    <dd className="text-right text-[#171412]">
                      {submittedRequest.categories.length > 0
                        ? submittedRequest.categories.join(', ')
                        : 'To be confirmed on call'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[46px] px-4 py-2.5 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    submittedRequest.channel === 'whatsapp'
                      ? 'bg-[#6E0F1F] text-white hover:bg-[#540B17]'
                      : 'bg-[#171412] text-white hover:bg-[#2F2A26]'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send via WhatsApp</span>
                </a>

                <a
                  href={emailUrl}
                  className={`min-h-[46px] px-4 py-2.5 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    submittedRequest.channel === 'email'
                      ? 'bg-[#6E0F1F] text-white hover:bg-[#540B17]'
                      : 'bg-white text-[#171412] border border-[#D8CEBE] hover:border-[#B8935A]'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send via Email</span>
                </a>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setSubmittedRequest(null)}
                  className="font-semibold text-[#575049] hover:text-[#171412] underline cursor-pointer"
                >
                  Edit details
                </button>
                <span className="font-mono tabular-nums text-[#756A5F]">
                  Desk: {BUSINESS_INFO.primaryPhoneDisplay}
                </span>
              </div>
            </div>
          ) : (
            <form
              id="client-order-form"
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4"
            >
              <p className="text-sm text-[#575049] leading-relaxed">
                {copy.subtitle}
              </p>

              {/* Client Type Selector */}
              <fieldset>
                <legend className="text-xs font-semibold text-[#171412] mb-2">
                  Client Type
                </legend>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Client type"
                >
                  {CLIENT_TYPES.map((typeOption) => {
                    const isSelected = selectedType === typeOption;
                    return (
                      <button
                        key={typeOption}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSelectedType(typeOption)}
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

              <div>
                <label
                  htmlFor="client-contact-name"
                  className="block text-xs font-semibold text-[#171412] mb-1"
                >
                  {copy.nameLabel}
                </label>
                <input
                  id="client-contact-name"
                  type="text"
                  required
                  maxLength={100}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                />
                {errors.contactName && (
                  <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                    {errors.contactName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="client-phone"
                  className="block text-xs font-semibold text-[#171412] mb-1"
                >
                  Phone / WhatsApp Number
                </label>
                <input
                  id="client-phone"
                  type="tel"
                  required
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0712 345 678 or 0115 593 115"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="client-region"
                  className="block text-xs font-semibold text-[#171412] mb-1"
                >
                  Region in Kenya
                </label>
                <select
                  id="client-region"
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

              <div>
                <label
                  htmlFor="client-location"
                  className="block text-xs font-semibold text-[#171412] mb-1"
                >
                  Town, Estate, or Business Address
                </label>
                <input
                  id="client-location"
                  type="text"
                  required
                  maxLength={180}
                  value={locationDetails}
                  onChange={(e) => setLocationDetails(e.target.value)}
                  placeholder="e.g. Town, road, estate, or receiving entrance"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#171412] focus:outline-none focus:border-[#6E0F1F]"
                />
                {errors.locationDetails && (
                  <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                    {errors.locationDetails}
                  </p>
                )}
              </div>

              {/* Meat Selection Checkboxes */}
              <fieldset>
                <legend className="text-xs font-semibold text-[#171412] mb-2">
                  Meat Categories Needed
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAT_CATEGORIES.map((cat) => {
                    const checked = categories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`min-h-[40px] px-3 py-2 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#F8F4EC] border-[#6E0F1F] text-[#171412]'
                            : 'bg-white border-[#D8CEBE] text-[#575049] hover:border-[#B8935A]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat)}
                          className="accent-[#6E0F1F]"
                        />
                        <span>{cat}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="client-order-notes"
                  className="block text-xs font-semibold text-[#171412] mb-1"
                >
                  Cuts, Quantities (kg), &amp; Preparation Notes
                </label>
                <textarea
                  id="client-order-notes"
                  rows={3}
                  required
                  maxLength={400}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder={copy.notesPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CEBE] rounded-md text-[#171412] placeholder:text-[#8C8277] focus:outline-none focus:border-[#6E0F1F] resize-none"
                />
                {errors.orderNotes && (
                  <p className="mt-1 text-xs text-[#991B1B]" role="alert">
                    {errors.orderNotes}
                  </p>
                )}
              </div>

              <fieldset>
                <legend className="text-xs font-semibold text-[#171412] mb-2">
                  Preferred Channel
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    aria-pressed={channel === 'whatsapp'}
                    className={`min-h-[44px] px-3 py-2 rounded-md border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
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
                    className={`min-h-[44px] px-3 py-2 rounded-md border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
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
          )}
        </div>

        {/* Sticky Footer CTA */}
        {!submittedRequest && (
          <div className="px-6 py-4 border-t border-[#E5DCCD] bg-[#F8F4EC]">
            <button
              type="submit"
              form="client-order-form"
              disabled={submitting}
              className="w-full min-h-[48px] px-5 py-3 rounded-md bg-[#6E0F1F] text-white text-sm font-semibold hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6E0F1F] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Logging Your Request...' : copy.submitLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
