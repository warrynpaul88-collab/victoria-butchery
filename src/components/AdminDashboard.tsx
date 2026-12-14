import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  MessageCircle,
  MessageSquareText,
  Package,
  Phone,
  PhoneCall,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useAdminChats } from '../hooks/useAdminChats';
import {
  buildWhatsAppOrderUrl,
  calculateOrderTotalWeightKg,
  formatKg,
  ORDER_STATUS_META,
} from '../lib/butcheryLogic';
import { signOutStaff } from '../lib/firebase';
import type {
  AdminSection,
  ClientType,
  Order,
  OrderItem,
  OrderInternalNotes,
  OrderStatus,
  Product,
} from '../types';
import { AdminLayout } from './AdminLayout';
import { AdminLoginScreen } from './AdminLoginScreen';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import { OrderDetailSlideOut } from './OrderDetailSlideOut';

interface AdminDashboardProps {
  products: Product[];
  orders: Order[];
  firebaseUser: User | null;
  authReady: boolean;
  isFirebaseAdmin: boolean;
  adminCheckLoading: boolean;
  ordersLoading: boolean;
  ordersError: string | null;
  productsLoading: boolean;
  productsError: string | null;
  onUpdateOrderStatus: (
    orderId: string,
    nextStatus: OrderStatus
  ) => Promise<'deducted' | 'restored' | 'none'>;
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
  onSyncCatalogToCloud: () => Promise<void>;
  onBackToStore: () => void;
  onNotify: (message: string) => void;
}

const UPCOMING_STAGE_COPY: Record<
  Exclude<AdminSection, 'dashboard' | 'messages'>,
  {
    eyebrow: string;
    title: string;
    description: string;
    icon: typeof ShoppingBag;
  }
> = {
  orders: {
    eyebrow: 'Operations Workspace',
    title: 'Orders Workspace',
    description:
      'Searchable, filterable orders with batch actions and full order management.',
    icon: ShoppingBag,
  },
  customers: {
    eyebrow: 'Operations Directory',
    title: 'Customers Directory',
    description:
      'Customers grouped automatically by phone number with total order count, client type, and expandable order history.',
    icon: Users,
  },
  products: {
    eyebrow: 'Catalog Management',
    title: 'Products & Cuts Management',
    description:
      'Add, edit, hide, and show beef, goat, chicken, and pork cuts with zero prices—synced live to the public storefront.',
    icon: Package,
  },
};

function formatRelativeTime(dateInput: string | Date | number): string {
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return 'Recently';
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
}

const STATUS_LEFT_BORDER: Record<OrderStatus, string> = {
  New: 'border-l-4 border-l-blue-600 dark:border-l-blue-400',
  Called: 'border-l-4 border-l-amber-500 dark:border-l-amber-400',
  Confirmed: 'border-l-4 border-l-purple-600 dark:border-l-purple-400',
  Delivered: 'border-l-4 border-l-emerald-600 dark:border-l-emerald-400',
  Cancelled: 'border-l-4 border-l-stone-400 dark:border-l-zinc-500',
};

export function AdminDashboard({
  orders,
  firebaseUser,
  authReady,
  isFirebaseAdmin,
  adminCheckLoading,
  ordersLoading,
  ordersError,
  productsError,
  onUpdateOrderStatus,
  onUpdateOrderDetails,
  onLoadInternalNotes,
  onSaveInternalNotes,
  onViewOrderSlip,
  onBackToStore,
  onNotify,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [dashboardStatusFilter, setDashboardStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [actionInProgressOrderId, setActionInProgressOrderId] = useState<string | null>(null);

  const adminChats = useAdminChats({
    isFirebaseAdmin,
    firebaseUser,
    onOpenMessagesTab: () => setActiveSection('messages'),
  });

  const selectedOrderForSlideOut = useMemo(() => {
    if (!selectedOrderId) return null;
    return orders.find((o) => o.id === selectedOrderId) ?? null;
  }, [orders, selectedOrderId]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'New').length,
    [orders]
  );

  const calledOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Called').length,
    [orders]
  );

  const confirmedCount = useMemo(
    () => orders.filter((o) => o.status === 'Confirmed').length,
    [orders]
  );

  const deliveredTodayCount = useMemo(() => {
    return orders.filter((o) => {
      if (o.status !== 'Delivered') return false;
      const day = o.deliveredAt ? o.deliveredAt.slice(0, 10) : o.createdAt.slice(0, 10);
      return day === todayIso;
    }).length;
  }, [orders, todayIso]);

  const needsAttentionOrders = useMemo(() => {
    return orders.filter((o) => o.status === 'New' || o.status === 'Called');
  }, [orders]);

  const filteredLatestOrders = useMemo(() => {
    return orders.filter((order) => {
      if (dashboardStatusFilter !== 'All' && order.status !== dashboardStatusFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.includes(q) ||
        order.deliveryAddress.toLowerCase().includes(q) ||
        order.deliveryZone.toLowerCase().includes(q)
      );
    });
  }, [orders, dashboardStatusFilter, searchQuery]);

  const handleSignOut = async () => {
    await signOutStaff();
    onNotify('Signed out of Victoria Butcheries Admin.');
  };

  const handleKpiCardClick = (target: 'new' | 'called' | 'confirmed' | 'delivered' | 'messages') => {
    if (target === 'messages') {
      setActiveSection('messages');
      return;
    }
    if (target === 'new') {
      setDashboardStatusFilter((prev) => (prev === 'New' ? 'All' : 'New'));
    } else if (target === 'called') {
      setDashboardStatusFilter((prev) => (prev === 'Called' ? 'All' : 'Called'));
    } else if (target === 'confirmed') {
      setDashboardStatusFilter((prev) => (prev === 'Confirmed' ? 'All' : 'Confirmed'));
    } else if (target === 'delivered') {
      setDashboardStatusFilter((prev) => (prev === 'Delivered' ? 'All' : 'Delivered'));
    }

    const ordersEl = document.getElementById('dashboard-latest-orders');
    if (ordersEl) {
      ordersEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleQuickMarkCalled = async (e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    setActionInProgressOrderId(order.id);
    try {
      await onUpdateOrderStatus(order.id, 'Called');
      onNotify(`Order ${order.orderNumber} marked as Called.`);
    } catch {
      onNotify(`Failed to update order ${order.orderNumber}.`);
    } finally {
      setActionInProgressOrderId(null);
    }
  };

  if (!authReady || adminCheckLoading) {
    return (
      <div
        className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center px-4 transition-colors duration-200"
        data-testid="admin-auth-loading"
      >
        <div className="vb-card rounded-2xl px-8 py-7 text-center max-w-sm w-full">
          <Loader2
            className="w-6 h-6 text-[var(--brand-accent-ink)] animate-spin mx-auto"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
            Verifying admin session...
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Checking approved staff access with Firebase.
          </p>
        </div>
      </div>
    );
  }

  if (!isFirebaseAdmin) {
    return (
      <AdminLoginScreen
        onBackToStore={onBackToStore}
        onNotify={onNotify}
      />
    );
  }

  return (
    <AdminLayout
      activeSection={activeSection}
      adminEmail={firebaseUser?.email ?? null}
      newOrdersCount={newOrdersCount}
      unreadMessagesCount={adminChats.totalUnreadCount}
      onSelectSection={setActiveSection}
      onBackToStore={onBackToStore}
      onSignOut={handleSignOut}
    >
      {activeSection === 'messages' ? (
        <div className="space-y-4">
          <div className="hidden lg:block">
            <p className="vb-eyebrow">Live Customer Support</p>
            <h1 className="font-display text-3xl font-bold text-[var(--text-primary)] mt-1">
              Messages
            </h1>
          </div>

          <AdminMessagesPanel
            isFirebaseAdmin={isFirebaseAdmin}
            conversations={adminChats.conversations}
            selectedChatId={adminChats.selectedChatId}
            selectedConversation={adminChats.selectedConversation}
            activeMessages={adminChats.activeMessages}
            loadingConversations={adminChats.loadingConversations}
            listenerError={adminChats.listenerError}
            alertsEnabled={adminChats.alertsEnabled}
            notificationPermission={adminChats.notificationPermission}
            onSelectChat={adminChats.setSelectedChatId}
            onEnableAlerts={adminChats.enableAlerts}
            onDisableAlerts={adminChats.disableAlerts}
            onSendReply={adminChats.sendAdminReply}
            onRetryReply={adminChats.retryAdminReply}
            onSetConversationStatus={adminChats.setConversationStatus}
            onNotify={onNotify}
          />
        </div>
      ) : activeSection === 'dashboard' ? (
        /* SECTION 1: DASHBOARD */
        <div className="space-y-6" data-testid="admin-section-dashboard">
          {ordersError && (
            <div
              role="alert"
              className="rounded-2xl bg-[var(--brand-surface-tint)] border border-[var(--brand-primary)]/35 px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--text-error)]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{ordersError}</p>
            </div>
          )}

          {/* 1. "NEEDS ATTENTION" STRIP */}
          <div
            data-testid="admin-needs-attention-strip"
            className="vb-card rounded-2xl overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-3.5 bg-[var(--bg-surface-muted)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--brand-surface-tint)] border border-[var(--brand-gold)]/45 text-[var(--brand-accent-ink)] flex items-center justify-center shrink-0">
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">
                      Needs Attention
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/45">
                      {needsAttentionOrders.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Orders marked <strong className="text-[var(--text-primary)]">New</strong> or{' '}
                    <strong className="text-[var(--text-primary)]">Called</strong> requiring telephone contact before cutting.
                  </p>
                </div>
              </div>
            </div>

            {needsAttentionOrders.length === 0 ? (
              <div className="p-5 flex items-center gap-3 text-xs text-[#15803D] dark:text-[#86EFAC] bg-[#F0FDF4]/50 dark:bg-[#14532D]/20">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" aria-hidden="true" />
                <p className="font-medium">
                  All customer orders have been contacted and confirmed. No urgent follow-ups pending right now.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] max-h-80 overflow-y-auto">
                {needsAttentionOrders.slice(0, 6).map((order) => {
                  const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                  const relativeTime = formatRelativeTime(order.createdAt);
                  const isUpdating = actionInProgressOrderId === order.id;

                  return (
                    <div
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className="p-3.5 sm:px-5 sm:py-3 hover:bg-[var(--bg-surface-muted)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 mt-1.5 sm:mt-0 ${
                            order.status === 'New' ? 'bg-blue-600 dark:bg-blue-400' : 'bg-amber-600 dark:bg-amber-400'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-xs text-[var(--text-primary)] group-hover:text-[var(--brand-accent-ink)]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] font-mono tabular-nums">
                              {relativeTime}
                            </span>
                            <span
                              className={`text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                                order.status === 'New'
                                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate mt-0.5">
                            {order.customerName}{' '}
                            <span className="font-mono font-normal text-[var(--text-secondary)]">
                              ({order.customerPhone})
                            </span>
                            <span className="font-normal text-[var(--text-muted)]"> · {order.deliveryZone}</span>
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0 self-end sm:self-auto"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <a
                          href={cleanTel}
                          className="vb-btn-primary min-h-[36px] px-3.5 text-xs shadow-2xs cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                          <span>Call now</span>
                        </a>

                        {order.status === 'New' && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={(e) => handleQuickMarkCalled(e, order)}
                            className="min-h-[36px] px-3 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] hover:border-amber-500 text-xs font-semibold text-[var(--text-primary)] hover:text-amber-700 dark:hover:text-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <PhoneCall className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                            <span>Mark as called</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="min-h-[36px] px-3 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-primary)] hover:text-white text-xs font-semibold text-[var(--brand-accent-ink)] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>Details</span>
                          <ChevronRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. SUMMARY METRIC CARDS */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <button
              type="button"
              onClick={() => handleKpiCardClick('new')}
              data-testid="kpi-card-new"
              className={`p-4 vb-card rounded-2xl border-t-4 border-t-blue-600 dark:border-t-blue-400 hover:-translate-y-0.5 transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'New' ? 'ring-2 ring-blue-600 dark:ring-blue-400' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  New Orders
                </span>
                <div className="w-7 h-7 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <Package className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                {ordersLoading ? '—' : newOrdersCount}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">
                Awaiting review
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiCardClick('called')}
              data-testid="kpi-card-called"
              className={`p-4 vb-card rounded-2xl border-t-4 border-t-amber-500 dark:border-t-amber-400 hover:-translate-y-0.5 transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Called' ? 'ring-2 ring-amber-500 dark:ring-amber-400' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Called
                </span>
                <div className="w-7 h-7 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                {ordersLoading ? '—' : calledOrdersCount}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">
                Phone contacted
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiCardClick('confirmed')}
              data-testid="kpi-card-confirmed"
              className={`p-4 vb-card rounded-2xl border-t-4 border-t-purple-600 dark:border-t-purple-400 hover:-translate-y-0.5 transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Confirmed' ? 'ring-2 ring-purple-600 dark:ring-purple-400' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                  Confirmed
                </span>
                <div className="w-7 h-7 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors">
                {ordersLoading ? '—' : confirmedCount}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">
                Being cut &amp; packed
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiCardClick('delivered')}
              data-testid="kpi-card-delivered"
              className={`p-4 vb-card rounded-2xl border-t-4 border-t-emerald-600 dark:border-t-emerald-400 hover:-translate-y-0.5 transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Delivered' ? 'ring-2 ring-emerald-600 dark:ring-emerald-400' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Delivered Today
                </span>
                <div className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                {ordersLoading ? '—' : deliveredTodayCount}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">
                Completed today
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleKpiCardClick('messages')}
              data-testid="kpi-card-unread-messages"
              className="col-span-2 sm:col-span-1 p-4 vb-card rounded-2xl border-t-4 border-t-[var(--brand-primary)] hover:-translate-y-0.5 transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-accent-ink)]">
                  Unread Chats
                </span>
                <div className="w-7 h-7 rounded-xl bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] flex items-center justify-center">
                  <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-accent-ink)] transition-colors">
                {adminChats.loadingConversations ? '—' : adminChats.totalUnreadCount}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-1">
                Open live chat inbox &rarr;
              </p>
            </button>
          </div>

          {/* 3. LATEST ORDERS SECTION */}
          <div
            id="dashboard-latest-orders"
            className="vb-card rounded-2xl overflow-hidden"
          >
            <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-3 bg-[var(--bg-surface-muted)]">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <span>Orders List</span>
                    <span className="text-xs font-mono font-normal text-[var(--text-secondary)] px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      {filteredLatestOrders.length} {filteredLatestOrders.length === 1 ? 'order' : 'orders'}
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Click any order row to inspect cuts, update status, and print order slips.
                  </p>
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search order #, customer, phone..."
                    className="vb-input w-full pl-9 pr-8 py-2 text-xs rounded-full"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {(['All', 'New', 'Called', 'Confirmed', 'Delivered', 'Cancelled'] as const).map((status) => {
                  const isActive = dashboardStatusFilter === status;
                  const count =
                    status === 'All'
                      ? orders.length
                      : orders.filter((o) => o.status === status).length;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setDashboardStatusFilter(status)}
                      data-testid={`filter-tab-${status.toLowerCase()}`}
                      className={`min-h-[34px] px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55 shadow-xs'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      <span>{status}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {ordersLoading ? (
              <div className="p-12 text-center" data-testid="orders-loading-state">
                <Loader2 className="w-6 h-6 text-[var(--brand-accent-ink)] animate-spin mx-auto" />
                <p className="mt-2 text-xs font-semibold text-[var(--text-primary)]">Loading latest orders...</p>
              </div>
            ) : filteredLatestOrders.length === 0 ? (
              <div className="p-10 text-center" data-testid="orders-empty-state">
                <div className="w-12 h-12 rounded-full vb-surface-muted text-[var(--brand-accent-ink)] flex items-center justify-center mx-auto mb-3">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {searchQuery || dashboardStatusFilter !== 'All'
                    ? 'No matching orders found'
                    : 'No orders logged yet today'}
                </h3>
                <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto mt-1">
                  {searchQuery || dashboardStatusFilter !== 'All'
                    ? 'Try clearing your search query or switching to another status filter.'
                    : 'Customer orders and inquiry submissions will appear here in real time.'}
                </p>
                {(searchQuery || dashboardStatusFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setDashboardStatusFilter('All');
                    }}
                    className="mt-3 text-xs font-semibold text-[var(--brand-accent-ink)] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs" data-testid="latest-orders-table">
                    <thead className="bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] uppercase tracking-wider text-[10px] border-b border-[var(--border-subtle)]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Order # &amp; Time</th>
                        <th className="py-3 px-4 font-semibold">Customer &amp; Phone</th>
                        <th className="py-3 px-4 font-semibold">Client Type</th>
                        <th className="py-3 px-4 font-semibold">Delivery Location</th>
                        <th className="py-3 px-4 font-semibold">Cuts / Weight</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredLatestOrders.slice(0, 20).map((order) => {
                        const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                        const totalKg = calculateOrderTotalWeightKg(order.items);
                        const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                        const whatsappLink = buildWhatsAppOrderUrl(order);
                        const relativeTime = formatRelativeTime(order.createdAt);
                        const leftBorderClass = STATUS_LEFT_BORDER[order.status] ?? 'border-l-4 border-l-stone-300';
                        const isUpdating = actionInProgressOrderId === order.id;

                        return (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedOrderId(order.id)}
                            className={`${leftBorderClass} hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer group`}
                            data-testid={`order-row-${order.orderNumber}`}
                          >
                            <td className="py-3.5 px-4">
                              <span className="font-mono font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-accent-ink)] transition-colors">
                                {order.orderNumber}
                              </span>
                              <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] mt-0.5">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                <span className="font-mono tabular-nums">{relativeTime}</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[var(--text-primary)] truncate max-w-[150px]">
                                {order.customerName}
                              </p>
                              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                                {order.customerPhone}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block ${
                                  order.clientType === 'Hotel'
                                    ? 'bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/45'
                                    : order.clientType === 'Supermarket'
                                    ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                                }`}
                              >
                                {order.clientType}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 max-w-[180px]">
                              <p className="font-medium text-[var(--text-primary)] truncate">
                                {order.deliveryZone}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] truncate">
                                {order.deliveryAddress}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <p className="font-mono font-bold text-[var(--text-primary)]">
                                {formatKg(totalKg)}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {order.items.length} {order.items.length === 1 ? 'cut' : 'cuts'}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border inline-block whitespace-nowrap ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                              >
                                {order.status}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div
                                className="inline-flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {order.status === 'New' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={(e) => handleQuickMarkCalled(e, order)}
                                    title="Mark order as Called"
                                    className="h-8 px-2.5 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] hover:border-amber-500 text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <PhoneCall className="w-3 h-3" aria-hidden="true" />
                                    <span>Called</span>
                                  </button>
                                )}

                                <a
                                  href={cleanTel}
                                  title="Call customer"
                                  className="w-8 h-8 rounded-full bg-[var(--bg-surface-muted)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>

                                <a
                                  href={whatsappLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp customer"
                                  className="w-8 h-8 rounded-full bg-[var(--brand-surface-tint)] hover:bg-[var(--brand-primary)] text-[var(--brand-accent-ink)] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>

                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderId(order.id)}
                                  className="h-8 px-3 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-primary)] text-[var(--brand-accent-ink)] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span>Details</span>
                                  <ChevronRight className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards View */}
                <div className="md:hidden divide-y divide-[var(--border-subtle)]" data-testid="latest-orders-mobile-list">
                  {filteredLatestOrders.slice(0, 20).map((order) => {
                    const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                    const totalKg = calculateOrderTotalWeightKg(order.items);
                    const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                    const whatsappLink = buildWhatsAppOrderUrl(order);
                    const relativeTime = formatRelativeTime(order.createdAt);
                    const leftBorderClass = STATUS_LEFT_BORDER[order.status] ?? 'border-l-4 border-l-stone-300';
                    const isUpdating = actionInProgressOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`${leftBorderClass} p-4 hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer space-y-2.5`}
                        data-testid={`order-mobile-card-${order.orderNumber}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                              {relativeTime}
                            </span>
                          </div>

                          <span
                            className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                          >
                            {order.status}
                          </span>
                        </div>

                        <div className="text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[var(--text-primary)]">{order.customerName}</p>
                            <span
                              className={`text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                order.clientType === 'Hotel'
                                  ? 'bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40'
                                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {order.clientType}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                            {order.customerPhone} · {order.deliveryZone}
                          </p>
                        </div>

                        <div className="vb-surface-muted rounded-xl px-3 py-2 text-xs flex items-center justify-between">
                          <span className="text-[var(--text-secondary)]">
                            {order.items.length} {order.items.length === 1 ? 'cut' : 'cuts'}
                          </span>
                          <span className="font-mono font-bold text-[var(--text-primary)]">
                            {formatKg(totalKg)}
                          </span>
                        </div>

                        <div
                          className="pt-1.5 flex items-center justify-between gap-2 flex-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            <a
                              href={cleanTel}
                              className="min-h-[40px] px-3 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5 text-[var(--brand-accent-ink)]" aria-hidden="true" />
                              <span>Call</span>
                            </a>

                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vb-btn-primary min-h-[40px] px-3 text-xs"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>

                            {order.status === 'New' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={(e) => handleQuickMarkCalled(e, order)}
                                className="min-h-[40px] px-2.5 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-strong)] text-xs font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <PhoneCall className="w-3 h-3" aria-hidden="true" />
                                <span>Called</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="min-h-[40px] px-3 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-primary)] text-xs font-semibold text-[var(--brand-accent-ink)] hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>Details</span>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <OrderDetailSlideOut
            order={selectedOrderForSlideOut}
            isOpen={Boolean(selectedOrderForSlideOut)}
            onClose={() => setSelectedOrderId(null)}
            onUpdateStatus={onUpdateOrderStatus}
            onUpdateOrderDetails={onUpdateOrderDetails}
            onLoadInternalNotes={onLoadInternalNotes}
            onSaveInternalNotes={onSaveInternalNotes}
            onViewOrderSlip={onViewOrderSlip}
            onNotify={onNotify}
          />
        </div>
      ) : (
        /* Upcoming Stages Placeholder */
        (() => {
          const meta = UPCOMING_STAGE_COPY[activeSection as Exclude<AdminSection, 'dashboard' | 'messages'>];
          const Icon = meta?.icon ?? ShoppingBag;
          return (
            <div className="space-y-6" data-testid={`admin-stage1-section-${activeSection}`}>
              <div className="hidden lg:block">
                <p className="vb-eyebrow">{meta?.eyebrow}</p>
                <h1 className="font-display text-3xl font-bold text-[var(--text-primary)] mt-1">
                  {meta?.title}
                </h1>
              </div>

              {(ordersError || productsError) && (
                <div
                  role="alert"
                  className="rounded-2xl bg-[var(--brand-surface-tint)] border border-[var(--brand-primary)]/35 px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--text-error)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>{ordersError || productsError}</p>
                </div>
              )}

              <div className="vb-card rounded-2xl p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl vb-surface-muted text-[var(--brand-accent-ink)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="vb-eyebrow lg:hidden">{meta?.eyebrow}</p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-0.5 lg:mt-0">
                      {meta?.title}
                    </h2>
                    <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                      {meta?.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveSection('dashboard')}
                    className="vb-btn-outline min-h-[42px] px-5 py-2 text-xs sm:text-sm cursor-pointer"
                  >
                    <span>&larr; Back to Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('messages')}
                    className="vb-btn-primary min-h-[42px] px-5 py-2 text-xs sm:text-sm cursor-pointer"
                  >
                    <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                    <span>Open Live Chat Inbox</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      )}
    </AdminLayout>
  );
}
