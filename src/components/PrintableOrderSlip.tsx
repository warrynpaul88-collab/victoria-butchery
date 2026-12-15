import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { BUSINESS_INFO, calculateOrderTotalWeightKg, formatKg } from '../lib/butcheryLogic';
import { BrandEmblem } from './BrandEmblem';
import type { Order } from '../types';

interface PrintableOrderSlipProps {
  orders: Order[];
  isOpen: boolean;
  onClose: () => void;
}

export function PrintableOrderSlip({ orders, isOpen, onClose }: PrintableOrderSlipProps) {
  useEffect(() => {
    if (isOpen) {
      // Automatically trigger print dialog if requested or let user click Print
    }
  }, [isOpen]);

  if (!isOpen || orders.length === 0) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Order Slip"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 print:p-0 print:bg-white print:static print:inset-auto"
    >
      {/* Non-printable Action Toolbar */}
      <div className="print:hidden fixed top-4 right-4 z-50 flex items-center gap-3 bg-[var(--chrome-dark)] text-white px-5 py-3 rounded-2xl shadow-2xl border border-[var(--brand-gold)]">
        <button
          type="button"
          onClick={handlePrint}
          className="vb-btn-primary px-5 py-2.5 min-h-[40px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-md"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>Print Slip{orders.length > 1 ? 's' : ''} (Save as PDF)</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close print preview"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Printable Sheet Container (A4 Portrait format) */}
      <div className="bg-white text-black w-full max-w-[210mm] max-h-[90vh] print:max-h-none overflow-y-auto print:overflow-visible rounded-3xl print:rounded-none shadow-2xl p-8 sm:p-12 print:p-0 space-y-8">
        {orders.map((order, idx) => {
          const totalWeightKg = calculateOrderTotalWeightKg(order.items);
          const formattedDate = new Date(order.createdAt).toLocaleString('en-KE', {
            dateStyle: 'medium',
            timeStyle: 'short',
          });

          return (
            <div
              key={order.id}
              className={`print:break-after-page ${
                idx > 0 ? 'print:pt-8 pt-10 border-t-2 border-dashed border-stone-300 print:border-none' : ''
              }`}
              style={idx > 0 ? { pageBreakBefore: 'always' } : undefined}
            >
              {/* Slip Header */}
              <div className="flex items-center justify-between border-b-2 border-black pb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full border-2 border-black flex items-center justify-center p-2 bg-stone-50">
                    <BrandEmblem variant="compact" />
                  </div>
                  <div>
                    <h1 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-tight text-black">
                      {BUSINESS_INFO.name}
                    </h1>
                    <p className="text-xs text-stone-600 font-medium">
                      {BUSINESS_INFO.tagline}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 bg-black text-white font-mono font-bold text-sm tracking-wider uppercase rounded">
                    {order.orderNumber}
                  </span>
                  <p className="mt-1 text-xs font-mono text-stone-600">{formattedDate}</p>
                </div>
              </div>

              {/* Order Meta Grid */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-b border-stone-300 pb-6">
                <div>
                  <span className="block font-semibold uppercase text-stone-500 text-[10px]">Client Type</span>
                  <span className="font-bold text-black text-sm">{order.clientType}</span>
                </div>
                <div>
                  <span className="block font-semibold uppercase text-stone-500 text-[10px]">Order Status</span>
                  <span className="font-bold text-black text-sm">{order.status}</span>
                </div>
                <div>
                  <span className="block font-semibold uppercase text-stone-500 text-[10px]">Delivery Slot</span>
                  <span className="font-medium text-black">{order.deliveryDate} ({order.deliverySlot})</span>
                </div>
                <div>
                  <span className="block font-semibold uppercase text-stone-500 text-[10px]">Dispatch Channel</span>
                  <span className="font-medium text-black capitalize">{order.channel}</span>
                </div>
              </div>

              {/* Customer Details */}
              <div className="mt-6 bg-stone-100 print:bg-transparent print:border print:border-stone-300 rounded-2xl p-5 space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700">Customer &amp; Delivery Destination</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-stone-500 block text-[10px]">Customer Name</span>
                    <span className="font-bold text-black text-sm">{order.customerName}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block text-[10px]">Phone Number</span>
                    <span className="font-mono font-bold text-black text-sm">{order.customerPhone}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-stone-500 block text-[10px]">County &amp; Delivery Zone</span>
                    <span className="font-semibold text-black">{order.deliveryZone} — {order.deliveryAddress}</span>
                  </div>
                  {order.deliveryInstructions.trim() && (
                    <div className="col-span-2">
                      <span className="text-stone-500 block text-[10px]">Drop-off Instructions</span>
                      <span className="text-black italic">{order.deliveryInstructions}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Order Items Table */}
              <div className="mt-6 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700">Requested Cuts &amp; Weights</h2>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-black text-stone-700 uppercase text-[10px]">
                      <th className="py-2 px-3">Item / Cut</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Weight (Kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {order.items.map((item, itemIdx) => (
                      <tr key={itemIdx}>
                        <td className="py-3 px-3 font-semibold text-black">
                          {item.productName}
                          {item.prepNotes.trim() && (
                            <span className="block font-normal text-stone-600 text-[11px] mt-0.5">
                              Prep: {item.prepNotes}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-stone-700">{item.category}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-black">
                          {formatKg(item.weightKg)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-black font-bold">
                      <td colSpan={2} className="py-3 px-3 text-right text-black uppercase text-xs">Total Weight:</td>
                      <td className="py-3 px-3 text-right font-mono text-sm text-black">
                        {totalWeightKg > 0 ? formatKg(totalWeightKg) : 'To be confirmed on call'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Order Notes / Comments */}
              {order.orderNotes.trim() && (
                <div className="mt-6 border border-stone-300 rounded-xl p-4 text-xs">
                  <span className="font-bold uppercase text-stone-600 text-[10px] block mb-1">Customer Order Notes</span>
                  <p className="text-black">{order.orderNotes}</p>
                </div>
              )}

              {/* Footer Stamp / Dispatch info */}
              <div className="mt-10 pt-6 border-t border-stone-300 text-center text-xs text-stone-600 space-y-1">
                <p className="font-semibold text-black">Thank you for ordering with Victoria Butcheries Limited.</p>
                <p>Dispatch Desk: {BUSINESS_INFO.primaryPhoneDisplay} / {BUSINESS_INFO.secondaryPhoneDisplay} · Email: {BUSINESS_INFO.email}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
