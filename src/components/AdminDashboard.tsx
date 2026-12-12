import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  Loader2,
  MapPin,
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
    eyebrow: 'Upcoming · Stages 3 & 4',
    title: 'Orders Workspace',
    description:
      'Searchable, filterable orders with batch actions and full order management will be polished in Stage 3.',
    icon: ShoppingBag,
  },
  customers: {
    eyebrow: 'Upcoming · Stage 6',
    title: 'Customers Directory',
    description:
      'Customers grouped automatically by phone number with total order count, client type, and expandable order history will be built in Stage 6.',
    icon: Users,
  },
  products: {
    eyebrow: 'Upcoming · Stage 7',
    title: 'Products & Cuts Management',
    description:
      'Add, edit, hide, and show beef, goat, chicken, and pork cuts with zero prices—synced live to the public storefront—will be built in Stage 7.',
    icon: Package,
  },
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

  // 5 KPI counts calculated in memory (Zero additional Firestore read cost)
  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'New').length,
    [orders]
  );

  const toCallCount = useMemo(
    () => orders.filter((o) => o.status === 'New').length,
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

  // Latest Orders list (newest first, filtered by status & search)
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

  const handleKpiCardClick = (target: 'new' | 'to_call' | 'confirmed' | 'delivered' | 'messages') => {
    if (target === 'messages') {
      setActiveSection('messages');
      return;
    }
    if (target === 'new' || target === 'to_call') {
      setDashboardStatusFilter('New');
    } else if (target === 'confirmed') {
      setDashboardStatusFilter('Confirmed');
    } else if (target === 'delivered') {
      setDashboardStatusFilter('Delivered');
    }
    // Scroll smoothly to orders section
    const ordersEl = document.getElementById('dashboard-latest-orders');
    if (ordersEl) {
      ordersEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6E0F1F]">
                  Victoria Butcheries · Operations
                </p>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171412] mt-0.5">
                Dashboard Overview
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6B6157]">
                Today: <strong className="text-[#171412]">{new Date().toLocaleDateString('en-KE', { weekday: 'short', month: 'short', day: 'numeric' })}</strong>
              </span>
            </div>
          </div>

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

          {/* 5 Clickable KPI Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* 1. New Orders */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('new')}
              data-testid="kpi-card-new"
              className="p-4 rounded-xl bg-white border border-[#BFDBFE] hover:border-[#1D4ED8] hover:shadow-md transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  New Orders
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                  <Package className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-[#1D4ED8] transition-colors">
                {ordersLoading ? '—' : newOrdersCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Awaiting review
              </p>
            </button>

            {/* 2. To Call */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('to_call')}
              data-testid="kpi-card-to-call"
              className="p-4 rounded-xl bg-white border border-[#FDE68A] hover:border-[#B45309] hover:shadow-md transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                  To Call
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#FFFBEB] text-[#B45309] flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-[#B45309] transition-colors">
                {ordersLoading ? '—' : toCallCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Pending phone check
              </p>
            </button>

            {/* 3. Confirmed */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('confirmed')}
              data-testid="kpi-card-confirmed"
              className="p-4 rounded-xl bg-white border border-[#DDD6FE] hover:border-[#6D28D9] hover:shadow-md transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6D28D9]">
                  Confirmed
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#F5F3FF] text-[#6D28D9] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-[#6D28D9] transition-colors">
                {ordersLoading ? '—' : confirmedCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Being cut &amp; packed
              </p>
            </button>

            {/* 4. Delivered Today */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('delivered')}
              data-testid="kpi-card-delivered"
              className="p-4 rounded-xl bg-white border border-[#BBF7D0] hover:border-[#15803D] hover:shadow-md transition-all text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#15803D]">
                  Delivered Today
                </span>
                <div className="w-7 h-7 rounded-lg bg-[#F0FDF4] text-[#15803D] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[#171412] group-hover:text-[#15803D] transition-colors">
                {ordersLoading ? '—' : deliveredTodayCount}
              </p>
              <p className="mt-1 text-[11px] text-[#6B6157] line-clamp-1">
                Completed today
              </p>
            </button>

            {/* 5. Unread Messages */}
            <button
              type="button"
              onClick={() => handleKpiCardClick('messages')}
              data-testid="kpi-card-unread-messages"
              className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-white border border-[#F8D2D9] hover:border-[#6E0F1F] hover:shadow-md transition-all text-left group cursor-pointer"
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

          {/* Latest Orders Section */}
          <div
            id="dashboard-latest-orders"
            className="bg-white border border-[#E5DCCD] rounded-xl shadow-sm overflow-hidden"
          >
            {/* Orders Header & Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-[#EFE8DC] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#171412] flex items-center gap-2">
                    <span>Latest Orders</span>
                    <span className="text-xs font-mono font-normal text-[#6B6157] px-2 py-0.5 rounded-full bg-[#F8F4EC] border border-[#E5DCCD]">
                      {filteredLatestOrders.length} {filteredLatestOrders.length === 1 ? 'order' : 'orders'}
                    </span>
                  </h2>
                  <p className="text-xs text-[#6B6157] mt-0.5">
                    Click any order row to open the full order details slide-out drawer.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative min-w-[240px]">
                  <Search className="w-4 h-4 text-[#8C8277] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search order #, customer, phone..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-[#F8F4EC] border border-[#D8CEBE] rounded-lg text-[#171412] placeholder:text-[#8C8277] focus:outline-none focus:border-[#6E0F1F]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8277] hover:text-[#171412]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Status Tabs */}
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
                      className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#171412] text-white shadow-xs'
                          : 'bg-[#F8F4EC] text-[#575049] hover:bg-[#EFE8DC] border border-[#E5DCCD]'
                      }`}
                    >
                      <span>{status}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isActive ? 'bg-white/20 text-white' : 'bg-white text-[#6B6157]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Orders Content: Table on Desktop, Cards on Mobile */}
            {ordersLoading ? (
              <div className="p-8 text-center">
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
                {/* Desktop Table View (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs" data-testid="latest-orders-table">
                    <thead className="bg-[#F8F4EC] text-[#6B6157] uppercase tracking-wider text-[10px] border-b border-[#EFE8DC]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Order # &amp; Date</th>
                        <th className="py-3 px-4 font-semibold">Customer &amp; Phone</th>
                        <th className="py-3 px-4 font-semibold">Client Type</th>
                        <th className="py-3 px-4 font-semibold">Delivery Location</th>
                        <th className="py-3 px-4 font-semibold">Cuts / Weight</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DC]">
                      {filteredLatestOrders.slice(0, 15).map((order) => {
                        const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                        const totalKg = calculateOrderTotalWeightKg(order.items);
                        const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                        const whatsappLink = buildWhatsAppOrderUrl(order);

                        return (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedOrderId(order.id)}
                            className="hover:bg-[#F8F4EC]/60 transition-colors cursor-pointer group"
                            data-testid={`order-row-${order.orderNumber}`}
                          >
                            {/* Order Number & Date */}
                            <td className="py-3.5 px-4">
                              <span className="font-mono font-bold text-[#171412] group-hover:text-[#6E0F1F] transition-colors">
                                {order.orderNumber}
                              </span>
                              <p className="text-[11px] text-[#756A5F] mt-0.5">
                                {new Date(order.createdAt).toLocaleDateString('en-KE', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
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

                            {/* Client Type Badge */}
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

                            {/* Cuts & Weight (No Prices) */}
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

                            {/* Actions */}
                            <td className="py-3.5 px-4 text-right">
                              <div
                                className="inline-flex items-center gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <a
                                  href={cleanTel}
                                  title="Call customer"
                                  className="w-7 h-7 rounded-md bg-[#F8F4EC] hover:bg-[#EFE8DC] text-[#171412] inline-flex items-center justify-center transition-colors"
                                >
                                  <Phone className="w-3.5 h-3.5 text-[#6E0F1F]" />
                                </a>
                                <a
                                  href={whatsappLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp customer"
                                  className="w-7 h-7 rounded-md bg-[#6E0F1F]/10 hover:bg-[#6E0F1F]/20 text-[#6E0F1F] inline-flex items-center justify-center transition-colors"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrderId(order.id)}
                                  className="h-7 px-2.5 rounded-md bg-[#171412] hover:bg-[#2F2A26] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span>Details</span>
                                  <ChevronRight className="w-3 h-3 text-[#D8C19A]" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View (< 768px) */}
                <div className="md:hidden divide-y divide-[#EFE8DC]" data-testid="latest-orders-mobile-list">
                  {filteredLatestOrders.slice(0, 15).map((order) => {
                    const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                    const totalKg = calculateOrderTotalWeightKg(order.items);
                    const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                    const whatsappLink = buildWhatsAppOrderUrl(order);

                    return (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className="p-4 hover:bg-[#F8F4EC]/60 transition-colors cursor-pointer space-y-2.5"
                        data-testid={`order-mobile-card-${order.orderNumber}`}
                      >
                        {/* Top row: Order Number, Client Type, Status */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[#171412]">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${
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

                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                          >
                            {order.status}
                          </span>
                        </div>

                        {/* Customer & Location */}
                        <div className="text-xs">
                          <p className="font-semibold text-[#171412]">{order.customerName}</p>
                          <p className="text-[11px] text-[#6B6157] font-mono mt-0.5">
                            {order.customerPhone} · {order.deliveryZone}
                          </p>
                        </div>

                        {/* Items & Total Weight */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#EFE8DC]">
                          <span className="text-[#6B6157]">
                            {order.items.length} {order.items.length === 1 ? 'cut' : 'cuts'}
                          </span>
                          <span className="font-mono font-bold text-[#6E0F1F]">
                            {formatKg(totalKg)}
                          </span>
                        </div>

                        {/* Bottom Actions Row */}
                        <div
                          className="pt-1.5 flex items-center justify-between gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            <a
                              href={cleanTel}
                              className="h-8 px-3 rounded-md bg-[#171412] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#D8C19A]" />
                              <span>Call</span>
                            </a>
                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-8 px-3 rounded-md bg-[#6E0F1F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="h-8 px-3 rounded-md bg-[#F8F4EC] border border-[#D8CEBE] hover:border-[#B8935A] text-xs font-semibold text-[#171412] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Details</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#B8935A]" />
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

              <div className="bg-white border border-[#E5DCCD] rounded-xl p-6 sm:p-8 shadow-sm">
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
