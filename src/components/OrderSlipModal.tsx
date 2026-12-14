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
      className="fixed inset-0 z-50 bg-[#171412]/70 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-slip-title"
      data-testid="order-slip-modal"
    >
      <div className="bg-white w-full max-w-2xl rounded-lg shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-[#E5DCCD]">
        {/* Modal Top Bar */}
        <div className="no-print px-6 py-4 bg-[#171412] text-white border-b border-[#B8935A]/45 flex items-center justify-between gap-4">
          <div>
            <h2 id="order-slip-title" className="text-base font-bold">
              Digital Order Slip Generated
            </h2>
            <p className="text-xs text-[#D8C19A] font-mono tabular-nums">
              {order.orderNumber} · We will call to confirm before dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital order slip"
            className="w-10 h-10 rounded-md inline-flex items-center justify-center text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div
          id="printable-order-slip"
          className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-6 bg-white"
        >
          {/* Receipt Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E2E4E8]">
            <div className="space-y-2">
              <div className="bg-white inline-block px-2 py-1 rounded border border-[#E2E4E8]">
                <img
                  src="/logo.jpeg"
                  alt="Victoria Butcheries Limited logo"
                  className="h-10 w-auto max-w-[160px] object-contain"
                />
              </div>
              <p className="text-xs text-[#575049]">{BUSINESS_INFO.tagline}</p>
              <p className="text-xs font-mono tabular-nums text-[#756A5F]">
                Phones: {BUSINESS_INFO.primaryPhoneDisplay} &amp; {BUSINESS_INFO.secondaryPhoneDisplay} ·{' '}
                {BUSINESS_INFO.email}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-[#756A5F]">Order ID</p>
              <p
                className="font-mono tabular-nums text-lg font-bold text-[#E31E24]"
                data-testid="slip-order-number"
              >
                {order.orderNumber}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#575049] mt-0.5">
                {new Date(order.createdAt).toLocaleString('en-KE', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>
          </div>

          {/* Customer & Delivery Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F4EC] border border-[#E5DCCD] rounded-md p-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-[#756A5F]">Customer</p>
              <p className="font-semibold text-[#171412] mt-0.5">{order.customerName}</p>
              <p className="font-mono tabular-nums text-xs text-[#463F39] mt-0.5">
                {order.customerPhone}
              </p>
              <p className="text-xs text-[#6E0F1F] font-semibold mt-1">
                Client Type: {order.clientType}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#756A5F]">Delivery Schedule</p>
              <p className="font-semibold text-[#171412] mt-0.5">
                {order.deliveryDate} · {order.deliverySlot}
              </p>
              <p className="text-xs text-[#463F39] mt-0.5">
                {order.deliveryZone} — {order.deliveryAddress}
              </p>
              {order.deliveryInstructions && (
                <p className="text-xs text-[#756A5F] mt-0.5">
                  Note: {order.deliveryInstructions}
                </p>
              )}
            </div>
          </div>

          {/* Itemized Cuts Table (No Prices) */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#171412] text-xs text-[#575049]">
                  <th className="py-2.5 pr-3 font-semibold">Cut &amp; Preparation</th>
                  <th className="py-2.5 pl-2 font-semibold text-right">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DC]">
                {order.items.map((item, index) => (
                  <tr key={`${item.productId}-${index}`}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#171412]">{item.productName}</p>
                      <p className="text-xs text-[#756A5F]">
                        {item.category}
                        {item.prepNotes ? ` · Prep: ${item.prepNotes}` : ''}
                      </p>
                    </td>
                    <td className="py-3 pl-2 text-right font-mono tabular-nums font-semibold text-[#171412] whitespace-nowrap">
                      {formatKg(item.weightKg)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {order.orderNotes && (
            <div className="rounded-md bg-[#F8F4EC] border border-[#E5DCCD] p-3.5 text-xs text-[#463F39]">
              <p className="font-semibold text-[#171412] mb-1">Order Notes</p>
              <p className="whitespace-pre-wrap">{order.orderNotes}</p>
            </div>
          )}

          {/* Weight & Confirmation Summary */}
          <div className="border-t border-[#171412] pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between items-baseline">
              <span className="font-bold text-[#171412] text-base">Total Order Weight</span>
              <span className="font-mono tabular-nums text-xl font-bold text-[#E31E24]">
                {totalWeightKg > 0 ? formatKg(totalWeightKg) : 'To confirm on call'}
              </span>
            </div>
            <p className="text-xs text-[#575049]">
              Status: <span className="font-semibold text-[#171412]">{order.status}</span> · Our team will call to confirm your order and delivery details before dispatch.
            </p>
          </div>
        </div>

        {/* Instant Dispatch & Download Action Bar */}
        <div className="no-print px-6 py-4 bg-[#F7F8FA] border-t border-[#E2E4E8] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={primaryWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`min-h-[44px] px-4 py-2.5 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                order.channel === 'whatsapp'
                  ? 'bg-[#E31E24] text-white hover:bg-[#B3141B]'
                  : 'bg-[#111111] text-white hover:bg-[#222222]'
              }`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Send via WhatsApp (0719 888 245)</span>
            </a>

            <a
              href={emailUrl}
              className={`min-h-[44px] px-4 py-2.5 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                order.channel === 'email'
                  ? 'bg-[#E31E24] text-white hover:bg-[#B3141B]'
                  : 'bg-white text-[#111111] border border-[#D8CEBE] hover:border-[#E31E24]'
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
                onClick={() => downloadOrderSlipImage(order)}
                className="min-h-[40px] px-3.5 py-2 rounded-md bg-white border border-[#D8CEBE] text-xs font-semibold text-[#111111] hover:border-[#E31E24] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Order Slip (PNG)</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[40px] px-3.5 py-2 rounded-md bg-white border border-[#D8CEBE] text-xs font-semibold text-[#111111] hover:border-[#E31E24] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>
            </div>

            <a
              href={secondaryWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#575049] hover:text-[#E31E24] hover:underline"
            >
              Alt WhatsApp: {BUSINESS_INFO.secondaryPhoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
