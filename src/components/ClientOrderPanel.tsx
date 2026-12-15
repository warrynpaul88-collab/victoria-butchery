import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Mail, MessageCircle, ShoppingBag, X } from 'lucide-react';
import {
  buildClientOrderEmailUrl,
  buildClientOrderWhatsAppUrl,
  buildWhatsAppInquiryUrl,
  BUSINESS_INFO,
  CLIENT_TYPES,
  DELIVERY_ZONES,
  getOrderCooldownRemainingMs,
  isHoneypotTriggered,
  MEAT_CATEGORIES,
  ORDER_COOLDOWN_MS,
  readLastOrderSubmittedAtMs,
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
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState(0);
  const [rateLimitNotice, setRateLimitNotice] = useState<string | null>(null);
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
    setWebsiteTrap('');
  }, [clientType]);

  useEffect(() => {
    if (!clientType) return;
    const syncCooldown = () => {
      const remaining = getOrderCooldownRemainingMs(
        readLastOrderSubmittedAtMs(),
        Date.now(),
        ORDER_COOLDOWN_MS
      );
      setCooldownRemainingMs(remaining);
      if (remaining <= 0) {
        setRateLimitNotice(null);
      }
    };
    syncCooldown();
    const timer = window.setInterval(syncCooldown, 500);
    return () => window.clearInterval(timer);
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
  const cooldownSeconds = Math.ceil(cooldownRemainingMs / 1000);

  const toggleCategory = (cat: MeatCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Bot honeypot check: silently abort if automated filler populated the hidden input
    if (isHoneypotTriggered(websiteTrap)) {
      return;
    }

    const remaining = getOrderCooldownRemainingMs(
      readLastOrderSubmittedAtMs(),
      Date.now(),
      ORDER_COOLDOWN_MS
    );
    if (remaining > 0) {
      const secs = Math.ceil(remaining / 1000);
      setCooldownRemainingMs(remaining);
      setRateLimitNotice(
        `Please wait ${secs}s before sending another order request so we can prevent duplicates.`
      );
      return;
    }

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

    setRateLimitNotice(null);
    setSubmitting(true);
    try {
      const createdOrder = await onSubmitInquiryOrder(payload);
      setSubmittedOrderNumber(createdOrder.orderNumber);
      setSubmittedRequest(payload);
      setWebsiteTrap('');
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
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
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

      <div className="w-full max-w-xl bg-[var(--bg-surface)] text-[var(--text-primary)] h-full flex flex-col shadow-2xl overflow-hidden border-l border-[var(--border-subtle)] transition-colors duration-200">
        {/* Panel Header */}
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="vb-eyebrow">{selectedType} Order Form</p>
            <h2
              id="client-order-panel-title"
              className="font-display text-xl font-bold text-[var(--text-primary)] truncate mt-0.5"
            >
              {copy.heading}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order form"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cartCount > 0 && !submittedRequest && (
            <div className="rounded-2xl vb-surface-muted px-4 py-3 flex items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                You already have{' '}
                <span className="font-semibold text-[var(--text-primary)]">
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-red-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Cart</span>
              </button>
            </div>
          )}

          {submittedRequest ? (
            <div className="space-y-5 py-2" data-testid="client-order-confirmation">
              <div className="rounded-2xl vb-surface-muted p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="w-5 h-5 text-[#1E6B3A] dark:text-[#86EFAC] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                      {submittedRequest.clientType} Request Ready to Send
                    </h3>
                    <p className="mt-1 text-sm text-[var(--text-secondary)] leading-relaxed">
                      Send your formatted {submittedRequest.clientType.toLowerCase()} details directly to our desk below. We will call{' '}
                      <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                        {submittedRequest.phone}
                      </span>{' '}
                      to confirm.
                    </p>
                  </div>
                </div>

                <dl className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-2 text-xs text-[var(--text-secondary)]">
                  {submittedOrderNumber && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[var(--text-muted)]">Order Reference</dt>
                      <dd className="font-mono tabular-nums font-bold text-[var(--brand-red-ink)]">
                        {submittedOrderNumber}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Client Type</dt>
                    <dd className="font-semibold text-[var(--text-primary)]">
                      {submittedRequest.clientType}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Contact</dt>
                    <dd className="font-semibold text-[var(--text-primary)] text-right">
                      {submittedRequest.contactName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Location</dt>
                    <dd className="text-right text-[var(--text-primary)]">
                      {submittedRequest.deliveryZone} — {submittedRequest.locationDetails}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[var(--text-muted)]">Selection</dt>
                    <dd className="text-right text-[var(--text-primary)]">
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
                  className={`min-h-[46px] px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    submittedRequest.channel === 'whatsapp'
                      ? 'vb-btn-primary'
                      : 'vb-btn-outline'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send via WhatsApp</span>
                </a>

                <a
                  href={emailUrl}
                  className={`min-h-[46px] px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    submittedRequest.channel === 'email'
                      ? 'vb-btn-primary'
                      : 'vb-btn-outline'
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
                  className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer"
                >
                  Edit details
                </button>
                <span className="font-mono tabular-nums text-[var(--text-muted)]">
                  Desk: {BUSINESS_INFO.primaryPhoneDisplay}
                </span>
              </div>
            </div>
          ) : (
            <form
              id="client-order-form"
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4 relative"
            >
              {/* Hidden anti-spam honeypot field */}
              <div
                aria-hidden="true"
                className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
              >
                <label htmlFor="client-company-website">Company Website</label>
                <input
                  id="client-company-website"
                  name="companyWebsite"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteTrap}
                  onChange={(e) => setWebsiteTrap(e.target.value)}
                />
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {copy.subtitle}
              </p>

              {/* Client Type Selector */}
              <fieldset>
                <legend className="text-xs font-semibold text-[var(--text-primary)] mb-2">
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
                        className={`min-h-[42px] px-3 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]'
                            : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--brand-gold)] hover:text-[var(--text-primary)]'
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
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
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
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                />
                {errors.contactName && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                    {errors.contactName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="client-phone"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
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
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums rounded-xl"
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="client-region"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Region in Kenya
                </label>
                <select
                  id="client-region"
                  value={deliveryZone}
                  onChange={(e) => setDeliveryZone(e.target.value)}
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                >
                  {DELIVERY_ZONES.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
                {errors.deliveryZone && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                    {errors.deliveryZone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="client-location"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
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
                  className="vb-input w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl"
                />
                {errors.locationDetails && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                    {errors.locationDetails}
                  </p>
                )}
              </div>

              {/* Meat Selection Checkboxes */}
              <fieldset>
                <legend className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Meat Categories Needed
                </legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAT_CATEGORIES.map((cat) => {
                    const checked = categories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[var(--brand-surface-tint)] border-[var(--brand-gold)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat)}
                          className="accent-[var(--brand-primary)]"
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
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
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
                  className="vb-input w-full px-3.5 py-2.5 text-sm rounded-xl resize-none"
                />
                {errors.orderNotes && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                    {errors.orderNotes}
                  </p>
                )}
              </div>

              <fieldset>
                <legend className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Preferred Channel
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    aria-pressed={channel === 'whatsapp'}
                    className={`min-h-[44px] px-3 py-2 rounded-full border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      channel === 'whatsapp'
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--brand-gold)]'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('email')}
                    aria-pressed={channel === 'email'}
                    className={`min-h-[44px] px-3 py-2 rounded-full border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      channel === 'email'
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)] hover:border-[var(--brand-gold)]'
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
          <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] space-y-2.5">
            {(cooldownSeconds > 0 || rateLimitNotice) && (
              <div
                role="status"
                data-testid="client-order-cooldown-notice"
                className="rounded-xl bg-[var(--brand-surface-tint)] border border-[var(--brand-gold)]/45 px-3.5 py-2.5 text-xs text-[var(--text-primary)] flex items-start gap-2"
              >
                <Clock className="w-4 h-4 text-[var(--brand-red-ink)] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {rateLimitNotice ??
                      `You recently submitted an order. Please wait ${cooldownSeconds}s before submitting again.`}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    For urgent dispatch,{' '}
                    <a
                      href={`tel:+${BUSINESS_INFO.primaryWhatsApp}`}
                      className="font-semibold underline text-[var(--brand-red-ink)]"
                    >
                      call {BUSINESS_INFO.primaryPhoneDisplay}
                    </a>{' '}
                    or{' '}
                    <a
                      href={buildWhatsAppInquiryUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline text-[var(--brand-red-ink)]"
                    >
                      WhatsApp us
                    </a>
                    .
                  </p>
                </div>
              </div>
            )}
            <button
              type="submit"
              form="client-order-form"
              disabled={submitting || cooldownSeconds > 0}
              className="vb-btn-primary w-full min-h-[48px] px-5 py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting
                ? 'Logging Your Request...'
                : cooldownSeconds > 0
                ? `Please wait ${cooldownSeconds}s before ordering again`
                : copy.submitLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
