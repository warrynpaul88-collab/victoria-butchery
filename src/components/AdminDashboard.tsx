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
  Sparkles,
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
  New: 'border-l-4 border-l-blue-600',
  Called: 'border-l-4 border-l-amber-500',
  Confirmed: 'border-l-4 border-l-purple-600',
  Delivered: 'border-l-4 border-l-emerald-600',
  Cancelled: 'border-l-4 border-l-stone-400',
};

export function AdminDashboard({
  products,
  orders,
  firebaseUser,
  authReady,
  isFirebaseAdmin,
  adminCheckLoading,
  ordersLoading,
  ordersError,
  productsLoading,
  productsError,
  onUpdateOrderStatus,
  onUpdateOrderDetails,
  onLoadInternalNotes,
  onSaveInternalNotes,
  onViewOrderSlip,
  onSyncCatalogToCloud,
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

  // Calculate active selected order directly from live orders so updates reflect instantly
  const selectedOrderForSlideOut = useMemo(() => {
    if (!selectedOrderId) return null;
    return orders.find((o) => o.id === selectedOrderId) ?? null;
  }, [orders, selectedOrderId]);

  // Today ISO date in Kenyan / local format
  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  // 5 KPI counts calculated in memory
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

  // Needs Attention orders (orders still marked New or Called)
  const needsAttentionOrders = useMemo(() => {
    return orders.filter((o) => o.status === 'New' || o.status === 'Called');
  }, [orders]);

  // Latest Orders list (filtered by status & search)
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
        className="min-h-screen bg-[#F8F4EC] flex items-center justify-center px-4"
        data-testid="admin-auth-loading"
      >
        <div className="bg-white border border-[#E5DCCD] rounded-xl px-8 py-7 text-center shadow-sm max-w-sm w-full">
          <Loader2
            className="w-6 h-6 text-[#6E0F1F] animate-spin mx-auto"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-semibold text-[#171412]">
            Verifying admin session...
          </p>
          <p className="mt-1 text-xs text-[#6B6157]">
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E0F1F]">
              Live Customer Support
            </p>
            <h1 className="font-display text-3xl font-bold text-[#171412] mt-1">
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
          {/* Firestore Error Alert */}
          {ordersError && (
            <div
              role="alert"
              className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex items-start gap-2.5 text-xs text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{ordersError}</p>
            </div>
          )}

          {/* 1. "NEEDS ATTENTION" STRIP (Orders still marked New or Called) */}
          <div
            data-testid="admin-needs-attention-strip"
            className="rounded-xl bg-white border border-[#E5DCCD] shadow-xs overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-3.5 bg-[#FAF7F2] border-b border-[#EFE8DC] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center shrink-0">
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-[#171412]">
                      Needs Attention
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#6E0F1F] text-white">
                      {needsAttentionOrders.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#756A5F]">
                    Orders marked <strong className="text-[#171412]">New</strong> or{' '}
                    <strong className="text-[#171412]">Called</strong> requiring telephone contact before cutting.
                  </p>
                </div>
              </div>
            </div>

            {needsAttentionOrders.length === 0 ? (
              <div className="p-5 flex items-center gap-3 text-xs text-[#15803D] bg-[#F0FDF4]/50">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                <p className="font-medium">
                  All customer orders have been contacted and confirmed. No urgent follow-ups pending right now.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFE8DC] max-h-80 overflow-y-auto">
                {needsAttentionOrders.slice(0, 6).map((order) => {
                  const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                  const relativeTime = formatRelativeTime(order.createdAt);
                  const isUpdating = actionInProgressOrderId === order.id;

                  return (
                    <div
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className="p-3.5 sm:px-5 sm:py-3 hover:bg-[#F8F4EC]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
                    >
                      {/* Order info */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 mt-1.5 sm:mt-0 ${
                            order.status === 'New' ? 'bg-[#1D4ED8]' : 'bg-[#B45309]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-xs text-[#171412] group-hover:text-[#6E0F1F]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[10px] text-[#756A5F] font-mono tabular-nums">
                              {relativeTime}
                            </span>
                            <span
                              className={`text-[9px] font-semibold uppercase px-1.5 py-0.2 rounded-full ${
                                order.status === 'New'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#171412] truncate mt-0.5">
                            {order.customerName}{' '}
                            <span className="font-mono font-normal text-[#756A5F]">
                              ({order.customerPhone})
                            </span>
                            <span className="font-normal text-[#8C8277]"> · {order.deliveryZone}</span>
                          </p>
                        </div>
                      </div>

                      {/* Call Now and Mark as called buttons */}
                      <div
                        className="flex items-center gap-2 shrink-0 self-end sm:self-auto"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Call now button */}
                        <a
                          href={cleanTel}
                          className="min-h-[36px] px-3 rounded-lg bg-[#6E0F1F] text-white text-xs font-semibold hover:bg-[#540B17] inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#D8C19A]" aria-hidden="true" />
                          <span>Call now</span>
                        </a>

                        {/* One-click Mark as Called button */}
                        {order.status === 'New' && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={(e) => handleQuickMarkCalled(e, order)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#FAF7F2] border border-[#D8CEBE] hover:border-[#B45309] text-xs font-semibold text-[#171412] hover:text-[#B45309] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <PhoneCall className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                            <span>Mark as called</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#D8CEBE] hover:border-[#B8935A] bg-white text-xs font-semibold text-[#171412] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>Details</span>
                          <ChevronRight className="w-3 h-3 text-[#B8935A]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. REDESIGNED SUMMARY METRIC CARDS (Coloured Accent Line, Soft Hover Lift, Filter Trigger) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {/* Card 1: New Orders */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('new')}
              data-testid="kpi-card-new"
              className={`p-4 rounded-xl bg-white border border-[#E5DCCD] border-t-4 border-t-blue-600 hover:-translate-y-1 hover:shadow-md transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'New' ? 'ring-2 ring-blue-600 bg-blue-50/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                  New Orders
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Package className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-blue-700 transition-colors">
                {ordersLoading ? '—' : newOrdersCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Awaiting review
              </p>
            </button>

            {/* Card 2: Called */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('called')}
              data-testid="kpi-card-called"
              className={`p-4 rounded-xl bg-white border border-[#E5DCCD] border-t-4 border-t-amber-500 hover:-translate-y-1 hover:shadow-md transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Called' ? 'ring-2 ring-amber-500 bg-amber-50/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                  Called
                </span>
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-amber-700 transition-colors">
                {ordersLoading ? '—' : calledOrdersCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Phone contacted
              </p>
            </button>

            {/* Card 3: Confirmed */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('confirmed')}
              data-testid="kpi-card-confirmed"
              className={`p-4 rounded-xl bg-white border border-[#E5DCCD] border-t-4 border-t-purple-600 hover:-translate-y-1 hover:shadow-md transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Confirmed' ? 'ring-2 ring-purple-600 bg-purple-50/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-700">
                  Confirmed
                </span>
                <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-purple-700 transition-colors">
                {ordersLoading ? '—' : confirmedCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Being cut &amp; packed
              </p>
            </button>

            {/* Card 4: Delivered Today */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('delivered')}
              data-testid="kpi-card-delivered"
              className={`p-4 rounded-xl bg-white border border-[#E5DCCD] border-t-4 border-t-emerald-600 hover:-translate-y-1 hover:shadow-md transition-all text-left group cursor-pointer ${
                dashboardStatusFilter === 'Delivered' ? 'ring-2 ring-emerald-600 bg-emerald-50/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Delivered Today
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-emerald-700 transition-colors">
                {ordersLoading ? '—' : deliveredTodayCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Completed today
              </p>
            </button>

            {/* Card 5: Unread Messages */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('messages')}
              data-testid="kpi-card-unread-messages"
              className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-white border border-[#E5DCCD] border-t-4 border-t-[#6E0F1F] hover:-translate-y-1 hover:shadow-md transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E0F1F]">
                  Unread Chats
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#FDF2F4] text-[#6E0F1F] flex items-center justify-center">
                  <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-[#6E0F1F] transition-colors">
                {adminChats.loadingConversations ? '—' : adminChats.totalUnreadCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Open live chat inbox &rarr;
              </p>
            </button>
          </div>

          {/* 3. LATEST ORDERS SECTION (Coloured Left Bar, Relative Time, One-Click Mark as Called) */}
          <div
            id="dashboard-latest-orders"
            className="bg-white border border-[#E5DCCD] rounded-xl shadow-xs overflow-hidden"
          >
            {/* Orders Header & Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-[#EFE8DC] space-y-3 bg-[#FAF7F2]">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#171412] flex items-center gap-2">
                    <span>Orders List</span>
                    <span className="text-xs font-mono font-normal text-[#6B6157] px-2 py-0.5 rounded-full bg-white border border-[#E5DCCD]">
                      {filteredLatestOrders.length} {filteredLatestOrders.length === 1 ? 'order' : 'orders'}
                    </span>
                  </h2>
                  <p className="text-xs text-[#6B6157] mt-0.5">
                    Click any order row to inspect cuts, update status, and print order slips.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 text-[#8C8277] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search order #, customer, phone..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-[#D8CEBE] rounded-lg text-[#171412] placeholder:text-[#8C8277] focus:outline-none focus:border-[#6E0F1F]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8277] hover:text-[#171412] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Status Filter Tabs */}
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
                      className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#171412] text-white shadow-xs'
                          : 'bg-white text-[#575049] hover:bg-[#F8F4EC] border border-[#E5DCCD]'
                      }`}
                    >
                      <span>{status}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isActive ? 'bg-white/20 text-white' : 'bg-[#F8F4EC] text-[#6B6157]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Orders Content: Table on Desktop (>= 768px), Stacked Cards on Mobile (< 768px) */}
            {ordersLoading ? (
              <div className="p-12 text-center" data-testid="orders-loading-state">
                <Loader2 className="w-6 h-6 text-[#6E0F1F] animate-spin mx-auto" />
                <p className="mt-2 text-xs font-semibold text-[#171412]">Loading latest orders...</p>
              </div>
            ) : filteredLatestOrders.length === 0 ? (
              <div className="p-10 text-center" data-testid="orders-empty-state">
                <div className="w-12 h-12 rounded-full bg-[#F8F4EC] border border-[#E5DCCD] text-[#6E0F1F] flex items-center justify-center mx-auto mb-3">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-[#171412]">
                  {searchQuery || dashboardStatusFilter !== 'All'
                    ? 'No matching orders found'
                    : 'No orders logged yet today'}
                </h3>
                <p className="text-xs text-[#6B6157] max-w-sm mx-auto mt-1">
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
                    className="mt-3 text-xs font-semibold text-[#6E0F1F] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table View (>= 768px) with Left Status Color Bar & Relative Time */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs" data-testid="latest-orders-table">
                    <thead className="bg-[#FAF7F2] text-[#6B6157] uppercase tracking-wider text-[10px] border-b border-[#EFE8DC]">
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
                    <tbody className="divide-y divide-[#EFE8DC]">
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
                            className={`${leftBorderClass} hover:bg-[#F8F4EC]/60 transition-colors cursor-pointer group`}
                            data-testid={`order-row-${order.orderNumber}`}
                          >
                            {/* Order Number & Relative Time */}
                            <td className="py-3.5 px-4">
                              <span className="font-mono font-bold text-[#171412] group-hover:text-[#6E0F1F] transition-colors">
                                {order.orderNumber}
                              </span>
                              <div className="flex items-center gap-1 text-[11px] text-[#756A5F] mt-0.5">
                                <Clock className="w-3 h-3 text-[#B8935A]" aria-hidden="true" />
                                <span className="font-mono tabular-nums">{relativeTime}</span>
                              </div>
                            </td>

                            {/* Customer & Phone */}
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#171412] truncate max-w-[150px]">
                                {order.customerName}
                              </p>
                              <p className="font-mono text-[11px] text-[#6B6157]">
                                {order.customerPhone}
                              </p>
                            </td>

                            {/* Client Type */}
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full inline-block ${
                                  order.clientType === 'Hotel'
                                    ? 'bg-[#6E0F1F]/10 text-[#6E0F1F] border border-[#6E0F1F]/20'
                                    : order.clientType === 'Supermarket'
                                    ? 'bg-[#B8935A]/15 text-[#171412] border border-[#B8935A]/30'
                                    : 'bg-[#F8F4EC] text-[#575049] border border-[#E5DCCD]'
                                }`}
                              >
                                {order.clientType}
                              </span>
                            </td>

                            {/* Delivery Location */}
                            <td className="py-3.5 px-4 max-w-[180px]">
                              <p className="font-medium text-[#171412] truncate">
                                {order.deliveryZone}
                              </p>
                              <p className="text-[11px] text-[#756A5F] truncate">
                                {order.deliveryAddress}
                              </p>
                            </td>

                            {/* Cuts & Weight */}
                            <td className="py-3.5 px-4">
                              <p className="font-mono font-bold text-[#171412]">
                                {formatKg(totalKg)}
                              </p>
                              <p className="text-[11px] text-[#756A5F]">
                                {order.items.length} {order.items.length === 1 ? 'cut' : 'cuts'}
                              </p>
                            </td>

                            {/* Status Badge */}
                            <td className="py-3.5 px-4">
                              <span
                                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border inline-block whitespace-nowrap ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                              >
                                {order.status}
                              </span>
                            </td>

                            {/* Actions (Call, WhatsApp, Mark as called, Details) */}
                            <td className="py-3.5 px-4 text-right">
                              <div
                                className="inline-flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {/* One-click Mark as Called button for New orders */}
                                {order.status === 'New' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={(e) => handleQuickMarkCalled(e, order)}
                                    title="Mark order as Called"
                                    className="h-8 px-2.5 rounded-md bg-[#FAF7F2] border border-[#D8CEBE] hover:border-[#B45309] text-[11px] font-semibold text-[#B45309] inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <PhoneCall className="w-3 h-3" aria-hidden="true" />
                                    <span>Called</span>
                                  </button>
                                )}

                                <a
                                  href={cleanTel}
                                  title="Call customer"
                                  className="w-8 h-8 rounded-md bg-[#F8F4EC] hover:bg-[#EFE8DC] text-[#171412] inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Phone className="w-3.5 h-3.5 text-[#6E0F1F]" aria-hidden="true" />
                                </a>

                                <a
                                  href={whatsappLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp customer"
                                  className="w-8 h-8 rounded-md bg-[#6E0F1F]/10 hover:bg-[#6E0F1F]/20 text-[#6E0F1F] inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                </a>

                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderId(order.id)}
                                  className="h-8 px-2.5 rounded-md bg-[#171412] hover:bg-[#2F2A26] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span>Details</span>
                                  <ChevronRight className="w-3 h-3 text-[#D8C19A]" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards View (< 768px) with Left Status Color Bar */}
                <div className="md:hidden divide-y divide-[#EFE8DC]" data-testid="latest-orders-mobile-list">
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
                        className={`${leftBorderClass} p-4 hover:bg-[#F8F4EC]/60 transition-colors cursor-pointer space-y-2.5`}
                        data-testid={`order-mobile-card-${order.orderNumber}`}
                      >
                        {/* Top row: Order Number, Relative Time, Status */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[#171412]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#756A5F]">
                              {relativeTime}
                            </span>
                          </div>

                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                          >
                            {order.status}
                          </span>
                        </div>

                        {/* Customer & Location */}
                        <div className="text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[#171412]">{order.customerName}</p>
                            <span
                              className={`text-[9px] font-semibold uppercase px-1.5 py-0.2 rounded-full ${
                                order.clientType === 'Hotel'
                                  ? 'bg-[#6E0F1F]/10 text-[#6E0F1F]'
                                  : order.clientType === 'Supermarket'
                                  ? 'bg-[#B8935A]/20 text-[#171412]'
                                  : 'bg-[#F8F4EC] text-[#575049]'
                              }`}
                            >
                              {order.clientType}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B6157] font-mono mt-0.5">
                            {order.customerPhone} · {order.deliveryZone}
                          </p>
                        </div>

                        {/* Items & Total Weight */}
                        <div className="bg-[#FAF7F2] rounded-lg px-3 py-2 text-xs flex items-center justify-between">
                          <span className="text-[#6B6157]">
                            {order.items.length} {order.items.length === 1 ? 'cut' : 'cuts'}
                          </span>
                          <span className="font-mono font-bold text-[#171412]">
                            {formatKg(totalKg)}
                          </span>
                        </div>

                        {/* Actions Row (Slightly larger tap targets >= 44px) */}
                        <div
                          className="pt-1.5 flex items-center justify-between gap-2 flex-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            <a
                              href={cleanTel}
                              className="min-h-[40px] px-3 rounded-lg bg-[#171412] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#D8C19A]" aria-hidden="true" />
                              <span>Call</span>
                            </a>

                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-3 rounded-lg bg-[#6E0F1F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>

                            {/* One-click Mark as Called on Mobile */}
                            {order.status === 'New' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={(e) => handleQuickMarkCalled(e, order)}
                                className="min-h-[40px] px-2.5 rounded-lg bg-[#FAF7F2] border border-[#D8CEBE] text-xs font-semibold text-[#B45309] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <PhoneCall className="w-3 h-3" aria-hidden="true" />
                                <span>Called</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="min-h-[40px] px-3 rounded-lg bg-white border border-[#D8CEBE] hover:border-[#B8935A] text-xs font-semibold text-[#171412] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Details</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#B8935A]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Slide-out Order Details Drawer */}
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
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E0F1F]">
                  {meta?.eyebrow}
                </p>
                <h1 className="font-display text-3xl font-bold text-[#171412] mt-1">
                  {meta?.title}
                </h1>
              </div>

              {(ordersError || productsError) && (
                <div
                  role="alert"
                  className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex items-start gap-2.5 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>{ordersError || productsError}</p>
                </div>
              )}

              <div className="bg-white border border-[#E5DCCD] rounded-xl p-6 sm:p-8 shadow-xs">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-lg bg-[#F8F4EC] border border-[#E5DCCD] text-[#6E0F1F] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6E0F1F] lg:hidden">
                      {meta?.eyebrow}
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171412] mt-0.5 lg:mt-0">
                      {meta?.title}
                    </h2>
                    <p className="mt-2 text-sm text-[#575049] leading-relaxed max-w-2xl">
                      {meta?.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-[#EFE8DC] flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveSection('dashboard')}
                    className="min-h-[42px] px-4 py-2 rounded-md bg-[#171412] text-white text-xs sm:text-sm font-semibold hover:bg-[#2F2A26] inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>&larr; Back to Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('messages')}
                    className="min-h-[42px] px-4 py-2 rounded-md bg-[#6E0F1F] text-white text-xs sm:text-sm font-semibold hover:bg-[#540B17] inline-flex items-center gap-2 transition-colors cursor-pointer"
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
