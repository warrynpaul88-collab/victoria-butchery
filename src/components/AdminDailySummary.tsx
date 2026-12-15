import { useEffect, useMemo, useState } from 'react';
import { Calendar, Download, Loader2, Printer } from 'lucide-react';
import { buildDailySummaryMetrics, buildOrdersCsv } from '../lib/adminDashboardLogic';
import {
  calculateOrderTotalWeightKg,
  formatDateKey,
  formatKg,
  MEAT_CATEGORIES,
  ORDER_STATUS_META,
} from '../lib/butcheryLogic';
import type { Order } from '../types';
import { AnimatedCount } from './AnimatedCount';

interface AdminDailySummaryProps {
  orders: Order[];
  onFetchOrdersByDateRange?: (dateFrom: string, dateTo: string) => Promise<Order[]>;
  onNotify: (message: string) => void;
}

export function AdminDailySummary({
  orders,
  onFetchOrdersByDateRange,
  onNotify,
}: AdminDailySummaryProps) {
  const todayIso = useMemo(() => formatDateKey(new Date()), []);

  const [dateFrom, setDateFrom] = useState<string>(todayIso);
  const [dateTo, setDateTo] = useState<string>(todayIso);
  const [rangeOrders, setRangeOrders] = useState<Order[] | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Fetch batched date-range orders from Firestore whenever the date/range changes
  useEffect(() => {
    let active = true;
    const from = dateFrom || todayIso;
    const to = dateTo || from;

    if (!onFetchOrdersByDateRange) {
      setRangeOrders(null);
      return;
    }

    setLoadingSummary(true);
    onFetchOrdersByDateRange(from, to)
      .then((fetched) => {
        if (!active) return;
        setRangeOrders(fetched);
      })
      .catch(() => {
        if (!active) return;
        setRangeOrders(null);
      })
      .finally(() => {
        if (active) setLoadingSummary(false);
      });

    return () => {
      active = false;
    };
  }, [dateFrom, dateTo, onFetchOrdersByDateRange, todayIso]);

  const effectiveOrders = useMemo(() => {
    const from = dateFrom <= dateTo ? dateFrom : dateTo;
    const to = dateFrom <= dateTo ? dateTo : dateFrom;

    if (rangeOrders !== null) {
      return rangeOrders;
    }
    return orders.filter((order) => {
      const key = order.dateKey || formatDateKey(order.createdAt);
      return key >= from && key <= to;
    });
  }, [dateFrom, dateTo, orders, rangeOrders]);

  const metrics = useMemo(
    () => buildDailySummaryMetrics(effectiveOrders),
    [effectiveOrders]
  );

  const rangeLabel =
    dateFrom === dateTo ? dateFrom : `${dateFrom <= dateTo ? dateFrom : dateTo} to ${dateFrom <= dateTo ? dateTo : dateFrom}`;

  const handlePrintDeliveryList = () => {
    window.print();
  };

  const handleDownloadCsv = async () => {
    setExportingCsv(true);
    try {
      const from = dateFrom <= dateTo ? dateFrom : dateTo;
      const to = dateFrom <= dateTo ? dateTo : dateFrom;
      const exportList = onFetchOrdersByDateRange
        ? await onFetchOrdersByDateRange(from, to)
        : effectiveOrders;

      if (exportList.length === 0) {
        onNotify('No orders found for the selected date range to export.');
        return;
      }

      const csvContent = buildOrdersCsv(exportList);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `victoria_butcheries_orders_${from === to ? from : `${from}_to_${to}`}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify(`CSV export downloaded for ${rangeLabel} (${exportList.length} orders).`);
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-daily-summary">
      {/* Header & Single Date / Date Range Picker */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <p className="vb-eyebrow">Operations Analytics</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Daily Summary &amp; Delivery List
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
            Inspect total kilograms by meat type, order status breakdown, and dispatch routes for any day or date range.
          </p>
        </div>

        <div className="flex items-end gap-2.5 shrink-0 flex-wrap">
          <div>
            <label
              htmlFor="summary-date-from"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1"
            >
              From date
            </label>
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-[var(--brand-accent-ink)] absolute left-3.5 pointer-events-none" />
              <input
                id="summary-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  const val = e.target.value;
                  setDateFrom(val);
                  if (val && (!dateTo || dateTo < val)) {
                    setDateTo(val);
                  }
                }}
                className="vb-input min-h-[44px] pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-full font-mono font-medium"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="summary-date-to"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1"
            >
              To date
            </label>
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-[var(--brand-accent-ink)] absolute left-3.5 pointer-events-none" />
              <input
                id="summary-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="vb-input min-h-[44px] pl-10 pr-3.5 py-2 text-xs sm:text-sm rounded-full font-mono font-medium"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setDateFrom(todayIso);
              setDateTo(todayIso);
            }}
            className="vb-btn-outline px-3.5 py-2.5 min-h-[44px] text-xs cursor-pointer"
          >
            Today
          </button>

          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleDownloadCsv()}
            data-testid="summary-download-csv"
            className="vb-btn-primary px-4 py-2.5 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
          >
            {exportingCsv ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* 1. Status Breakdown Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['New', 'Called', 'Confirmed', 'Delivered', 'Cancelled'] as const).map((status) => {
          const meta = ORDER_STATUS_META[status];
          const count = metrics.countsByStatus[status];
          return (
            <div key={status} className={`vb-admin-card rounded-2xl p-4 border-t-4 ${meta.borderClass}`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${meta.textClass}`}>
                {status}
              </span>
              <p className="mt-2 text-2xl sm:text-3xl font-mono font-bold text-[var(--text-primary)]">
                {loadingSummary ? (
                  <span className="inline-block h-8 w-10 rounded-lg admin-skeleton-shimmer align-middle" />
                ) : (
                  <AnimatedCount value={count} />
                )}
              </p>
            </div>
          );
        })}
      </div>

      {/* 2. Total Kilograms Grouped by Meat Type */}
      <div className="vb-admin-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Total Kilograms by Meat Type ({rangeLabel})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Aggregated total weight across active (non-cancelled) orders in range ({formatKg(metrics.totalKg)} overall).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40">
            {effectiveOrders.length} {effectiveOrders.length === 1 ? 'Order' : 'Orders'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {MEAT_CATEGORIES.map((cat) => {
            const kg = metrics.kgByCategory[cat];
            return (
              <div key={cat} className="vb-surface-muted rounded-2xl p-4 border border-[var(--border-subtle)] space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-accent-ink)]">
                  {cat}
                </span>
                <p className="font-mono text-2xl font-bold text-[var(--text-primary)]">
                  {formatKg(kg)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Delivery List Grouped by County & Area */}
      <div className="vb-admin-card rounded-3xl p-6 space-y-6 print:shadow-none print:border-none">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Delivery Routing List ({rangeLabel})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Grouped by county/zone and delivery area for dispatch coordination.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrintDeliveryList}
            className="vb-btn-outline px-4 py-2 min-h-[44px] text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print Delivery List</span>
          </button>
        </div>

        {loadingSummary ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading orders for {rangeLabel}...</span>
          </div>
        ) : Object.keys(metrics.deliveryGroups).length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No active deliveries scheduled for {rangeLabel}.
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(metrics.deliveryGroups).map(([zone, areas]) => (
              <div key={zone} className="space-y-3">
                <h3 className="font-display text-sm font-bold text-[var(--brand-accent-ink)] uppercase tracking-wider border-b border-[var(--border-subtle)] pb-1.5">
                  Region: {zone}
                </h3>
                <div className="space-y-3 pl-2 sm:pl-4">
                  {areas.map((area, idx) => (
                    <div key={idx} className="vb-surface-muted rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-[var(--text-primary)]">
                          Area: <strong className="text-[var(--brand-accent-ink)]">{area.address}</strong>
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                          {area.orders.length} {area.orders.length === 1 ? 'stop' : 'stops'}
                        </span>
                      </div>

                      <div className="divide-y divide-[var(--border-subtle)] text-xs">
                        {area.orders.map((order) => (
                          <div key={order.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-[var(--text-primary)]">{order.orderNumber}</span>
                                <span className="font-semibold text-[var(--text-primary)]">{order.customerName}</span>
                                <span className="font-mono text-[var(--text-muted)]">({order.customerPhone})</span>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                Items: {order.items.map((i) => `${i.productName} (${formatKg(i.weightKg)})`).join(', ')}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-xs text-[var(--brand-accent-ink)] shrink-0">
                              {formatKg(order.totalKg ?? calculateOrderTotalWeightKg(order.items))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
