import { Download, Mail, MessageCircle, Printer, X } from 'lucide-react';
import {
  buildEmailOrderUrl,
  buildWhatsAppOrderUrl,
  BUSINESS_INFO,
  calculateOrderTotalWeightKg,
  formatKg,
} from '../lib/butcheryLogic';
import { downloadOrderSlipImage } from '../lib/receiptCanvas';
import type { Order } from '../types';
import { BrandEmblem } from './BrandEmblem';

interface OrderSlipModalProps {
  order: Order | null;
  onClose: () => void;
}

export function OrderSlipModal({ order, onClose }: OrderSlipModalProps) {
  if (!order) return null;

  const primaryWhatsAppUrl = buildWhatsAppOrderUrl(order, BUSINESS_INFO.primaryWhatsApp);
  const secondaryWhatsAppUrl = buildWhatsAppOrderUrl(order, BUSINESS_INFO.secondaryWhatsApp);
  const emailUrl = buildEmailOrderUrl(order);
  const totalWeightKg = calculateOrderTotalWeightKg(order.items);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-slip-title"
      data-testid="order-slip-modal"
    >
      <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] w-full max-w-2xl rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-[var(--border-subtle)] transition-colors duration-200">
        {/* Modal Top Bar */}
        <div className="no-print px-6 py-4 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/35 flex items-center justify-between gap-4">
          <div>
            <h2 id="order-slip-title" className="text-base font-bold text-[var(--brand-cream)]">
              Digital Order Slip Generated
            </h2>
            <p className="text-xs text-[var(--brand-cream)]/75 font-mono tabular-nums">
              {order.orderNumber} · We will call to confirm before dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital order slip"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div
          id="printable-order-slip"
          className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-6 bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors duration-200"
        >
          {/* Receipt Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <BrandEmblem variant="badge" />
                <div>
                  <p className="font-display text-lg font-bold text-[var(--text-primary)] leading-tight">
                    {BUSINESS_INFO.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {BUSINESS_INFO.tagline}
                  </p>
                </div>
              </div>
              <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                Phones: {BUSINESS_INFO.primaryPhoneDisplay} &amp; {BUSINESS_INFO.secondaryPhoneDisplay} ·{' '}
                {BUSINESS_INFO.email}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-[var(--text-muted)]">Order ID</p>
              <p
                className="font-mono tabular-nums text-lg font-bold text-[var(--brand-red-ink)]"
                data-testid="slip-order-number"
              >
                {order.orderNumber}
              </p>
              <p className="text-xs font-mono tabular-nums text-[var(--text-secondary)] mt-0.5">
                {new Date(order.createdAt).toLocaleString('en-KE', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>
          </div>

          {/* Customer & Delivery Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 vb-surface-muted rounded-2xl p-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)]">Customer</p>
              <p className="font-semibold text-[var(--text-primary)] mt-0.5">{order.customerName}</p>
              <p className="font-mono tabular-nums text-xs text-[var(--text-secondary)] mt-0.5">
                {order.customerPhone}
              </p>
              <p className="text-xs text-[var(--brand-red-ink)] font-semibold mt-1">
                Client Type: {order.clientType}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)]">Delivery Schedule</p>
              <p className="font-semibold text-[var(--text-primary)] mt-0.5">
                {order.deliveryDate} · {order.deliverySlot}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {order.deliveryZone} — {order.deliveryAddress}
              </p>
              {order.deliveryInstructions && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Note: {order.deliveryInstructions}
                </p>
              )}
            </div>
          </div>

          {/* Itemized Cuts Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--text-primary)] text-xs text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-3 font-semibold">Cut &amp; Preparation</th>
                  <th className="py-2.5 pl-2 font-semibold text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {order.items.map((item, index) => (
                  <tr key={`${item.productId}-${index}`}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[var(--text-primary)]">{item.productName}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {item.category}
                        {item.prepNotes ? ` · Prep: ${item.prepNotes}` : ''}
                      </p>
                    </td>
                    <td className="py-3 pl-2 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {formatKg(item.weightKg)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {order.orderNotes && (
            <div className="rounded-xl vb-surface-muted p-3.5 text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-primary)] mb-1">Order Notes</p>
              <p className="whitespace-pre-wrap">{order.orderNotes}</p>
            </div>
          )}

          {/* Weight & Confirmation Summary */}
          <div className="border-t border-[var(--text-primary)] pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between items-baseline">
              <span className="font-bold text-[var(--text-primary)] text-base">Total Order Weight</span>
              <span className="font-mono tabular-nums text-xl font-bold text-[var(--brand-red-ink)]">
                {totalWeightKg > 0 ? formatKg(totalWeightKg) : 'To confirm on call'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Status: <span className="font-semibold text-[var(--text-primary)]">{order.status}</span> · Our team will call to confirm your order and delivery details before dispatch.
            </p>
          </div>
        </div>

        {/* Instant Dispatch & Download Action Bar */}
        <div className="no-print px-6 py-4 bg-[var(--bg-surface-muted)] border-t border-[var(--border-subtle)] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={primaryWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  order.channel === 'whatsapp' ? 'vb-btn-primary' : 'vb-btn-outline'
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Send via WhatsApp (0719 888 245)</span>
              </a>

              <a
                href={emailUrl}
                className={`min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  order.channel === 'email' ? 'vb-btn-primary' : 'vb-btn-outline'
                }`}
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Send via Email</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void downloadOrderSlipImage(order)}
                  className="vb-btn-outline min-h-[40px] px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Order Slip (PNG)</span>
                </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="vb-btn-outline min-h-[40px] px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
            </div>

            <a
              href={secondaryWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-red-ink)] hover:underline"
            >
              Alt WhatsApp: {BUSINESS_INFO.secondaryPhoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
