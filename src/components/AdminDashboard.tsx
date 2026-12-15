import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Package,
  Phone,
  PhoneCall,
  Printer,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useAdminChats } from '../hooks/useAdminChats';
import {
  ADMIN_INACTIVITY_TIMEOUT_MS,
  ADMIN_INACTIVITY_WARNING_MS,
  buildCustomerDirectWhatsAppUrl,
  buildOrdersCsv,
  detectNewOrderIds,
  filterAdminOrders,
  formatOrderItemsSummary,
  getAvailableOrderZones,
  getUrgentAttentionOrders,
  hasActiveOrderFilters,
  readAdminSoundMuted,
  readNeedsAttentionCollapsed,
  type AdminOrderFilterCriteria,
  type AdminOrderStatusFilter,
  writeAdminSoundMuted,
  writeNeedsAttentionCollapsed,
} from '../lib/adminDashboardLogic';
import {
  calculateOrderTotalWeightKg,
  CLIENT_TYPES,
  formatKg,
  ORDER_STATUS_META,
} from '../lib/butcheryLogic';
import { playAdminChatChime, primeAdminAlertSound } from '../lib/chatNotifications';
import { signOutStaff } from '../lib/firebase';
import type {
  ModifiedOrdersEvent,
  NewlyAddedOrdersEvent,
} from '../store/useButcheryStore';
import type {
  AdminSection,
  AdminSettings,
  ChatConversation,
  ClientType,
  CustomerRecord,
  Order,
  OrderInternalNotes,
  OrderItem,
  OrderStatus,
  OrderSummaryCounts,
  Product,
  ProductFormInput,
} from '../types';
import { AdminCustomersDirectory } from './AdminCustomersDirectory';
import { AdminDailySummary } from './AdminDailySummary';
import { AdminInactivityModal } from './AdminInactivityModal';
import { AdminLayout } from './AdminLayout';
import { AdminLoginScreen } from './AdminLoginScreen';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import type { AdminNotificationItem } from './AdminNotificationBell';
import { AdminProductsManager } from './AdminProductsManager';
import { AdminSignInTransition } from './AdminSignInTransition';
import { OrdersListSkeleton } from './AdminSkeletons';
import { AnimatedCount } from './AnimatedCount';
import { OrderDetailSlideOut } from './OrderDetailSlideOut';
import { PrintableOrderSlip } from './PrintableOrderSlip';

interface AdminDashboardProps {
  products: Product[];
  orders: Order[];
  orderCounts?: OrderSummaryCounts;
  hasMoreOrders?: boolean;
  loadingMoreOrders?: boolean;
  newlyAddedOrdersEvent?: NewlyAddedOrdersEvent | null;
  modifiedOrdersEvent?: ModifiedOrdersEvent | null;
  customers?: CustomerRecord[];
  customersLoading?: boolean;
  hasMoreCustomers?: boolean;
  loadingMoreCustomers?: boolean;
  adminSettings?: AdminSettings | null;
  firebaseUser: User | null;
  authReady: boolean;
  isFirebaseAdmin: boolean;
  adminCheckLoading: boolean;
  ordersLiveConnected?: boolean;
  isBrowserOnline?: boolean;
  ordersLoading: boolean;
  ordersError: string | null;
  productsLoading: boolean;
  productsError: string | null;
  onOrdersFiltersChange?: (filters: AdminOrderFilterCriteria) => void;
  onLoadMoreOrders?: () => Promise<void>;
  onFetchOrdersByDateRange?: (dateFrom: string, dateTo: string) => Promise<Order[]>;
  onFetchOrdersForCsvExport?: (filters?: AdminOrderFilterCriteria | null) => Promise<Order[]>;
  onLoadMoreCustomers?: () => Promise<void>;
  onFetchCustomerOrders?: (phoneNormalized: string) => Promise<Order[]>;
  onSaveAdminSettings?: (patch: Partial<AdminSettings>) => Promise<void>;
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
      orderNotes?: string;
    }
  ) => Promise<void>;
  onLoadInternalNotes?: (orderId: string) => Promise<OrderInternalNotes | null>;
  onSaveInternalNotes?: (orderId: string, text: string) => Promise<void>;
  onViewOrderSlip: (order: Order) => void;
  onSyncCatalogToCloud: () => Promise<void>;
  onBackToStore: () => void;
  onNotify: (message: string) => void;
  onAddProduct?: (input: ProductFormInput) => Promise<void>;
  onUpdateProduct?: (productId: string, input: ProductFormInput) => Promise<void>;
  onDeleteProduct?: (productId: string) => Promise<void>;
  onUpdateProductAvailability?: (productId: string, isAvailable: boolean) => Promise<void>;
  onUpdateProductVisibility?: (productId: string, visible: boolean) => Promise<void>;
  onResetAllAvailability?: () => Promise<void>;
}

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

export function AdminDashboard({
  products,
  orders,
  orderCounts,
  hasMoreOrders = false,
  loadingMoreOrders = false,
  newlyAddedOrdersEvent,
  modifiedOrdersEvent,
  customers = [],
  customersLoading = false,
  hasMoreCustomers = false,
  loadingMoreCustomers = false,
  adminSettings,
  firebaseUser,
  authReady,
  isFirebaseAdmin,
  adminCheckLoading,
  ordersLiveConnected = false,
  isBrowserOnline = true,
  ordersLoading,
  ordersError,
  productsLoading,
  onOrdersFiltersChange,
  onLoadMoreOrders,
  onFetchOrdersByDateRange,
  onFetchOrdersForCsvExport,
  onLoadMoreCustomers,
  onFetchCustomerOrders,
  onSaveAdminSettings,
  onUpdateOrderStatus,
  onUpdateOrderDetails,
  onLoadInternalNotes,
  onSaveInternalNotes,
  onBackToStore,
  onNotify,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateProductAvailability,
  onUpdateProductVisibility,
  onResetAllAvailability,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [dashboardStatusFilter, setDashboardStatusFilter] = useState<AdminOrderStatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('All');
  const [clientTypeFilter, setClientTypeFilter] = useState<'All' | ClientType>('All');
  const [exportingCsv, setExportingCsv] = useState(false);

  const [needsAttentionCollapsed, setNeedsAttentionCollapsed] = useState<boolean>(
    readNeedsAttentionCollapsed
  );

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [actionInProgressOrderId, setActionInProgressOrderId] = useState<string | null>(null);

  // Multi-order selection for printable slips
  const [selectedOrderIdsForBatch, setSelectedOrderIdsForBatch] = useState<string[]>([]);
  const [slipOrdersToPrint, setSlipOrdersToPrint] = useState<Order[] | null>(null);

  // Real-time alert sound, bell dropdown history & live row animations
  const [soundMuted, setSoundMuted] = useState<boolean>(readAdminSoundMuted);
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<Record<string, boolean>>({});
  const [arrivingOrderIds, setArrivingOrderIds] = useState<Record<string, boolean>>({});
  const [flashedOrderIds, setFlashedOrderIds] = useState<Record<string, boolean>>({});
  const [justMarkedCalledIds, setJustMarkedCalledIds] = useState<Record<string, boolean>>({});
  const [newOrderIdsForBell, setNewOrderIdsForBell] = useState<Record<string, boolean>>({});
  const [seenNotificationIds, setSeenNotificationIds] = useState<Record<string, boolean>>({});

  // Branded 0.8s sign-in ring transition & one-time entrance stagger
  const [showSignInTransition, setShowSignInTransition] = useState(false);
  const [fadingOutSignInTransition, setFadingOutSignInTransition] = useState(false);
  const [cardsEntranceActive, setCardsEntranceActive] = useState(true);
  const [rowsEntranceActive, setRowsEntranceActive] = useState(false);
  const [initialRowIdsSet, setInitialRowIdsSet] = useState<Set<string> | null>(null);
  const sawLoginGateRef = useRef(false);

  // Idle auto sign-out tracking (29m warning -> 30m sign out)
  const [idleWarningOpen, setIdleWarningOpen] = useState(false);
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState(60);
  const lastActivityRef = useRef<number>(Date.now());
  const idleSigningOutRef = useRef(false);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const prevOrderSnapshotsRef = useRef<Map<string, string> | null>(null);
  const lastAddedSeqRef = useRef<number>(0);
  const lastModifiedSeqRef = useRef<number>(0);
  const soundMutedRef = useRef(soundMuted);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  // Sync admin preferences loaded from Firestore adminSettings/{uid}
  useEffect(() => {
    if (!adminSettings) return;
    const muted = !adminSettings.soundEnabled;
    setSoundMuted(muted);
    writeAdminSoundMuted(muted);
    setNeedsAttentionCollapsed(adminSettings.needsAttentionCollapsed);
    writeNeedsAttentionCollapsed(adminSettings.needsAttentionCollapsed);
  }, [adminSettings]);

  // Trigger ~0.8s branded emblem ring transition right after logging in
  useEffect(() => {
    if (!authReady || adminCheckLoading) return;

    if (!isFirebaseAdmin) {
      sawLoginGateRef.current = true;
      setShowSignInTransition(false);
      setFadingOutSignInTransition(false);
      return;
    }

    if (sawLoginGateRef.current) {
      sawLoginGateRef.current = false;
      const prefersReduced =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

      if (!prefersReduced) {
        setShowSignInTransition(true);
        setFadingOutSignInTransition(false);
        const fadeTimer = window.setTimeout(() => {
          setFadingOutSignInTransition(true);
        }, 520);
        const hideTimer = window.setTimeout(() => {
          setShowSignInTransition(false);
          setFadingOutSignInTransition(false);
        }, 800);
        return () => {
          window.clearTimeout(fadeTimer);
          window.clearTimeout(hideTimer);
        };
      }
    }
  }, [adminCheckLoading, authReady, isFirebaseAdmin]);

  // One-time entrance stagger for dashboard cards (never replays on filter/tab updates)
  useEffect(() => {
    if (!isFirebaseAdmin || showSignInTransition) return;
    if (!cardsEntranceActive) return;
    const timerId = window.setTimeout(() => {
      setCardsEntranceActive(false);
    }, 950);
    return () => window.clearTimeout(timerId);
  }, [cardsEntranceActive, isFirebaseAdmin, showSignInTransition]);

  // One-time entrance stagger for initial loaded order rows
  useEffect(() => {
    if (!isFirebaseAdmin || ordersLoading || initialRowIdsSet !== null) return;
    const ids = new Set(orders.slice(0, 50).map((o) => o.id));
    setInitialRowIdsSet(ids);
    if (ids.size > 0) {
      setRowsEntranceActive(true);
      const timerId = window.setTimeout(() => {
        setRowsEntranceActive(false);
      }, 1100);
      return () => window.clearTimeout(timerId);
    }
  }, [initialRowIdsSet, isFirebaseAdmin, orders, ordersLoading]);

  // Prime Web Audio context silently on first admin interaction so alert chimes always work
  useEffect(() => {
    if (!isFirebaseAdmin) return;
    let primed = false;
    const handleFirstGesture = () => {
      if (primed) return;
      primed = true;
      void primeAdminAlertSound();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [isFirebaseAdmin]);

  // Monitor real-time new & updated orders arriving while dashboard is open
  // When backed by Firestore snapshot.docChanges() (newlyAddedOrdersEvent), uses exact added changes after initial load
  useEffect(() => {
    if (!isFirebaseAdmin) return;
    if (newlyAddedOrdersEvent === undefined) return;
    if (!newlyAddedOrdersEvent || newlyAddedOrdersEvent.seq <= lastAddedSeqRef.current) return;
    lastAddedSeqRef.current = newlyAddedOrdersEvent.seq;

    const newlyArrived = newlyAddedOrdersEvent.orders;
    if (newlyArrived.length === 0) return;

    if (!soundMutedRef.current) {
      playAdminChatChime();
    }
    setArrivingOrderIds((prev) => {
      const next = { ...prev };
      for (const ord of newlyArrived) next[ord.id] = true;
      return next;
    });
    setHighlightedOrderIds((prev) => {
      const next = { ...prev };
      for (const ord of newlyArrived) next[ord.id] = true;
      return next;
    });
    setNewOrderIdsForBell((prev) => {
      const next = { ...prev };
      for (const ord of newlyArrived) next[ord.id] = true;
      return next;
    });

    const clearSlideTimer = window.setTimeout(() => {
      setArrivingOrderIds((prev) => {
        const next = { ...prev };
        for (const ord of newlyArrived) delete next[ord.id];
        return next;
      });
    }, 950);

    const clearHighlightTimer = window.setTimeout(() => {
      setHighlightedOrderIds((prev) => {
        const next = { ...prev };
        for (const ord of newlyArrived) delete next[ord.id];
        return next;
      });
    }, 4500);

    const latest = newlyArrived[0];
    onNotify(
      newlyArrived.length === 1
        ? `New order ${latest.orderNumber} from ${latest.customerName}.`
        : `${newlyArrived.length} new customer orders arrived.`
    );

    return () => {
      window.clearTimeout(clearSlideTimer);
      window.clearTimeout(clearHighlightTimer);
    };
  }, [isFirebaseAdmin, newlyAddedOrdersEvent, onNotify]);

  useEffect(() => {
    if (!isFirebaseAdmin) return;
    if (!modifiedOrdersEvent || modifiedOrdersEvent.seq <= lastModifiedSeqRef.current) return;
    lastModifiedSeqRef.current = modifiedOrdersEvent.seq;

    const updatedIds = modifiedOrdersEvent.orderIds;
    if (updatedIds.length === 0) return;

    setFlashedOrderIds((prev) => {
      const next = { ...prev };
      for (const id of updatedIds) next[id] = true;
      return next;
    });
    const clearFlashTimer = window.setTimeout(() => {
      setFlashedOrderIds((prev) => {
        const next = { ...prev };
        for (const id of updatedIds) delete next[id];
        return next;
      });
    }, 850);
    return () => window.clearTimeout(clearFlashTimer);
  }, [isFirebaseAdmin, modifiedOrdersEvent]);

  // Fallback diff detector only when newlyAddedOrdersEvent is not wired (e.g. standalone unit tests)
  useEffect(() => {
    if (newlyAddedOrdersEvent !== undefined) return;
    if (!isFirebaseAdmin || ordersLoading) return;

    const currentIds = new Set(orders.map((o) => o.id));
    const newlyArrived = detectNewOrderIds(knownOrderIdsRef.current, orders);

    const nextSnapshots = new Map<string, string>();
    const updatedOrderIds: string[] = [];

    for (const ord of orders) {
      const signature = `${ord.status}|${ord.deliveryZone}|${ord.deliveryAddress}|${ord.items
        .map((i) => `${i.productId}:${i.weightKg}`)
        .join(',')}`;
      nextSnapshots.set(ord.id, signature);
      if (prevOrderSnapshotsRef.current !== null) {
        const prevSig = prevOrderSnapshotsRef.current.get(ord.id);
        if (prevSig !== undefined && prevSig !== signature) {
          updatedOrderIds.push(ord.id);
        }
      }
    }

    const cleanupTimers: number[] = [];

    if (newlyArrived.length > 0) {
      if (!soundMutedRef.current) {
        playAdminChatChime();
      }
      setArrivingOrderIds((prev) => {
        const next = { ...prev };
        for (const ord of newlyArrived) next[ord.id] = true;
        return next;
      });
      setHighlightedOrderIds((prev) => {
        const next = { ...prev };
        for (const ord of newlyArrived) next[ord.id] = true;
        return next;
      });
      setNewOrderIdsForBell((prev) => {
        const next = { ...prev };
        for (const ord of newlyArrived) next[ord.id] = true;
        return next;
      });

      const clearSlideTimer = window.setTimeout(() => {
        setArrivingOrderIds((prev) => {
          const next = { ...prev };
          for (const ord of newlyArrived) delete next[ord.id];
          return next;
        });
      }, 950);

      const clearHighlightTimer = window.setTimeout(() => {
        setHighlightedOrderIds((prev) => {
          const next = { ...prev };
          for (const ord of newlyArrived) delete next[ord.id];
          return next;
        });
      }, 4500);

      cleanupTimers.push(clearSlideTimer, clearHighlightTimer);

      const latest = newlyArrived[0];
      onNotify(
        newlyArrived.length === 1
          ? `New order ${latest.orderNumber} from ${latest.customerName}.`
          : `${newlyArrived.length} new customer orders arrived.`
      );
    }

    if (updatedOrderIds.length > 0) {
      setFlashedOrderIds((prev) => {
        const next = { ...prev };
        for (const id of updatedOrderIds) next[id] = true;
        return next;
      });
      const clearFlashTimer = window.setTimeout(() => {
        setFlashedOrderIds((prev) => {
          const next = { ...prev };
          for (const id of updatedOrderIds) delete next[id];
          return next;
        });
      }, 850);
      cleanupTimers.push(clearFlashTimer);
    }

    knownOrderIdsRef.current = currentIds;
    prevOrderSnapshotsRef.current = nextSnapshots;

    return () => {
      for (const id of cleanupTimers) {
        window.clearTimeout(id);
      }
    };
  }, [isFirebaseAdmin, newlyAddedOrdersEvent, onNotify, orders, ordersLoading]);

  // Reset known orders & one-time entrance flags when signed out
  useEffect(() => {
    if (!isFirebaseAdmin) {
      knownOrderIdsRef.current = null;
      prevOrderSnapshotsRef.current = null;
      lastAddedSeqRef.current = 0;
      lastModifiedSeqRef.current = 0;
      setHighlightedOrderIds({});
      setArrivingOrderIds({});
      setFlashedOrderIds({});
      setJustMarkedCalledIds({});
      setNewOrderIdsForBell({});
      setSeenNotificationIds({});
      setInitialRowIdsSet(null);
      setRowsEntranceActive(false);
      setCardsEntranceActive(true);
    }
  }, [isFirebaseAdmin]);

  const handleNewIncomingChats = useCallback(
    (incomingChats: ChatConversation[]) => {
      if (incomingChats.length === 0) return;
      const latest = incomingChats[0];
      onNotify(`New customer message from ${latest.customerName}.`);
    },
    [onNotify]
  );

  const adminChats = useAdminChats({
    isFirebaseAdmin,
    firebaseUser,
    soundMuted,
    onNewCustomerMessages: handleNewIncomingChats,
    onOpenMessagesTab: () => setActiveSection('messages'),
  });

  // Inactivity timer: warning at 29m, automatic sign-out at 30m
  const handleAutoSignOut = useCallback(async () => {
    if (idleSigningOutRef.current) return;
    idleSigningOutRef.current = true;
    setIdleWarningOpen(false);
    await signOutStaff();
    onNotify('Signed out automatically after 30 minutes of inactivity.');
  }, [onNotify]);

  useEffect(() => {
    if (!isFirebaseAdmin) {
      setIdleWarningOpen(false);
      idleSigningOutRef.current = false;
      return;
    }

    lastActivityRef.current = Date.now();
    idleSigningOutRef.current = false;

    const recordActivity = () => {
      const now = Date.now();
      // Only reset automatically before the 29-minute warning dialog opens
      if (now - lastActivityRef.current < ADMIN_INACTIVITY_WARNING_MS) {
        lastActivityRef.current = now;
      }
    };

    window.addEventListener('pointerdown', recordActivity, { passive: true });
    window.addEventListener('keydown', recordActivity, { passive: true });
    window.addEventListener('touchstart', recordActivity, { passive: true });
    window.addEventListener('scroll', recordActivity, { passive: true });

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= ADMIN_INACTIVITY_TIMEOUT_MS) {
        void handleAutoSignOut();
      } else if (elapsed >= ADMIN_INACTIVITY_WARNING_MS) {
        setIdleWarningOpen(true);
        setIdleSecondsRemaining(
          Math.max(1, Math.ceil((ADMIN_INACTIVITY_TIMEOUT_MS - elapsed) / 1000))
        );
      }
    }, 1000);

    return () => {
      window.removeEventListener('pointerdown', recordActivity);
      window.removeEventListener('keydown', recordActivity);
      window.removeEventListener('touchstart', recordActivity);
      window.removeEventListener('scroll', recordActivity);
      window.clearInterval(intervalId);
    };
  }, [handleAutoSignOut, isFirebaseAdmin]);

  const handleStaySignedIn = () => {
    lastActivityRef.current = Date.now();
    setIdleWarningOpen(false);
  };

  const selectedOrderForSlideOut = useMemo(() => {
    if (!selectedOrderId) return null;
    return orders.find((o) => o.id === selectedOrderId) ?? null;
  }, [orders, selectedOrderId]);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const newOrdersCount = useMemo(
    () => (orderCounts ? orderCounts.newCount : orders.filter((o) => o.status === 'New').length),
    [orderCounts, orders]
  );

  const calledOrdersCount = useMemo(
    () => (orderCounts ? orderCounts.calledCount : orders.filter((o) => o.status === 'Called').length),
    [orderCounts, orders]
  );

  const confirmedCount = useMemo(
    () => (orderCounts ? orderCounts.confirmedCount : orders.filter((o) => o.status === 'Confirmed').length),
    [orderCounts, orders]
  );

  const deliveredTodayCount = useMemo(() => {
    if (orderCounts) return orderCounts.deliveredTodayCount;
    return orders.filter((o) => {
      if (o.status !== 'Delivered') return false;
      const day = o.deliveredAt ? o.deliveredAt.slice(0, 10) : o.createdAt.slice(0, 10);
      return day === todayIso;
    }).length;
  }, [orderCounts, orders, todayIso]);

  const urgentAttentionOrders = useMemo(
    () => getUrgentAttentionOrders(orders),
    [orders]
  );

  const topTwoUrgentOrders = useMemo(
    () => urgentAttentionOrders.slice(0, 2),
    [urgentAttentionOrders]
  );

  const availableZones = useMemo(() => getAvailableOrderZones(orders), [orders]);

  const orderFilterCriteria = useMemo(
    () => ({
      status: dashboardStatusFilter,
      searchQuery,
      dateFrom: dateFromFilter,
      dateTo: dateToFilter,
      zone: zoneFilter,
      clientType: clientTypeFilter,
    }),
    [
      clientTypeFilter,
      dashboardStatusFilter,
      dateFromFilter,
      dateToFilter,
      searchQuery,
      zoneFilter,
    ]
  );

  // Propagate structured server-side filter criteria to Firestore listener
  useEffect(() => {
    if (!onOrdersFiltersChange) return;
    onOrdersFiltersChange(orderFilterCriteria);
  }, [onOrdersFiltersChange, orderFilterCriteria]);

  const filtersAreActive = useMemo(
    () => hasActiveOrderFilters(orderFilterCriteria),
    [orderFilterCriteria]
  );

  const filteredLatestOrders = useMemo(
    () => filterAdminOrders(orders, orderFilterCriteria),
    [orders, orderFilterCriteria]
  );

  // Unified recent notifications for the header bell dropdown (orders + customer chats)
  const notificationItems: AdminNotificationItem[] = useMemo(() => {
    const orderAlerts: AdminNotificationItem[] = orders.slice(0, 8).map((order) => {
      const id = `order:${order.id}`;
      return {
        id,
        kind: 'order',
        title: `${order.orderNumber} · ${order.customerName}`,
        subtitle: `${order.deliveryZone} · ${formatKg(calculateOrderTotalWeightKg(order.items))}`,
        timestampMs: new Date(order.createdAt).getTime() || Date.now(),
        targetId: order.id,
        isNew:
          (Boolean(newOrderIdsForBell[order.id]) || order.status === 'New') &&
          !seenNotificationIds[id],
      };
    });

    const chatAlerts: AdminNotificationItem[] = adminChats.conversations
      .slice(0, 8)
      .map((chat) => {
        const id = `chat:${chat.id}:${chat.lastMessageAtMs}`;
        return {
          id,
          kind: 'chat',
          title: `Chat · ${chat.customerName}`,
          subtitle: chat.lastMessageText || 'Customer conversation',
          timestampMs: chat.lastMessageAtMs,
          targetId: chat.id,
          isNew: chat.unreadByAdmin > 0 && !seenNotificationIds[id],
        };
      });

    return [...orderAlerts, ...chatAlerts]
      .sort((a, b) => b.timestampMs - a.timestampMs)
      .slice(0, 12);
  }, [adminChats.conversations, newOrderIdsForBell, orders, seenNotificationIds]);

  const unreadBellCount = useMemo(
    () => notificationItems.filter((item) => item.isNew).length,
    [notificationItems]
  );

  const isOffline = !isBrowserOnline || Boolean(ordersError) || Boolean(adminChats.listenerError);
  const isLiveConnected =
    isBrowserOnline &&
    !ordersError &&
    (ordersLiveConnected || adminChats.liveChatsConnected || !ordersLoading);

  const handleToggleSoundMuted = () => {
    const nextMuted = !soundMuted;
    setSoundMuted(nextMuted);
    writeAdminSoundMuted(nextMuted);
    void onSaveAdminSettings?.({ soundEnabled: !nextMuted });
    if (!nextMuted) {
      void primeAdminAlertSound();
    }
    onNotify(nextMuted ? 'Admin notification sound muted.' : 'Admin notification sound enabled.');
  };

  const handleMarkAlertsSeen = () => {
    setSeenNotificationIds((prev) => {
      const next = { ...prev };
      for (const item of notificationItems) {
        next[item.id] = true;
      }
      return next;
    });
  };

  const handleSelectNotification = (item: AdminNotificationItem) => {
    if (item.kind === 'order') {
      setActiveSection('dashboard');
      setSelectedOrderId(item.targetId);
      setHighlightedOrderIds((prev) => {
        if (!prev[item.targetId]) return prev;
        const copy = { ...prev };
        delete copy[item.targetId];
        return copy;
      });
    } else {
      adminChats.setSelectedChatId(item.targetId);
      setActiveSection('messages');
    }
  };

  const handleInspectOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setHighlightedOrderIds((prev) => {
      if (!prev[orderId]) return prev;
      const copy = { ...prev };
      delete copy[orderId];
      return copy;
    });
  };

  const handleToggleNeedsAttention = () => {
    const next = !needsAttentionCollapsed;
    setNeedsAttentionCollapsed(next);
    writeNeedsAttentionCollapsed(next);
    void onSaveAdminSettings?.({ needsAttentionCollapsed: next });
  };

  const handleExportOrdersCsv = async () => {
    setExportingCsv(true);
    try {
      const rawOrders = onFetchOrdersForCsvExport
        ? await onFetchOrdersForCsvExport(orderFilterCriteria)
        : filteredLatestOrders;
      const exportOrders = filterAdminOrders(rawOrders, orderFilterCriteria);
      if (exportOrders.length === 0) {
        onNotify('No orders match the current filters to export.');
        return;
      }
      const csv = buildOrdersCsv(exportOrders);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `victoria_butcheries_orders_${todayIso}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify(`Exported ${exportOrders.length} orders to CSV.`);
    } finally {
      setExportingCsv(false);
    }
  };

  const handleViewAllUrgent = () => {
    setDashboardStatusFilter('Urgent');
    const ordersEl = document.getElementById('dashboard-latest-orders');
    if (ordersEl) {
      ordersEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleClearFilters = () => {
    setDashboardStatusFilter('All');
    setSearchQuery('');
    setDateFromFilter('');
    setDateToFilter('');
    setZoneFilter('All');
    setClientTypeFilter('All');
  };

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
      setJustMarkedCalledIds((prev) => ({ ...prev, [order.id]: true }));
      window.setTimeout(() => {
        setJustMarkedCalledIds((prev) => {
          const next = { ...prev };
          delete next[order.id];
          return next;
        });
      }, 480);
      onNotify(`Order ${order.orderNumber} marked as Called.`);
    } catch {
      onNotify(`Failed to update order ${order.orderNumber}.`);
    } finally {
      setActionInProgressOrderId(null);
    }
  };

  const toggleOrderSelection = (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    setSelectedOrderIdsForBatch((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const toggleSelectAll = () => {
    if (
      filteredLatestOrders.length > 0 &&
      selectedOrderIdsForBatch.length === filteredLatestOrders.length
    ) {
      setSelectedOrderIdsForBatch([]);
    } else {
      setSelectedOrderIdsForBatch(filteredLatestOrders.map((o) => o.id));
    }
  };

  const handlePrintBatchSlips = () => {
    const selectedOrders = orders.filter((o) => selectedOrderIdsForBatch.includes(o.id));
    if (selectedOrders.length === 0) {
      onNotify('Select at least one order to print.');
      return;
    }
    setSlipOrdersToPrint(selectedOrders);
  };

  const handlePrintSingleSlip = (e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    setSlipOrdersToPrint([order]);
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
    return <AdminLoginScreen onBackToStore={onBackToStore} onNotify={onNotify} />;
  }

  return (
    <>
      <AdminSignInTransition
        visible={showSignInTransition}
        fadingOut={fadingOutSignInTransition}
      />

      <div
        className={`transition-opacity duration-300 ${
          showSignInTransition && !fadingOutSignInTransition ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <AdminLayout
          activeSection={activeSection}
          adminEmail={firebaseUser?.email ?? null}
          newOrdersCount={newOrdersCount}
          unreadMessagesCount={adminChats.totalUnreadCount}
          isLiveConnected={isLiveConnected}
          isOffline={isOffline}
          notifications={notificationItems}
          unreadAlertsCount={unreadBellCount}
          soundMuted={soundMuted}
          onToggleSoundMuted={handleToggleSoundMuted}
          onMarkAlertsSeen={handleMarkAlertsSeen}
          onSelectNotification={handleSelectNotification}
          onSelectSection={setActiveSection}
          onBackToStore={onBackToStore}
          onSignOut={handleSignOut}
        >
          {activeSection === 'messages' ? (
            <div className="space-y-4">
              <div className="hidden md:block">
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
              alertsEnabled={!soundMuted}
              notificationPermission={adminChats.notificationPermission}
              onSelectChat={adminChats.setSelectedChatId}
              onEnableAlerts={async () => {
                setSoundMuted(false);
                writeAdminSoundMuted(false);
                void onSaveAdminSettings?.({ soundEnabled: true });
                return adminChats.enableAlerts();
              }}
              onDisableAlerts={() => {
                setSoundMuted(true);
                writeAdminSoundMuted(true);
                void onSaveAdminSettings?.({ soundEnabled: false });
                adminChats.disableAlerts();
              }}
              onSendReply={adminChats.sendAdminReply}
              onRetryReply={adminChats.retryAdminReply}
              onSetConversationStatus={adminChats.setConversationStatus}
              onNotify={onNotify}
            />
          </div>
        ) : activeSection === 'products' ? (
          <AdminProductsManager
            products={products}
            productsLoading={productsLoading}
            onAddProduct={onAddProduct}
            onUpdateProduct={onUpdateProduct}
            onDeleteProduct={onDeleteProduct}
            onUpdateAvailability={onUpdateProductAvailability ?? (async () => {})}
            onUpdateVisibility={onUpdateProductVisibility}
            onResetAllAvailability={onResetAllAvailability ?? (async () => {})}
            onNotify={onNotify}
          />
        ) : activeSection === 'summary' ? (
          <AdminDailySummary
            orders={orders}
            onFetchOrdersByDateRange={onFetchOrdersByDateRange}
            onNotify={onNotify}
          />
        ) : activeSection === 'customers' ? (
          <AdminCustomersDirectory
            customers={customers}
            customersLoading={customersLoading}
            hasMoreCustomers={hasMoreCustomers}
            loadingMoreCustomers={loadingMoreCustomers}
            orders={orders}
            ordersLoading={ordersLoading}
            onLoadMoreCustomers={onLoadMoreCustomers}
            onFetchCustomerOrders={onFetchCustomerOrders}
            onSelectOrder={(orderId) => handleInspectOrder(orderId)}
          />
        ) : (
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

            {/* 1. COLLAPSIBLE "NEEDS ATTENTION" PANEL (Top 2 most urgent orders + View all) */}
            {activeSection === 'dashboard' && (
              <section
                aria-label="Needs Attention"
                data-testid="admin-needs-attention-strip"
                style={cardsEntranceActive ? { animationDelay: '0ms' } : undefined}
                className={`vb-admin-card rounded-2xl overflow-hidden ${
                  cardsEntranceActive ? 'admin-stagger-enter' : ''
                }`}
              >
                <div className="px-4 sm:px-6 py-3 bg-[var(--bg-surface-muted)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleNeedsAttention}
                    aria-expanded={!needsAttentionCollapsed}
                    data-testid="needs-attention-toggle"
                    className="min-h-[44px] flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] rounded-xl pr-2 active:scale-[0.99]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[var(--brand-surface-tint)] border border-[var(--brand-gold)]/45 text-[var(--brand-accent-ink)] flex items-center justify-center shrink-0">
                      <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-bold text-[var(--text-primary)]">
                          Needs Attention
                        </h2>
                        <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                          {urgentAttentionOrders.length}{' '}
                          {urgentAttentionOrders.length === 1 ? 'order awaiting follow-up' : 'orders awaiting follow-up'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {needsAttentionCollapsed
                          ? 'Collapsed — click to show the 2 most urgent orders.'
                          : 'Showing up to 2 most urgent New or Called orders requiring phone confirmation.'}
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
                        needsAttentionCollapsed ? '-rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {urgentAttentionOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={handleViewAllUrgent}
                      data-testid="needs-attention-view-all"
                      className="min-h-[44px] px-3.5 rounded-full text-xs font-semibold text-[var(--brand-accent-ink)] hover:bg-[var(--brand-surface-tint)] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 active:scale-[0.97]"
                    >
                      <span>View all ({urgentAttentionOrders.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {!needsAttentionCollapsed && (
                  <>
                    {topTwoUrgentOrders.length === 0 ? (
                      <div className="p-5 flex items-center gap-3 text-xs text-[#15803D] dark:text-[#86EFAC] bg-[#F0FDF4]/40 dark:bg-[#14532D]/20">
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]"
                          aria-hidden="true"
                        />
                        <p className="font-medium">
                          All customer orders have been contacted and confirmed. No urgent follow-ups pending right now.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {topTwoUrgentOrders.map((order) => {
                          const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                          const whatsappHref = buildCustomerDirectWhatsAppUrl(
                            order.customerPhone,
                            order.orderNumber,
                            order.customerName
                          );
                          const relativeTime = formatRelativeTime(order.createdAt);
                          const isUpdating = actionInProgressOrderId === order.id;
                          const isJustCalled = Boolean(justMarkedCalledIds[order.id]);
                          const isHighlighted = Boolean(highlightedOrderIds[order.id]);
                          const isArriving = Boolean(arrivingOrderIds[order.id]);
                          const isFlashed = Boolean(flashedOrderIds[order.id]);
                          const statusMeta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;

                          return (
                            <div
                              key={order.id}
                              onClick={() => handleInspectOrder(order.id)}
                              className={`p-4 sm:px-6 sm:py-3.5 hover:bg-[var(--bg-surface-muted)] transition-[background-color,box-shadow] duration-500 flex flex-col lg:flex-row lg:items-center justify-between gap-3 cursor-pointer ${
                                isArriving ? 'admin-order-new-slide' : ''
                              } ${isFlashed ? 'admin-row-flash' : ''} ${
                                isHighlighted ? 'bg-[var(--brand-surface-tint)] ring-1 ring-inset ring-[var(--brand-gold)]/70' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono tabular-nums font-bold text-xs text-[var(--text-primary)]">
                                    {order.orderNumber}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors duration-300 ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                                  >
                                    {order.status}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                                    {relativeTime}
                                  </span>
                                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--brand-accent-ink)]">
                                    {formatKg(calculateOrderTotalWeightKg(order.items))}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-[var(--text-primary)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span>{order.customerName}</span>
                                  <a
                                    href={cleanTel}
                                    onClick={(e) => e.stopPropagation()}
                                    className="font-mono tabular-nums font-normal text-[var(--brand-accent-ink)] hover:underline"
                                  >
                                    {order.customerPhone}
                                  </a>
                                  <span className="font-normal text-[var(--text-muted)]">
                                    · {order.deliveryZone}
                                  </span>
                                </p>
                              </div>

                              <div
                                className="flex flex-wrap items-center gap-2 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <a
                                  href={cleanTel}
                                  className="vb-btn-primary min-h-[44px] px-4 text-xs cursor-pointer"
                                >
                                  <Phone className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                                  <span>Call</span>
                                </a>

                                <a
                                  href={whatsappHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vb-btn-outline min-h-[44px] px-3.5 text-xs cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>WhatsApp</span>
                                </a>

                                {(order.status === 'New' || isJustCalled) && (
                                  <button
                                    type="button"
                                    disabled={isUpdating || isJustCalled}
                                    onClick={(e) => handleQuickMarkCalled(e, order)}
                                    className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.97] disabled:opacity-75 ${
                                      isJustCalled
                                        ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-[var(--bg-surface-muted)] border-[var(--border-strong)] hover:border-[var(--brand-gold)] text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {isJustCalled ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 admin-tick-pop" aria-hidden="true" />
                                        <span>Called</span>
                                      </>
                                    ) : (
                                      <>
                                        <PhoneCall className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                        <span>Mark called</span>
                                      </>
                                    )}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleInspectOrder(order.id)}
                                  className="min-h-[44px] px-3.5 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-primary)] hover:text-white text-xs font-semibold text-[var(--brand-accent-ink)] inline-flex items-center gap-1 transition-all cursor-pointer active:scale-[0.97]"
                                >
                                  <span>Details</span>
                                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* 2. SUMMARY KPI CARDS (Clickable Filters — single source of truth for counts) */}
            {activeSection === 'dashboard' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                <button
                  type="button"
                  onClick={() => handleKpiCardClick('new')}
                  data-testid="kpi-card-new"
                  style={cardsEntranceActive ? { animationDelay: '50ms' } : undefined}
                  className={`min-h-[112px] p-4 vb-admin-card rounded-2xl text-left group cursor-pointer active:scale-[0.98] ${
                    cardsEntranceActive ? 'admin-stagger-enter' : ''
                  } ${
                    dashboardStatusFilter === 'New'
                      ? 'ring-2 ring-[var(--brand-gold)] !border-[var(--brand-gold)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      New Orders
                    </span>
                    <div className="w-7 h-7 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)]">
                    {ordersLoading ? (
                      <span className="inline-block h-8 w-12 rounded-lg admin-skeleton-shimmer align-middle" />
                    ) : (
                      <AnimatedCount value={newOrdersCount} />
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                    Click to filter New
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleKpiCardClick('called')}
                  data-testid="kpi-card-called"
                  style={cardsEntranceActive ? { animationDelay: '100ms' } : undefined}
                  className={`min-h-[112px] p-4 vb-admin-card rounded-2xl text-left group cursor-pointer active:scale-[0.98] ${
                    cardsEntranceActive ? 'admin-stagger-enter' : ''
                  } ${
                    dashboardStatusFilter === 'Called'
                      ? 'ring-2 ring-[var(--brand-gold)] !border-[var(--brand-gold)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Called
                    </span>
                    <div className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)]">
                    {ordersLoading ? (
                      <span className="inline-block h-8 w-12 rounded-lg admin-skeleton-shimmer align-middle" />
                    ) : (
                      <AnimatedCount value={calledOrdersCount} />
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                    Click to filter Called
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleKpiCardClick('confirmed')}
                  data-testid="kpi-card-confirmed"
                  style={cardsEntranceActive ? { animationDelay: '150ms' } : undefined}
                  className={`min-h-[112px] p-4 vb-admin-card rounded-2xl text-left group cursor-pointer active:scale-[0.98] ${
                    cardsEntranceActive ? 'admin-stagger-enter' : ''
                  } ${
                    dashboardStatusFilter === 'Confirmed'
                      ? 'ring-2 ring-[var(--brand-gold)] !border-[var(--brand-gold)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                      Confirmed
                    </span>
                    <div className="w-7 h-7 rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)]">
                    {ordersLoading ? (
                      <span className="inline-block h-8 w-12 rounded-lg admin-skeleton-shimmer align-middle" />
                    ) : (
                      <AnimatedCount value={confirmedCount} />
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                    Being cut &amp; packed
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleKpiCardClick('delivered')}
                  data-testid="kpi-card-delivered"
                  style={cardsEntranceActive ? { animationDelay: '200ms' } : undefined}
                  className={`min-h-[112px] p-4 vb-admin-card rounded-2xl text-left group cursor-pointer active:scale-[0.98] ${
                    cardsEntranceActive ? 'admin-stagger-enter' : ''
                  } ${
                    dashboardStatusFilter === 'Delivered'
                      ? 'ring-2 ring-[var(--brand-gold)] !border-[var(--brand-gold)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Delivered Today
                    </span>
                    <div className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)]">
                    {ordersLoading ? (
                      <span className="inline-block h-8 w-12 rounded-lg admin-skeleton-shimmer align-middle" />
                    ) : (
                      <AnimatedCount value={deliveredTodayCount} />
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                    Completed today
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleKpiCardClick('messages')}
                  data-testid="kpi-card-unread-messages"
                  style={cardsEntranceActive ? { animationDelay: '250ms' } : undefined}
                  className={`col-span-2 sm:col-span-1 min-h-[112px] p-4 vb-admin-card rounded-2xl text-left group cursor-pointer active:scale-[0.98] ${
                    cardsEntranceActive ? 'admin-stagger-enter' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-accent-ink)]">
                      Unread Chats
                    </span>
                    <div className="w-7 h-7 rounded-xl bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] flex items-center justify-center shrink-0">
                      <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-2 text-2xl sm:text-3xl font-mono tabular-nums font-bold text-[var(--text-primary)]">
                    {adminChats.loadingConversations ? (
                      <span className="inline-block h-8 w-12 rounded-lg admin-skeleton-shimmer align-middle" />
                    ) : (
                      <AnimatedCount value={adminChats.totalUnreadCount} />
                    )}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">
                    Open live chat inbox &rarr;
                  </p>
                </button>
              </div>
            )}

            {/* 3. ORDERS WORKSPACE (Multi-criteria filters, scrollable table on md+, cards on phones) */}
            <section
              id="dashboard-latest-orders"
              style={cardsEntranceActive ? { animationDelay: '300ms' } : undefined}
              className={`vb-admin-card rounded-2xl overflow-hidden ${
                cardsEntranceActive ? 'admin-stagger-enter' : ''
              }`}
            >
              <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-4 bg-[var(--bg-surface-muted)]">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
                      {activeSection === 'orders' ? 'Orders Workspace' : 'Orders List'}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Showing <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">{filteredLatestOrders.length}</span>{' '}
                      {filteredLatestOrders.length === 1 ? 'order' : 'orders'} · Select rows for batch slip printing or click any order to inspect cuts and notes.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    {selectedOrderIdsForBatch.length > 0 && (
                      <button
                        type="button"
                        onClick={handlePrintBatchSlips}
                        className="vb-btn-primary px-4 py-2 min-h-[44px] text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Print selected ({selectedOrderIdsForBatch.length})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={exportingCsv}
                      onClick={() => void handleExportOrdersCsv()}
                      data-testid="orders-export-csv"
                      className="vb-btn-outline px-4 py-2 min-h-[44px] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {exportingCsv ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>Export CSV</span>
                    </button>

                    <div className="relative flex-1 sm:flex-initial w-full sm:w-64 lg:w-72">
                      <Search
                        className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search orders"
                        aria-label="Search orders"
                        data-testid="admin-orders-search"
                        className="vb-input w-full min-h-[44px] pl-10 pr-10 py-2 text-sm rounded-full"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Status Filter Tabs (Clean labels — counts live on summary KPI cards above) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['All', 'Urgent', 'New', 'Called', 'Confirmed', 'Delivered', 'Cancelled'] as const).map(
                    (status) => {
                      const isActive = dashboardStatusFilter === status;
                      const label = status === 'Urgent' ? 'Urgent' : status;
                      return (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setDashboardStatusFilter(status)}
                          data-testid={`filter-tab-${status.toLowerCase()}`}
                          className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center ${
                            isActive
                              ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55 shadow-xs'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Secondary Filters: Date range, County/Area, Client Type & Clear filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                  <div>
                    <label
                      htmlFor="orders-filter-date-from"
                      className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      From date
                    </label>
                    <input
                      id="orders-filter-date-from"
                      type="date"
                      value={dateFromFilter}
                      onChange={(e) => setDateFromFilter(e.target.value)}
                      data-testid="orders-filter-date-from"
                      className="vb-input w-full min-h-[44px] px-3 py-2 text-xs rounded-xl font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="orders-filter-date-to"
                      className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      To date
                    </label>
                    <input
                      id="orders-filter-date-to"
                      type="date"
                      value={dateToFilter}
                      onChange={(e) => setDateToFilter(e.target.value)}
                      data-testid="orders-filter-date-to"
                      className="vb-input w-full min-h-[44px] px-3 py-2 text-xs rounded-xl font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="orders-filter-zone"
                      className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      County or area
                    </label>
                    <select
                      id="orders-filter-zone"
                      value={zoneFilter}
                      onChange={(e) => setZoneFilter(e.target.value)}
                      data-testid="orders-filter-zone"
                      className="vb-input w-full min-h-[44px] px-3 py-2 text-xs rounded-xl cursor-pointer"
                    >
                      <option value="All">All counties &amp; areas</option>
                      {availableZones.map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="orders-filter-client-type"
                      className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      Client type
                    </label>
                    <select
                      id="orders-filter-client-type"
                      value={clientTypeFilter}
                      onChange={(e) =>
                        setClientTypeFilter(e.target.value as 'All' | ClientType)
                      }
                      data-testid="orders-filter-client-type"
                      className="vb-input w-full min-h-[44px] px-3 py-2 text-xs rounded-xl cursor-pointer"
                    >
                      <option value="All">All client types</option>
                      {CLIENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <button
                      type="button"
                      disabled={!filtersAreActive}
                      onClick={handleClearFilters}
                      data-testid="orders-clear-filters"
                      className="vb-btn-outline w-full min-h-[44px] px-4 py-2 text-xs cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Clear filters
                    </button>
                  </div>
                </div>
              </div>

              {ordersLoading ? (
                <OrdersListSkeleton />
              ) : filteredLatestOrders.length === 0 ? (
                <div className="p-10 sm:p-12 text-center" data-testid="orders-empty-state">
                  <div className="w-12 h-12 rounded-full vb-surface-muted text-[var(--brand-accent-ink)] flex items-center justify-center mx-auto mb-3">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {filtersAreActive ? 'No matching orders found' : 'No orders logged yet'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto mt-1">
                    {filtersAreActive
                      ? 'Try clearing your filters or searching by a different order number, customer name, or area.'
                      : 'Customer orders and supply inquiries will appear here in real time as they arrive.'}
                  </p>
                  {filtersAreActive && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-4 vb-btn-outline min-h-[44px] px-5 py-2 text-xs cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Desktop & Tablet Table inside its own horizontal scroll container */}
                  <div className="hidden md:block overflow-x-auto">
                    <table
                      className="w-full min-w-[920px] text-left text-xs"
                      data-testid="latest-orders-table"
                    >
                      <thead className="bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] uppercase tracking-wider text-[10px] border-b border-[var(--border-subtle)]">
                        <tr>
                          <th className="py-3 px-3 w-11">
                            <div className="w-11 h-11 flex items-center justify-center">
                              <input
                                type="checkbox"
                                checked={
                                  filteredLatestOrders.length > 0 &&
                                  selectedOrderIdsForBatch.length === filteredLatestOrders.length
                                }
                                onChange={toggleSelectAll}
                                aria-label="Select all orders"
                                className="h-4 w-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                              />
                            </div>
                          </th>
                          <th className="py-3 px-3 font-semibold">Order # &amp; Time</th>
                          <th className="py-3 px-3 font-semibold">Customer &amp; Phone</th>
                          <th className="py-3 px-3 font-semibold">Client</th>
                          <th className="py-3 px-3 font-semibold">Delivery Area</th>
                          <th className="py-3 px-3 font-semibold">Items &amp; Total Kg</th>
                          <th className="py-3 px-3 font-semibold">Status</th>
                          <th className="py-3 px-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredLatestOrders.map((order, idx) => {
                          const statusMeta =
                            ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                          const totalKg = calculateOrderTotalWeightKg(order.items);
                          const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                          const whatsappLink = buildCustomerDirectWhatsAppUrl(
                            order.customerPhone,
                            order.orderNumber,
                            order.customerName
                          );
                          const relativeTime = formatRelativeTime(order.createdAt);
                          const isUpdating = actionInProgressOrderId === order.id;
                          const isJustCalled = Boolean(justMarkedCalledIds[order.id]);
                          const isSelected = selectedOrderIdsForBatch.includes(order.id);
                          const isHighlighted = Boolean(highlightedOrderIds[order.id]);
                          const isArriving = Boolean(arrivingOrderIds[order.id]);
                          const isFlashed = Boolean(flashedOrderIds[order.id]);
                          const shouldStaggerRow =
                            rowsEntranceActive && Boolean(initialRowIdsSet?.has(order.id));

                          return (
                            <tr
                              key={order.id}
                              onClick={() => handleInspectOrder(order.id)}
                              style={
                                shouldStaggerRow
                                  ? { animationDelay: `${Math.min(idx, 12) * 50}ms` }
                                  : undefined
                              }
                              className={`hover:bg-[var(--bg-surface-muted)] transition-[background-color,box-shadow] duration-500 cursor-pointer group ${
                                shouldStaggerRow ? 'admin-stagger-enter' : ''
                              } ${isArriving ? 'admin-order-new-slide' : ''} ${
                                isFlashed ? 'admin-row-flash' : ''
                              } ${
                                isHighlighted
                                  ? 'bg-[var(--brand-surface-tint)] ring-1 ring-inset ring-[var(--brand-gold)]/70'
                                  : isSelected
                                  ? 'bg-[var(--brand-surface-tint)]/45'
                                  : ''
                              }`}
                              data-testid={`order-row-${order.orderNumber}`}
                            >
                              <td className="py-2.5 px-3">
                                <div
                                  className="w-11 h-11 flex items-center justify-center"
                                  onClick={(e) => toggleOrderSelection(e, order.id)}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => {}}
                                    aria-label={`Select order ${order.orderNumber}`}
                                    className="h-4 w-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                                  />
                                </div>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className="font-mono tabular-nums font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-accent-ink)] transition-colors">
                                  {order.orderNumber}
                                </span>
                                <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] mt-0.5">
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  <span className="font-mono tabular-nums">{relativeTime}</span>
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                <p className="font-semibold text-[var(--text-primary)] truncate max-w-[160px]">
                                  {order.customerName}
                                </p>
                                <a
                                  href={cleanTel}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-[var(--brand-accent-ink)] hover:underline mt-0.5"
                                >
                                  <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>{order.customerPhone}</span>
                                </a>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                                {order.clientType}
                              </td>

                              <td className="py-3 px-3 max-w-[190px]">
                                <p className="font-medium text-[var(--text-primary)] truncate">
                                  {order.deliveryZone}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] truncate">
                                  {order.deliveryAddress}
                                </p>
                              </td>

                              <td className="py-3 px-3 max-w-[230px]">
                                <p className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                                  {formatKg(totalKg)}
                                </p>
                                <p
                                  className="text-[11px] text-[var(--text-muted)] truncate"
                                  title={order.items
                                    .map((i) => `${i.productName} (${formatKg(i.weightKg)})`)
                                    .join(', ')}
                                >
                                  {formatOrderItemsSummary(order, 2)}
                                </p>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border inline-block transition-colors duration-300 ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                                >
                                  {order.status}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-right whitespace-nowrap">
                                <div
                                  className="inline-flex items-center gap-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {(order.status === 'New' || isJustCalled) && (
                                    <button
                                      type="button"
                                      disabled={isUpdating || isJustCalled}
                                      onClick={(e) => handleQuickMarkCalled(e, order)}
                                      title="Mark order as Called"
                                      className={`min-h-[44px] px-3 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer active:scale-[0.97] disabled:opacity-75 ${
                                        isJustCalled
                                          ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                                          : 'bg-[var(--bg-surface-muted)] border-[var(--border-strong)] hover:border-[var(--brand-gold)] text-amber-700 dark:text-amber-300'
                                      }`}
                                    >
                                      {isJustCalled ? (
                                        <Check className="w-3.5 h-3.5 admin-tick-pop" aria-hidden="true" />
                                      ) : (
                                        <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                                      )}
                                      <span>Called</span>
                                    </button>
                                  )}

                                  <a
                                    href={cleanTel}
                                    title="Call customer"
                                    aria-label={`Call ${order.customerName}`}
                                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[var(--bg-surface-muted)] border border-transparent hover:border-[var(--brand-gold)]/55 hover:bg-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center justify-center transition-all active:scale-[0.96] cursor-pointer"
                                  >
                                    <Phone className="w-4 h-4" aria-hidden="true" />
                                  </a>

                                  <a
                                    href={whatsappLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="WhatsApp customer"
                                    aria-label={`WhatsApp ${order.customerName}`}
                                    data-testid={`order-whatsapp-${order.orderNumber}`}
                                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[var(--brand-surface-tint)] border border-transparent hover:border-[var(--brand-gold)]/65 hover:bg-[var(--brand-primary)] text-[var(--brand-accent-ink)] hover:text-white inline-flex items-center justify-center transition-all active:scale-[0.96] cursor-pointer"
                                  >
                                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                                  </a>

                                  <button
                                    type="button"
                                    onClick={(e) => handlePrintSingleSlip(e, order)}
                                    title="Print order slip"
                                    aria-label={`Print slip for ${order.orderNumber}`}
                                    className="min-h-[44px] px-3 rounded-full border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] text-[var(--brand-accent-ink)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-all active:scale-[0.97]"
                                  >
                                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span className="hidden xl:inline">Slip</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleInspectOrder(order.id)}
                                    className="min-h-[44px] px-3.5 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-primary)] text-[var(--brand-accent-ink)] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-all active:scale-[0.97] cursor-pointer"
                                  >
                                    <span>Details</span>
                                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List (Shown automatically on phones < md) */}
                  <div
                    className="md:hidden divide-y divide-[var(--border-subtle)]"
                    data-testid="latest-orders-mobile-cards"
                  >
                    {filteredLatestOrders.map((order, idx) => {
                      const statusMeta =
                        ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META.New;
                      const totalKg = calculateOrderTotalWeightKg(order.items);
                      const cleanTel = `tel:${order.customerPhone.replace(/\s+/g, '')}`;
                      const whatsappLink = buildCustomerDirectWhatsAppUrl(
                        order.customerPhone,
                        order.orderNumber,
                        order.customerName
                      );
                      const relativeTime = formatRelativeTime(order.createdAt);
                      const isUpdating = actionInProgressOrderId === order.id;
                      const isJustCalled = Boolean(justMarkedCalledIds[order.id]);
                      const isSelected = selectedOrderIdsForBatch.includes(order.id);
                      const isHighlighted = Boolean(highlightedOrderIds[order.id]);
                      const isArriving = Boolean(arrivingOrderIds[order.id]);
                      const isFlashed = Boolean(flashedOrderIds[order.id]);
                      const shouldStaggerCard =
                        rowsEntranceActive && Boolean(initialRowIdsSet?.has(order.id));

                      return (
                        <div
                          key={order.id}
                          onClick={() => handleInspectOrder(order.id)}
                          data-testid={`order-card-${order.orderNumber}`}
                          style={
                            shouldStaggerCard
                              ? { animationDelay: `${Math.min(idx, 12) * 50}ms` }
                              : undefined
                          }
                          className={`p-4 space-y-3 transition-[background-color,box-shadow] duration-500 cursor-pointer ${
                            shouldStaggerCard ? 'admin-stagger-enter' : ''
                          } ${isArriving ? 'admin-order-new-slide' : ''} ${
                            isFlashed ? 'admin-row-flash' : ''
                          } ${
                            isHighlighted
                              ? 'bg-[var(--brand-surface-tint)] ring-1 ring-inset ring-[var(--brand-gold)]/70'
                              : isSelected
                              ? 'bg-[var(--brand-surface-tint)]/45'
                              : 'bg-[var(--bg-surface)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div
                                className="w-11 h-11 -ml-2 -mt-2 flex items-center justify-center shrink-0"
                                onClick={(e) => toggleOrderSelection(e, order.id)}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  aria-label={`Select order ${order.orderNumber}`}
                                  className="h-4 w-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                                />
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono tabular-nums text-sm font-bold text-[var(--text-primary)]">
                                    {order.orderNumber}
                                  </span>
                                  <span className="text-xs text-[var(--text-muted)]">
                                    · {order.clientType}
                                  </span>
                                </div>
                                <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                                  {relativeTime}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors duration-300 ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                            >
                              {order.status}
                            </span>
                          </div>

                          <div className="space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-sm text-[var(--text-primary)]">
                                {order.customerName}
                              </span>
                              <a
                                href={cleanTel}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold text-[var(--brand-accent-ink)] py-1"
                              >
                                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{order.customerPhone}</span>
                              </a>
                            </div>

                            <p className="text-[var(--text-secondary)] flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                <strong className="text-[var(--text-primary)]">{order.deliveryZone}</strong>
                                {order.deliveryAddress ? ` — ${order.deliveryAddress}` : ''}
                              </span>
                            </p>

                            <div className="rounded-xl vb-surface-muted px-3 py-2 flex items-center justify-between gap-3">
                              <span className="text-[var(--text-secondary)] truncate">
                                {formatOrderItemsSummary(order, 2)}
                              </span>
                              <span className="font-mono tabular-nums font-bold text-[var(--brand-accent-ink)] shrink-0">
                                {formatKg(totalKg)}
                              </span>
                            </div>
                          </div>

                          <div
                            className="grid grid-cols-2 gap-2 pt-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <a
                              href={cleanTel}
                              className="vb-btn-primary min-h-[44px] px-3 text-xs justify-center"
                            >
                              <Phone className="w-4 h-4 text-white" aria-hidden="true" />
                              <span>Call</span>
                            </a>

                            <a
                              href={whatsappLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vb-btn-outline min-h-[44px] px-3 text-xs justify-center"
                            >
                              <MessageCircle className="w-4 h-4" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>

                            {(order.status === 'New' || isJustCalled) && (
                              <button
                                type="button"
                                disabled={isUpdating || isJustCalled}
                                onClick={(e) => handleQuickMarkCalled(e, order)}
                                className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.97] disabled:opacity-75 ${
                                  isJustCalled
                                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-[var(--bg-surface-muted)] border-[var(--border-strong)] hover:border-[var(--brand-gold)] text-[var(--text-primary)]'
                                }`}
                              >
                                {isJustCalled ? (
                                  <>
                                    <Check className="w-4 h-4 admin-tick-pop" aria-hidden="true" />
                                    <span>Called</span>
                                  </>
                                ) : (
                                  <>
                                    <PhoneCall className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                    <span>Mark called</span>
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => handlePrintSingleSlip(e, order)}
                              className="min-h-[44px] px-3 rounded-full border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer"
                            >
                              <Printer className="w-4 h-4 text-[var(--brand-accent-ink)]" aria-hidden="true" />
                              <span>Print slip</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleInspectOrder(order.id)}
                              className={`min-h-[44px] px-3 rounded-full border border-[var(--brand-gold)] hover:bg-[var(--brand-primary)] hover:text-white text-xs font-semibold text-[var(--brand-accent-ink)] inline-flex items-center justify-center gap-1 transition-all active:scale-[0.97] cursor-pointer ${
                                order.status === 'New' || isJustCalled ? 'col-span-2' : ''
                              }`}
                            >
                              <span>Inspect details</span>
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {hasMoreOrders && onLoadMoreOrders && (
                    <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] flex justify-center">
                      <button
                        type="button"
                        disabled={loadingMoreOrders}
                        onClick={() => void onLoadMoreOrders()}
                        data-testid="load-more-orders-button"
                        className="vb-btn-outline min-h-[44px] px-6 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {loadingMoreOrders && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>{loadingMoreOrders ? 'Loading more...' : 'Load more orders'}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            <OrderDetailSlideOut
              order={selectedOrderForSlideOut}
              isOpen={Boolean(selectedOrderForSlideOut)}
              onClose={() => setSelectedOrderId(null)}
              onUpdateStatus={onUpdateOrderStatus}
              onUpdateOrderDetails={onUpdateOrderDetails}
              onLoadInternalNotes={onLoadInternalNotes}
              onSaveInternalNotes={onSaveInternalNotes}
              onViewOrderSlip={(order) => setSlipOrdersToPrint([order])}
              onNotify={onNotify}
            />

            {/* Printable Order Slip Modal (Single or Multi-Order) */}
            <PrintableOrderSlip
              orders={slipOrdersToPrint || []}
              isOpen={Boolean(slipOrdersToPrint && slipOrdersToPrint.length > 0)}
              onClose={() => setSlipOrdersToPrint(null)}
            />
          </div>
        )}
        </AdminLayout>
      </div>

      {/* Also allow inspecting an order directly from Customers tab */}
      {activeSection === 'customers' && (
        <>
          <OrderDetailSlideOut
            order={selectedOrderForSlideOut}
            isOpen={Boolean(selectedOrderForSlideOut)}
            onClose={() => setSelectedOrderId(null)}
            onUpdateStatus={onUpdateOrderStatus}
            onUpdateOrderDetails={onUpdateOrderDetails}
            onLoadInternalNotes={onLoadInternalNotes}
            onSaveInternalNotes={onSaveInternalNotes}
            onViewOrderSlip={(order) => setSlipOrdersToPrint([order])}
            onNotify={onNotify}
          />
          <PrintableOrderSlip
            orders={slipOrdersToPrint || []}
            isOpen={Boolean(slipOrdersToPrint && slipOrdersToPrint.length > 0)}
            onClose={() => setSlipOrdersToPrint(null)}
          />
        </>
      )}

      <AdminInactivityModal
        isOpen={idleWarningOpen}
        secondsRemaining={idleSecondsRemaining}
        onStaySignedIn={handleStaySignedIn}
        onSignOutNow={() => void handleSignOut()}
      />
    </>
  );
}