import { useMemo, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, Package, Printer, ShoppingBag } from 'lucide-react';
import { formatKg, MEAT_CATEGORIES, ORDER_STATUS_META } from '../lib/butcheryLogic';
import type { MeatCategory, Order, OrderStatus } from '../types';
import { AnimatedCount } from './AnimatedCount';

interface AdminDailySummaryProps {
  orders: Order[];
  onNotify: (message: string) => void;
}

export function AdminDailySummary({ orders, onNotify }: AdminDailySummaryProps) {
  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const dayOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderDay = order.createdAt.slice(0, 10);
      return orderDay === selectedDate;
    });
  }, [orders, selectedDate]);

  // Group by meat type & sum kg
  const kgByCategory = useMemo(() => {
    const totals: Record<MeatCategory, number> = { Beef: 0, Goat: 0, Chicken: 0, Pork: 0 };
    for (const order of dayOrders) {
      if (order.status === 'Cancelled') continue;
      for (const item of order.items) {
        if (totals[item.category] !== undefined) {
          totals[item.category] = Math.round((totals[item.category] + item.weightKg) * 100) / 100;
        }
      }
    }
    return totals;
  }, [dayOrders]);

  // Order counts by status
  const countsByStatus = useMemo(() => {
    const counts: Record<OrderStatus, number> = {
      New: 0,
      Called: 0,
      Confirmed: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    for (const order of dayOrders) {
      if (counts[order.status] !== undefined) {
        counts[order.status] += 1;
      }
    }
    return counts;
  }, [dayOrders]);

  // Delivery list grouped by county (deliveryZone) and area (deliveryAddress)
  const deliveryGroups = useMemo(() => {
    const groups: Record<string, { zone: string; address: string; orders: Order[] }[]> = {};
    for (const order of dayOrders) {
      if (order.status === 'Cancelled') continue;
      const zone = order.deliveryZone || 'General Nairobi';
      if (!groups[zone]) {
        groups[zone] = [];
      }
      // Group by address within zone
      let areaBucket = groups[zone].find((b) => b.address.toLowerCase() === order.deliveryAddress.toLowerCase());
      if (!areaBucket) {
        areaBucket = { zone, address: order.deliveryAddress || 'Standard Delivery', orders: [] };
        groups[zone].push(areaBucket);
      }
      areaBucket.orders.push(order);
    }
    return groups;
  }, [dayOrders]);

  const handlePrintDeliveryList = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    if (dayOrders.length === 0) {
      onNotify('No orders found for the selected date to export.');
      return;
    }

    const headers = [
      'Order Number',
      'Date & Time',
      'Customer Name',
      'Phone',
      'Client Type',
      'County/Zone',
      'Delivery Area',
      'Items & Cuts',
      'Total Kilograms',
      'Order Notes',
      'Status',
    ];

    const rows = dayOrders.map((order) => {
      const totalKg = order.items.reduce((sum, i) => sum + i.weightKg, 0);
      const itemsStr = order.items.map((i) => `${i.productName} (${formatKg(i.weightKg)})`).join('; ');
      const formattedDate = new Date(order.createdAt).toLocaleString('en-KE');

      return [
        `"${order.orderNumber}"`,
        `"${formattedDate}"`,
        `"${order.customerName.replace(/"/g, '""')}"`,
        `"${order.customerPhone}"`,
        `"${order.clientType}"`,
        `"${order.deliveryZone.replace(/"/g, '""')}"`,
        `"${order.deliveryAddress.replace(/"/g, '""')}"`,
        `"${itemsStr.replace(/"/g, '""')}"`,
        `"${totalKg.toFixed(2)} kg"`,
        `"${order.orderNotes.replace(/"/g, '""')}"`,
        `"${order.status}"`,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `victoria_butcheries_orders_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify(`CSV export downloaded for ${selectedDate}.`);
  };

  return (
    <div className="space-y-6" data-testid="admin-daily-summary">
      {/* Header & Date Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="vb-eyebrow">Operations Analytics</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Daily Summary &amp; Delivery List
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
            Inspect total kilograms by meat type, order status breakdown, and delivery dispatch routes for any selected day.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-[var(--brand-accent-ink)] absolute left-3.5 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="vb-input min-h-[44px] pl-10 pr-4 py-2 text-xs sm:text-sm rounded-full font-mono font-medium"
            />
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="vb-btn-primary px-4 py-2.5 min-h-[44px] text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* 1. Status Breakdown Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['New', 'Called', 'Confirmed', 'Delivered', 'Cancelled'] as const).map((status) => {
          const meta = ORDER_STATUS_META[status];
          const count = countsByStatus[status];
          return (
            <div key={status} className={`vb-admin-card rounded-2xl p-4 border-t-4 ${meta.borderClass}`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${meta.textClass}`}>
                {status}
              </span>
              <p className="mt-2 text-2xl sm:text-3xl font-mono font-bold text-[var(--text-primary)]">
                <AnimatedCount value={count} />
              </p>
            </div>
          );
        })}
      </div>

      {/* 2. Total Kilograms Grouped by Meat Type */}
      <div className="vb-admin-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Total Kilograms by Meat Type ({selectedDate})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Aggregated total weight across all active orders for the day.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40">
            {dayOrders.length} {dayOrders.length === 1 ? 'Order' : 'Orders'} Total
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {MEAT_CATEGORIES.map((cat) => {
            const kg = kgByCategory[cat];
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
        <div className="flex items-center justify-between print:hidden">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Delivery Routing List ({selectedDate})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Grouped by delivery zone and area for dispatch coordination.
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

        {Object.keys(deliveryGroups).length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No active deliveries scheduled for {selectedDate}.
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(deliveryGroups).map(([zone, areas]) => (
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
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[var(--text-primary)]">{order.orderNumber}</span>
                                <span className="font-semibold text-[var(--text-primary)]">{order.customerName}</span>
                                <span className="font-mono text-[var(--text-muted)]">({order.customerPhone})</span>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                Items: {order.items.map((i) => `${i.productName} (${formatKg(i.weightKg)})`).join(', ')}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-xs text-[var(--brand-accent-ink)]">
                              {formatKg(order.items.reduce((s, i) => s + i.weightKg, 0))}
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
