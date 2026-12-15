import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import {
  buildCustomerDirectWhatsAppUrl,
  buildCustomerDirectory,
  customerRecordToDirectoryEntry,
  filterCustomerDirectory,
  formatOrderItemsSummary,
  type CustomerDirectoryEntry,
} from '../lib/adminDashboardLogic';
import {
  calculateOrderTotalWeightKg,
  CLIENT_TYPES,
  formatKg,
  ORDER_STATUS_META,
} from '../lib/butcheryLogic';
import type { ClientType, CustomerRecord, Order } from '../types';
import { CustomersDirectorySkeleton } from './AdminSkeletons';

interface AdminCustomersDirectoryProps {
  customers?: CustomerRecord[];
  customersLoading?: boolean;
  hasMoreCustomers?: boolean;
  loadingMoreCustomers?: boolean;
  orders: Order[];
  ordersLoading: boolean;
  onLoadMoreCustomers?: () => Promise<void>;
  onFetchCustomerOrders?: (phoneNormalized: string) => Promise<Order[]>;
  onSelectOrder: (orderId: string) => void;
}

export function AdminCustomersDirectory({
  customers = [],
  customersLoading = false,
  hasMoreCustomers = false,
  loadingMoreCustomers = false,
  orders,
  ordersLoading,
  onLoadMoreCustomers,
  onFetchCustomerOrders,
  onSelectOrder,
}: AdminCustomersDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [clientTypeFilter, setClientTypeFilter] = useState<'All' | ClientType>('All');
  const [expandedCustomerIds, setExpandedCustomerIds] = useState<Record<string, boolean>>({});
  const [loadedHistoryByPhone, setLoadedHistoryByPhone] = useState<Record<string, Order[]>>({});
  const [loadingHistoryPhone, setLoadingHistoryPhone] = useState<string | null>(null);

  const allCustomers: CustomerDirectoryEntry[] = useMemo(() => {
    if (customers.length > 0) {
      return customers.map((record) => {
        const localOrders = orders.filter(
          (o) => o.customerPhoneNormalized === record.phoneNormalized
        );
        return customerRecordToDirectoryEntry(record, localOrders);
      });
    }
    return buildCustomerDirectory(orders);
  }, [customers, orders]);

  const filteredCustomers = useMemo(
    () => filterCustomerDirectory(allCustomers, searchQuery, clientTypeFilter),
    [allCustomers, searchQuery, clientTypeFilter]
  );

  const hasFilters = searchQuery.trim().length > 0 || clientTypeFilter !== 'All';
  const isLoading = customersLoading || (customers.length === 0 && ordersLoading);

  const toggleExpand = async (customer: CustomerDirectoryEntry) => {
    const nextExpanded = !expandedCustomerIds[customer.id];
    setExpandedCustomerIds((prev) => ({
      ...prev,
      [customer.id]: nextExpanded,
    }));

    if (
      nextExpanded &&
      onFetchCustomerOrders &&
      !loadedHistoryByPhone[customer.customerPhoneNormalized]
    ) {
      setLoadingHistoryPhone(customer.customerPhoneNormalized);
      try {
        const fetched = await onFetchCustomerOrders(customer.customerPhoneNormalized);
        setLoadedHistoryByPhone((prev) => ({
          ...prev,
          [customer.customerPhoneNormalized]: fetched,
        }));
      } finally {
        setLoadingHistoryPhone(null);
      }
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-customers-directory">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="vb-eyebrow">Live Customer Directory</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
            Customers
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 max-w-2xl">
            Customer profiles grouped by normalized +254 phone number with order counts, total kilograms, and direct Call &amp; WhatsApp shortcuts.
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
          {allCustomers.length} {allCustomers.length === 1 ? 'customer' : 'customers'}
        </div>
      </div>

      {/* Filters */}
      <div className="vb-admin-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0 sm:max-w-sm">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customers"
            aria-label="Search customers"
            className="vb-input w-full min-h-[44px] pl-10 pr-10 py-2 text-sm rounded-full"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear customer search"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={clientTypeFilter}
            onChange={(e) => setClientTypeFilter(e.target.value as 'All' | ClientType)}
            aria-label="Filter customers by client type"
            className="vb-input min-h-[44px] px-3.5 py-2 text-xs sm:text-sm rounded-full cursor-pointer"
          >
            <option value="All">All client types</option>
            {CLIENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setClientTypeFilter('All');
              }}
              className="vb-btn-outline min-h-[44px] px-4 py-2 text-xs cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Directory Content */}
      {isLoading ? (
        <CustomersDirectorySkeleton />
      ) : allCustomers.length === 0 ? (
        <div
          className="vb-admin-card rounded-2xl p-10 sm:p-12 text-center max-w-2xl mx-auto"
          data-testid="customers-empty-state"
        >
          <div className="w-12 h-12 rounded-full bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40 flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No customers recorded yet
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Real customers appear here automatically as soon as orders or supply inquiries are logged from the store.
          </p>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="vb-admin-card rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-[var(--text-primary)]">
            No customers match your filters
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Try clearing your search or selecting another client type.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((customer) => {
            const isExpanded = Boolean(expandedCustomerIds[customer.id]);
            const historyOrders =
              loadedHistoryByPhone[customer.customerPhoneNormalized] ?? customer.orders;
            const isLoadingHistory =
              loadingHistoryPhone === customer.customerPhoneNormalized;
            const telHref = `tel:${customer.customerPhone.replace(/\s+/g, '')}`;
            const whatsappHref = buildCustomerDirectWhatsAppUrl(
              customer.customerPhone,
              historyOrders[0]?.orderNumber,
              customer.customerName
            );

            return (
              <div
                key={customer.id}
                data-testid={`customer-card-${customer.id}`}
                className="vb-admin-card rounded-2xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-[var(--text-primary)] truncate">
                        {customer.customerName}
                      </h2>
                      <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-semibold text-[var(--brand-accent-ink)]">
                        {customer.clientType}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <a
                        href={telHref}
                        className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent-ink)] min-h-[44px] sm:min-h-0 py-1"
                      >
                        <Phone className="w-3.5 h-3.5 text-[var(--brand-accent-ink)] shrink-0" aria-hidden="true" />
                        <span>{customer.customerPhone}</span>
                      </a>

                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {customer.primaryZone}
                          {customer.primaryAddress ? ` — ${customer.primaryAddress}` : ''}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                      <span>
                        {customer.orderCount} {customer.orderCount === 1 ? 'order' : 'orders'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatKg(customer.totalWeightKg)} total</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Last order{' '}
                        {new Date(customer.lastOrderAt).toLocaleDateString('en-KE', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={telHref}
                      className="vb-btn-outline min-h-[44px] px-4 py-2 text-xs whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Call</span>
                    </a>

                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vb-btn-primary min-h-[44px] px-4 py-2 text-xs whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void toggleExpand(customer)}
                      aria-expanded={isExpanded}
                      className="min-h-[44px] px-3.5 py-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] hover:border-[var(--brand-gold)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-[var(--brand-accent-ink)]" aria-hidden="true" />
                      <span>History ({customer.orderCount})</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] divide-y divide-[var(--border-subtle)]">
                    {isLoadingHistory ? (
                      <div className="p-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Loading customer order history...</span>
                      </div>
                    ) : historyOrders.length === 0 ? (
                      <div className="p-4 text-xs text-[var(--text-muted)]">
                        No recent orders loaded for this customer.
                      </div>
                    ) : (
                      historyOrders.map((order) => {
                        const statusMeta =
                          ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                        const totalKg =
                          order.totalKg ?? calculateOrderTotalWeightKg(order.items);
                        return (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() => onSelectOrder(order.id)}
                            className="w-full min-h-[52px] px-4 sm:px-5 py-3 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono tabular-nums text-xs font-bold text-[var(--text-primary)]">
                                  {order.orderNumber}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border transition-colors duration-300 ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                                >
                                  {order.status}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                  {new Date(order.createdAt).toLocaleString('en-KE', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-secondary)] truncate mt-1">
                                {formatOrderItemsSummary(order, 3)}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono tabular-nums text-xs font-bold text-[var(--brand-accent-ink)]">
                                {formatKg(totalKg)}
                              </span>
                              <span className="text-xs font-semibold text-[var(--brand-accent-ink)]">
                                Inspect &rarr;
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {hasMoreCustomers && onLoadMoreCustomers && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={loadingMoreCustomers}
                onClick={() => void onLoadMoreCustomers()}
                className="vb-btn-outline min-h-[44px] px-6 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loadingMoreCustomers && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{loadingMoreCustomers ? 'Loading more...' : 'Load more customers'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
