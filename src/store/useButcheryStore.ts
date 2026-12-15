import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  appendStatusHistory,
  createStatusHistoryEntry,
  type AdminOrderFilterCriteria,
} from '../lib/adminDashboardLogic';
import {
  applyOrderStatusTransition,
  calculateOrderTotalWeightKg,
  deductStockForItems,
  formatDateKey,
  formatKenyanPhonePlus254,
  formatOrderNumberFromSeq,
  generateOrderNumber,
  normalizeClientType,
  normalizeKenyanPhone,
  normalizeOrderStatus,
  recordOrderSubmittedTimestamp,
  roundWeightKg,
} from '../lib/butcheryLogic';
import {
  auth,
  checkIsApprovedAdmin,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  AdminSettings,
  CartItem,
  CheckoutFormInput,
  ClientOrderInquiryInput,
  ClientType,
  CustomerRecord,
  MeatCategory,
  Order,
  OrderInternalNotes,
  OrderItem,
  OrderSource,
  OrderStatus,
  OrderStatusHistoryEntry,
  OrderSummaryCounts,
  Product,
  ProductFormInput,
} from '../types';

const STORAGE_KEYS = {
  legacyProducts: 'vbl.inventory.v2',
  cart: 'vbl.cart.v1',
} as const;

const ORDERS_PAGE_SIZE = 50;
const CUSTOMERS_PAGE_SIZE = 50;
const BATCH_READ_SIZE = 200;
const MAX_BATCH_PAGES = 25;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in private browsing
  }
}

function clearLegacyProductCache(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.legacyProducts);
    }
  } catch {
    // Ignore storage errors
  }
}

function timestampToIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length >= 10) return value;
  return null;
}

function sanitizeProductId(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${slug || 'cut'}-${suffix}`;
}

function mapProductDoc(id: string, d: Record<string, unknown>, fallbackIndex: number): Product {
  const visible =
    d.visible !== undefined
      ? Boolean(d.visible)
      : d.isVisible !== undefined
      ? Boolean(d.isVisible)
      : true;
  const availableToday =
    d.availableToday !== undefined
      ? Boolean(d.availableToday)
      : d.isAvailableToday !== undefined
      ? Boolean(d.isAvailableToday)
      : true;
  const cuts = Array.isArray(d.cuts)
    ? d.cuts.map((c) => String(c).trim()).filter(Boolean)
    : typeof d.cutType === 'string' && d.cutType.trim()
    ? [d.cutType.trim()]
    : ['Standard Cut'];

  return {
    id,
    name: String(d.name ?? ''),
    category: (d.category as MeatCategory) ?? 'Beef',
    cutType: String(d.cutType ?? cuts[0] ?? 'Cut'),
    cuts,
    description: String(d.description ?? ''),
    imageUrl: typeof d.imageUrl === 'string' && d.imageUrl.trim() ? d.imageUrl.trim() : undefined,
    pricePerKg: 0,
    stockKg: typeof d.stockKg === 'number' && Number.isFinite(d.stockKg) ? roundWeightKg(d.stockKg) : 1000,
    lowStockThresholdKg: Number(d.lowStockThresholdKg ?? 10),
    isOutOfStock: Boolean(d.isOutOfStock),
    isVisible: visible,
    visible,
    isAvailableToday: availableToday,
    availableToday,
    sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : fallbackIndex,
    imageKey: (d.imageKey as Product['imageKey']) ?? 'beef',
    popular: Boolean(d.popular),
    updatedAt: timestampToIso(d.updatedAt) ?? undefined,
  };
}

function mapOrderItem(raw: Record<string, unknown>, idx: number): OrderItem {
  const category = (raw.category as MeatCategory) ?? 'Beef';
  const weightKg = roundWeightKg(Number(raw.kg ?? raw.weightKg ?? 0));
  const productName = String(raw.productName ?? raw.meat ?? `Cut ${idx + 1}`);
  const cut = typeof raw.cut === 'string' && raw.cut.trim() ? raw.cut.trim() : category;
  return {
    productId: String(raw.productId ?? `item-${idx}`),
    productName,
    meat: String(raw.meat ?? productName),
    category,
    cut,
    pricePerKg: 0,
    weightKg,
    kg: weightKg,
    subtotalKes: 0,
    prepNotes: String(raw.prepNotes ?? ''),
  };
}

function mapOrderDoc(id: string, d: Record<string, unknown>): Order {
  const rawPhone = String(d.phone ?? d.customerPhone ?? '');
  const normalizedPhone =
    typeof d.customerPhoneNormalized === 'string' && d.customerPhoneNormalized.length >= 12
      ? d.customerPhoneNormalized
      : normalizeKenyanPhone(rawPhone);
  const displayPhone = formatKenyanPhonePlus254(rawPhone || normalizedPhone);
  const clientType = normalizeClientType(d.clientType);
  const source: OrderSource = d.source === 'inquiry' ? 'inquiry' : 'cart';
  const createdAt =
    timestampToIso(d.serverCreatedAt) ??
    timestampToIso(d.createdAt) ??
    (typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString());

  const items: OrderItem[] = Array.isArray(d.items)
    ? d.items.map((item, idx) => mapOrderItem((item ?? {}) as Record<string, unknown>, idx))
    : [];

  const computedKg = calculateOrderTotalWeightKg(items);
  const totalKg =
    typeof d.totalKg === 'number' && Number.isFinite(d.totalKg) && d.totalKg > 0
      ? roundWeightKg(d.totalKg)
      : computedKg;

  const county = String(d.county ?? d.deliveryZone ?? '');
  const area = String(d.area ?? d.deliveryAddress ?? '');
  const notes = String(d.notes ?? d.orderNotes ?? '');

  const statusHistory: OrderStatusHistoryEntry[] = Array.isArray(d.statusHistory)
    ? d.statusHistory
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((entry) => ({
          status: normalizeOrderStatus(entry.status),
          time: timestampToIso(entry.time) ?? String(entry.time ?? createdAt),
          adminUid: String(entry.adminUid ?? entry.admin ?? 'system'),
          ...(entry.adminName ? { adminName: String(entry.adminName) } : {}),
        }))
    : [];

  return {
    id,
    orderNumber: String(d.orderNumber ?? id),
    source,
    clientType,
    createdAt,
    updatedAt: timestampToIso(d.updatedAt) ?? createdAt,
    updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
    dateKey: typeof d.dateKey === 'string' && d.dateKey.length >= 10 ? d.dateKey : formatDateKey(createdAt),
    deliveredAt: timestampToIso(d.deliveredAt),
    customerName: String(d.customerName ?? 'Customer'),
    customerPhone: displayPhone,
    phone: displayPhone,
    customerPhoneNormalized: normalizedPhone,
    deliveryZone: county,
    county,
    deliveryAddress: area,
    area,
    deliveryInstructions: String(d.deliveryInstructions ?? ''),
    deliveryDate: String(d.deliveryDate ?? ''),
    deliverySlot: (d.deliverySlot as Order['deliverySlot']) ?? 'ASAP (Confirmed on Call)',
    channel: (d.channel as Order['channel']) ?? 'whatsapp',
    items,
    totalKg,
    orderNotes: notes,
    notes,
    adminNotes: typeof d.adminNotes === 'string' ? d.adminNotes : '',
    status: normalizeOrderStatus(d.status),
    statusHistory,
    stockDeducted: Boolean(d.stockDeducted),
  };
}

function mapCustomerDoc(id: string, d: Record<string, unknown>): CustomerRecord {
  const phoneNormalized =
    typeof d.phoneNormalized === 'string' && d.phoneNormalized.length >= 12
      ? d.phoneNormalized
      : id;
  const phone = formatKenyanPhonePlus254(String(d.phone ?? d.customerPhone ?? phoneNormalized));
  return {
    id,
    phone,
    phoneNormalized,
    name: String(d.name ?? d.customerName ?? 'Customer'),
    clientType: normalizeClientType(d.clientType),
    county: String(d.county ?? d.defaultLocation ?? ''),
    area: String(d.area ?? ''),
    orderCount: Math.max(0, Number(d.orderCount ?? 0)),
    totalKg: roundWeightKg(Number(d.totalKg ?? 0)),
    lastOrderAt:
      timestampToIso(d.lastOrderAt) ??
      timestampToIso(d.updatedAt) ??
      new Date().toISOString(),
    updatedAt: timestampToIso(d.updatedAt) ?? new Date().toISOString(),
    lastOrderId: typeof d.lastOrderId === 'string' ? d.lastOrderId : undefined,
  };
}

function buildOrdersQuery(
  filters: AdminOrderFilterCriteria | null,
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
) {
  const constraints: QueryConstraint[] = [];
  if (filters) {
    if (filters.status === 'Urgent') {
      constraints.push(where('status', 'in', ['New', 'Called']));
    } else if (filters.status !== 'All') {
      constraints.push(where('status', '==', filters.status));
    }
    if (filters.clientType !== 'All') {
      constraints.push(where('clientType', '==', filters.clientType));
    }
    if (filters.zone && filters.zone !== 'All') {
      constraints.push(where('county', '==', filters.zone));
    }
    if (filters.dateFrom) {
      constraints.push(where('dateKey', '>=', filters.dateFrom));
    }
    if (filters.dateTo) {
      constraints.push(where('dateKey', '<=', filters.dateTo));
    }
  }

  if (filters && (filters.dateFrom || filters.dateTo)) {
    constraints.push(orderBy('dateKey', 'desc'));
    constraints.push(orderBy('serverCreatedAt', 'desc'));
  } else {
    constraints.push(orderBy('serverCreatedAt', 'desc'));
  }

  if (cursor) {
    constraints.push(startAfter(cursor));
  }
  constraints.push(limit(pageSize));
  return query(collection(db, 'orders'), ...constraints);
}

function serializeFirestoreOrderItems(items: OrderItem[]): Record<string, unknown>[] {
  return items.map((item) => {
    const kg = roundWeightKg(item.kg ?? item.weightKg);
    const meat = (item.meat || item.productName || 'Fresh Cut').trim().slice(0, 120);
    const cut = (item.cut || item.category || 'Standard').trim().slice(0, 60);
    return {
      productId: item.productId,
      productName: meat,
      meat,
      category: item.category,
      cut,
      weightKg: kg,
      kg,
      prepNotes: item.prepNotes.trim().slice(0, 160),
    };
  });
}

export interface NewlyAddedOrdersEvent {
  seq: number;
  orders: Order[];
}

export interface ModifiedOrdersEvent {
  seq: number;
  orderIds: string[];
}

export function useButcheryStore(route: 'store' | 'products' | 'admin' = 'store') {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [extraOrders, setExtraOrders] = useState<Order[]>([]);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = useState(false);
  const [orderCounts, setOrderCounts] = useState<OrderSummaryCounts>({
    newCount: 0,
    calledCount: 0,
    confirmedCount: 0,
    deliveredTodayCount: 0,
  });

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [hasMoreCustomers, setHasMoreCustomers] = useState(false);
  const [loadingMoreCustomers, setLoadingMoreCustomers] = useState(false);

  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_KEYS.cart, [])
  );

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(true);
  const [cloudConnected, setCloudConnected] = useState(false);

  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [ordersLiveConnected, setOrdersLiveConnected] = useState(false);
  const [isBrowserOnline, setIsBrowserOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [activeOrderFilters, setActiveOrderFilters] = useState<AdminOrderFilterCriteria | null>(null);
  const [newlyAddedOrdersEvent, setNewlyAddedOrdersEvent] = useState<NewlyAddedOrdersEvent | null>(null);
  const [modifiedOrdersEvent, setModifiedOrdersEvent] = useState<ModifiedOrdersEvent | null>(null);

  const localNotesCacheRef = useRef<Record<string, OrderInternalNotes>>({});
  const lastOrderCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const lastCustomerCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const isInitialOrdersSnapshotRef = useRef(true);
  const orderEventSeqRef = useRef(0);
  const useUnindexedOrdersFallbackRef = useRef(false);

  // Clear any legacy hardcoded product cache on startup
  useEffect(() => {
    clearLegacyProductCache();
  }, []);

  // Track browser online/offline state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => {
      setIsBrowserOnline(false);
      setOrdersLiveConnected(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.cart, cart);
  }, [cart]);

  // Listen to Firebase Auth readiness and verify approved non-anonymous admin status
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (!user || user.isAnonymous) {
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        setAdminCheckLoading(false);
        setAdminSettings(null);
        return;
      }
      setAdminCheckLoading(true);
      const approved = await checkIsApprovedAdmin(user);
      if (!active) return;
      setIsFirebaseAdmin(approved);
      setAuthReady(true);
      setAdminCheckLoading(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Load adminSettings/{uid} when logged in on /admin
  useEffect(() => {
    if (route !== 'admin' || !authReady || !isFirebaseAdmin || !firebaseUser?.uid) {
      return;
    }
    let active = true;
    getDoc(doc(db, 'adminSettings', firebaseUser.uid))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const d = snap.data() as Record<string, unknown>;
        setAdminSettings({
          soundEnabled: d.soundEnabled === undefined ? true : Boolean(d.soundEnabled),
          needsAttentionCollapsed: Boolean(d.needsAttentionCollapsed),
          updatedAt: timestampToIso(d.updatedAt) ?? undefined,
        });
      })
      .catch(() => {
        // Fallback to localStorage preferences silently
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser?.uid, isFirebaseAdmin, route]);

  const saveAdminSettings = useCallback(
    async (patch: Partial<AdminSettings>): Promise<void> => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) return;
      setAdminSettings((prev) => ({
        soundEnabled: patch.soundEnabled ?? prev?.soundEnabled ?? true,
        needsAttentionCollapsed: patch.needsAttentionCollapsed ?? prev?.needsAttentionCollapsed ?? false,
        updatedAt: new Date().toISOString(),
      }));
      try {
        await setDoc(
          doc(db, 'adminSettings', firebaseUser.uid),
          {
            ...(typeof patch.soundEnabled === 'boolean' ? { soundEnabled: patch.soundEnabled } : {}),
            ...(typeof patch.needsAttentionCollapsed === 'boolean'
              ? { needsAttentionCollapsed: patch.needsAttentionCollapsed }
              : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Local state/localStorage keeps UI responsive
      }
    },
    [firebaseUser?.uid, isFirebaseAdmin]
  );

  // Subscribe to Firestore products (all products for approved admins on /admin; visible-only on public site)
  useEffect(() => {
    if (!authReady) return;
    setProductsLoading(true);
    setProductsError(null);
    const path = 'products';
    const isAdminView = route === 'admin' && isFirebaseAdmin;
    const q = isAdminView
      ? query(collection(db, path), limit(80))
      : query(collection(db, path), where('visible', '==', true), limit(60));

    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        setCloudConnected(!snapshot.metadata.fromCache && isBrowserOnline);
        setProductsLoading(false);
        const remoteProducts: Product[] = snapshot.docs
          .map((snap, idx) =>
            mapProductDoc(snap.id, snap.data() as Record<string, unknown>, idx)
          )
          .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
        setProducts(remoteProducts);
      },
      (error) => {
        setProductsLoading(false);
        setProductsError('Could not load live products from Firebase.');
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          setCloudConnected(false);
        }
      }
    );
    return unsubscribe;
  }, [authReady, isBrowserOnline, isFirebaseAdmin, route]);

  // Refresh KPI order counts via Firestore getCountFromServer
  const refreshOrderCounts = useCallback(async (fallbackOrders?: Order[]) => {
    if (!isFirebaseAdmin) return;
    const todayKey = formatDateKey(new Date());
    try {
      const ordersCol = collection(db, 'orders');
      const [newSnap, calledSnap, confirmedSnap, deliveredTodaySnap] = await Promise.all([
        getCountFromServer(query(ordersCol, where('status', '==', 'New'))),
        getCountFromServer(query(ordersCol, where('status', '==', 'Called'))),
        getCountFromServer(query(ordersCol, where('status', '==', 'Confirmed'))),
        getCountFromServer(
          query(
            ordersCol,
            where('status', '==', 'Delivered'),
            where('dateKey', '==', todayKey)
          )
        ),
      ]);

      setOrderCounts({
        newCount: newSnap.data().count,
        calledCount: calledSnap.data().count,
        confirmedCount: confirmedSnap.data().count,
        deliveredTodayCount: deliveredTodaySnap.data().count,
      });
    } catch {
      // Graceful fallback if composite index (status + dateKey) hasn't been created yet
      const source = fallbackOrders ?? orders;
      if (source.length > 0) {
        setOrderCounts({
          newCount: source.filter((o) => o.status === 'New').length,
          calledCount: source.filter((o) => o.status === 'Called').length,
          confirmedCount: source.filter((o) => o.status === 'Confirmed').length,
          deliveredTodayCount: source.filter(
            (o) => o.status === 'Delivered' && (o.dateKey || formatDateKey(o.deliveredAt || o.createdAt)) === todayKey
          ).length,
        });
      }
    }
  }, [isFirebaseAdmin, orders]);

  // Subscribe to Firestore orders ONLY when on /admin AND authenticated as approved Admin
  useEffect(() => {
    if (route !== 'admin' || !authReady || !isFirebaseAdmin) {
      setOrders([]);
      setExtraOrders([]);
      setHasMoreOrders(false);
      lastOrderCursorRef.current = null;
      isInitialOrdersSnapshotRef.current = true;
      setOrdersLoading(false);
      setOrdersError(null);
      setOrdersLiveConnected(false);
      return;
    }

    let cancelled = false;
    let activeUnsubscribe: (() => void) | null = null;

    setOrdersLoading(true);
    setOrdersError(null);
    setExtraOrders([]);
    lastOrderCursorRef.current = null;
    isInitialOrdersSnapshotRef.current = true;
    useUnindexedOrdersFallbackRef.current = false;

    const attachOrdersListener = (useFallbackBaseQuery: boolean) => {
      if (cancelled) return;
      const q = useFallbackBaseQuery
        ? query(collection(db, 'orders'), orderBy('serverCreatedAt', 'desc'), limit(ORDERS_PAGE_SIZE))
        : buildOrdersQuery(activeOrderFilters, ORDERS_PAGE_SIZE);

      activeUnsubscribe = onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (cancelled) return;
          setOrdersLoading(false);
          setOrdersError(null);
          setOrdersLiveConnected(isBrowserOnline && !snapshot.metadata.fromCache);

          const mappedPage: Order[] = snapshot.docs.map((snap) =>
            mapOrderDoc(snap.id, snap.data() as Record<string, unknown>)
          );
          lastOrderCursorRef.current = snapshot.docs[snapshot.docs.length - 1] ?? null;
          setHasMoreOrders(snapshot.docs.length >= ORDERS_PAGE_SIZE);
          setOrders(mappedPage);

          if (isInitialOrdersSnapshotRef.current) {
            isInitialOrdersSnapshotRef.current = false;
          } else {
            const addedOrders: Order[] = [];
            const modifiedIds: string[] = [];
            for (const change of snapshot.docChanges()) {
              if (change.type === 'added') {
                addedOrders.push(
                  mapOrderDoc(change.doc.id, change.doc.data() as Record<string, unknown>)
                );
              } else if (change.type === 'modified') {
                modifiedIds.push(change.doc.id);
              }
            }
            if (addedOrders.length > 0) {
              orderEventSeqRef.current += 1;
              setNewlyAddedOrdersEvent({ seq: orderEventSeqRef.current, orders: addedOrders });
            }
            if (modifiedIds.length > 0) {
              orderEventSeqRef.current += 1;
              setModifiedOrdersEvent({ seq: orderEventSeqRef.current, orderIds: modifiedIds });
            }
          }

          void refreshOrderCounts(mappedPage);
        },
        (error) => {
          if (cancelled) return;
          const code = (error as { code?: string })?.code ?? '';
          if (!useFallbackBaseQuery && code === 'failed-precondition') {
            // Composite index not yet created: gracefully fall back to base serverCreatedAt desc query
            useUnindexedOrdersFallbackRef.current = true;
            if (activeUnsubscribe) {
              activeUnsubscribe();
              activeUnsubscribe = null;
            }
            attachOrdersListener(true);
            return;
          }

          setOrdersLoading(false);
          setOrdersLiveConnected(false);
          setOrdersError('Live order updates paused. Check your internet connection or admin permissions.');
          try {
            handleFirestoreError(error, OperationType.LIST, 'orders');
          } catch {
            // Handled safely
          }
        }
      );
    };

    attachOrdersListener(false);

    return () => {
      cancelled = true;
      if (activeUnsubscribe) activeUnsubscribe();
    };
  }, [activeOrderFilters, authReady, isBrowserOnline, isFirebaseAdmin, route]);

  const combinedOrders = useMemo(() => {
    if (extraOrders.length === 0) return orders;
    const seen = new Set(orders.map((o) => o.id));
    const tail = extraOrders.filter((o) => !seen.has(o.id));
    return [...orders, ...tail];
  }, [extraOrders, orders]);

  const loadMoreOrders = useCallback(async () => {
    if (!isFirebaseAdmin || loadingMoreOrders || !lastOrderCursorRef.current) return;
    setLoadingMoreOrders(true);
    try {
      const q = useUnindexedOrdersFallbackRef.current
        ? query(
            collection(db, 'orders'),
            orderBy('serverCreatedAt', 'desc'),
            startAfter(lastOrderCursorRef.current),
            limit(ORDERS_PAGE_SIZE)
          )
        : buildOrdersQuery(activeOrderFilters, ORDERS_PAGE_SIZE, lastOrderCursorRef.current);

      const snap = await getDocs(q);
      const nextDocs = snap.docs.map((d) =>
        mapOrderDoc(d.id, d.data() as Record<string, unknown>)
      );
      lastOrderCursorRef.current = snap.docs[snap.docs.length - 1] ?? lastOrderCursorRef.current;
      setHasMoreOrders(snap.docs.length >= ORDERS_PAGE_SIZE);
      if (nextDocs.length > 0) {
        setExtraOrders((prev) => {
          const seen = new Set(prev.map((o) => o.id));
          return [...prev, ...nextDocs.filter((o) => !seen.has(o.id))];
        });
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingMoreOrders(false);
    }
  }, [activeOrderFilters, isFirebaseAdmin, loadingMoreOrders]);

  // Fetch orders in batches (200 per page) for Daily Summary & date ranges
  const fetchOrdersByDateRange = useCallback(
    async (dateFrom: string, dateTo: string): Promise<Order[]> => {
      if (!isFirebaseAdmin) return [];
      const from = dateFrom <= dateTo ? dateFrom : dateTo;
      const to = dateFrom <= dateTo ? dateTo : dateFrom;

      const collectBatches = async (useDateQuery: boolean): Promise<Order[]> => {
        const collected: Order[] = [];
        let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
        for (let page = 0; page < MAX_BATCH_PAGES; page += 1) {
          const constraints: QueryConstraint[] = [];
          if (useDateQuery) {
            constraints.push(where('dateKey', '>=', from));
            constraints.push(where('dateKey', '<=', to));
            constraints.push(orderBy('dateKey', 'asc'));
            constraints.push(orderBy('serverCreatedAt', 'desc'));
          } else {
            constraints.push(orderBy('serverCreatedAt', 'desc'));
          }
          if (cursor) constraints.push(startAfter(cursor));
          constraints.push(limit(BATCH_READ_SIZE));

          const snap = await getDocs(query(collection(db, 'orders'), ...constraints));
          if (snap.empty) break;

          for (const d of snap.docs) {
            const mapped = mapOrderDoc(d.id, d.data() as Record<string, unknown>);
            const key = mapped.dateKey || formatDateKey(mapped.createdAt);
            if (key >= from && key <= to) {
              collected.push(mapped);
            }
          }
          cursor = snap.docs[snap.docs.length - 1] ?? null;
          if (snap.docs.length < BATCH_READ_SIZE) break;
        }
        return collected;
      };

      try {
        return await collectBatches(true);
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'failed-precondition') {
          try {
            return await collectBatches(false);
          } catch {
            return combinedOrders.filter((o) => {
              const key = o.dateKey || formatDateKey(o.createdAt);
              return key >= from && key <= to;
            });
          }
        }
        return combinedOrders.filter((o) => {
          const key = o.dateKey || formatDateKey(o.createdAt);
          return key >= from && key <= to;
        });
      }
    },
    [combinedOrders, isFirebaseAdmin]
  );

  // Fetch orders in batches (200 per page) for CSV Export
  const fetchOrdersForCsvExport = useCallback(
    async (filters?: AdminOrderFilterCriteria | null): Promise<Order[]> => {
      if (!isFirebaseAdmin) return [];
      const collected: Order[] = [];
      let cursor: QueryDocumentSnapshot<DocumentData> | null = null;

      try {
        for (let page = 0; page < MAX_BATCH_PAGES; page += 1) {
          const q: Query<DocumentData> = useUnindexedOrdersFallbackRef.current
            ? query(
                collection(db, 'orders'),
                orderBy('serverCreatedAt', 'desc'),
                ...(cursor ? [startAfter(cursor)] : []),
                limit(BATCH_READ_SIZE)
              )
            : buildOrdersQuery(filters ?? null, BATCH_READ_SIZE, cursor);

          const snap: QuerySnapshot<DocumentData> = await getDocs(q);
          if (snap.empty) break;
          for (const d of snap.docs) {
            collected.push(mapOrderDoc(d.id, d.data() as Record<string, unknown>));
          }
          cursor = snap.docs[snap.docs.length - 1] ?? null;
          if (snap.docs.length < BATCH_READ_SIZE) break;
        }
        return collected;
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        if (code === 'failed-precondition') {
          // Fallback to unindexed batched read
          try {
            const fallbackCollected: Order[] = [];
            let fbCursor: QueryDocumentSnapshot<DocumentData> | null = null;
            for (let page = 0; page < MAX_BATCH_PAGES; page += 1) {
              const fbSnap: QuerySnapshot<DocumentData> = await getDocs(
                query(
                  collection(db, 'orders'),
                  orderBy('serverCreatedAt', 'desc'),
                  ...(fbCursor ? [startAfter(fbCursor)] : []),
                  limit(BATCH_READ_SIZE)
                )
              );
              if (fbSnap.empty) break;
              for (const d of fbSnap.docs) {
                fallbackCollected.push(mapOrderDoc(d.id, d.data() as Record<string, unknown>));
              }
              fbCursor = fbSnap.docs[fbSnap.docs.length - 1] ?? null;
              if (fbSnap.docs.length < BATCH_READ_SIZE) break;
            }
            return fallbackCollected;
          } catch {
            return combinedOrders;
          }
        }
        return combinedOrders;
      }
    },
    [combinedOrders, isFirebaseAdmin]
  );

  // Customers directory backed by /customers collection (paginated 50)
  const fetchCustomersInitial = useCallback(async () => {
    if (!isFirebaseAdmin || route !== 'admin') return;
    setCustomersLoading(true);
    try {
      const q = query(
        collection(db, 'customers'),
        orderBy('lastOrderAt', 'desc'),
        limit(CUSTOMERS_PAGE_SIZE)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => mapCustomerDoc(d.id, d.data() as Record<string, unknown>));
      lastCustomerCursorRef.current = snap.docs[snap.docs.length - 1] ?? null;
      setHasMoreCustomers(snap.docs.length >= CUSTOMERS_PAGE_SIZE);
      setCustomers(list);
    } catch {
      // Fallback safely to empty or existing list
    } finally {
      setCustomersLoading(false);
    }
  }, [isFirebaseAdmin, route]);

  useEffect(() => {
    if (route === 'admin' && authReady && isFirebaseAdmin) {
      void fetchCustomersInitial();
    } else {
      setCustomers([]);
      setHasMoreCustomers(false);
      lastCustomerCursorRef.current = null;
    }
  }, [authReady, fetchCustomersInitial, isFirebaseAdmin, route]);

  const loadMoreCustomers = useCallback(async () => {
    if (!isFirebaseAdmin || loadingMoreCustomers || !lastCustomerCursorRef.current) return;
    setLoadingMoreCustomers(true);
    try {
      const q = query(
        collection(db, 'customers'),
        orderBy('lastOrderAt', 'desc'),
        startAfter(lastCustomerCursorRef.current),
        limit(CUSTOMERS_PAGE_SIZE)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => mapCustomerDoc(d.id, d.data() as Record<string, unknown>));
      lastCustomerCursorRef.current = snap.docs[snap.docs.length - 1] ?? lastCustomerCursorRef.current;
      setHasMoreCustomers(snap.docs.length >= CUSTOMERS_PAGE_SIZE);
      if (list.length > 0) {
        setCustomers((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          return [...prev, ...list.filter((c) => !seen.has(c.id))];
        });
      }
    } catch {
      // Non-blocking
    } finally {
      setLoadingMoreCustomers(false);
    }
  }, [isFirebaseAdmin, loadingMoreCustomers]);

  const fetchCustomerOrders = useCallback(
    async (phoneNormalized: string): Promise<Order[]> => {
      const localMatches = combinedOrders.filter(
        (o) => o.customerPhoneNormalized === phoneNormalized
      );
      if (!isFirebaseAdmin) return localMatches;
      try {
        const snap = await getDocs(
          query(
            collection(db, 'orders'),
            where('customerPhoneNormalized', '==', phoneNormalized),
            orderBy('serverCreatedAt', 'desc'),
            limit(25)
          )
        );
        if (snap.empty) return localMatches;
        return snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
      } catch {
        return localMatches;
      }
    },
    [combinedOrders, isFirebaseAdmin]
  );

  // Cart operations
  const addToCart = useCallback((product: Product, weightKg: number, prepNotes: string) => {
    const cleanWeight = roundWeightKg(weightKg);
    const cleanNotes = prepNotes.trim().slice(0, 160);
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.prepNotes.toLowerCase() === cleanNotes.toLowerCase()
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          weightKg: roundWeightKg(updated[existingIndex].weightKg + cleanWeight),
          pricePerKg: 0,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          productName: product.name,
          category: product.category,
          pricePerKg: 0,
          weightKg: cleanWeight,
          prepNotes: cleanNotes,
          cutType: product.cutType,
        },
      ];
    });
  }, []);

  const updateCartItemWeight = useCallback((cartItemId: string, weightKg: number) => {
    const cleanWeight = roundWeightKg(weightKg);
    if (cleanWeight <= 0) {
      setCart((prev) => prev.filter((item) => item.id !== cartItemId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === cartItemId ? { ...item, weightKg: cleanWeight } : item
      )
    );
  }, []);

  const removeFromCart = useCallback((cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Internal helper: atomic Firestore transaction for counter + order + customer upsert
  const commitOrderTransaction = useCallback(
    async (
      orderId: string,
      now: Date,
      baseOrder: Order
    ): Promise<Order> => {
      const year = now.getFullYear();
      const counterId = `orders_${year}`;
      const counterRef = doc(db, 'counters', counterId);
      const orderRef = doc(db, 'orders', orderId);
      const customerRef = doc(db, 'customers', baseOrder.customerPhoneNormalized);

      const totalKg = roundWeightKg(
        baseOrder.totalKg ?? calculateOrderTotalWeightKg(baseOrder.items)
      );
      const dateKey = baseOrder.dateKey || formatDateKey(now);
      const createdIso = now.toISOString();
      const plus254Phone = formatKenyanPhonePlus254(baseOrder.customerPhone);
      const initialHistory: OrderStatusHistoryEntry[] = [
        createStatusHistoryEntry('New', 'customer', baseOrder.customerName, createdIso),
      ];

      let committedOrderNumber = baseOrder.orderNumber;

      try {
        committedOrderNumber = await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counterRef);
          const currentSeq = counterSnap.exists()
            ? Number((counterSnap.data() as Record<string, unknown>).seq ?? 0)
            : 0;
          const nextSeq = Number.isFinite(currentSeq) && currentSeq >= 0 ? currentSeq + 1 : 1;
          const generatedNumber = formatOrderNumberFromSeq(year, nextSeq);

          tx.set(counterRef, {
            year,
            seq: nextSeq,
            updatedAt: serverTimestamp(),
          });

          const firestoreItems = serializeFirestoreOrderItems(baseOrder.items);
          const cleanName = baseOrder.customerName.trim().slice(0, 100);
          const cleanCounty = (baseOrder.county || baseOrder.deliveryZone).trim().slice(0, 100);
          const cleanArea = (baseOrder.area || baseOrder.deliveryAddress).trim().slice(0, 200);
          const cleanNotes = (baseOrder.notes || baseOrder.orderNotes).trim().slice(0, 500);

          tx.set(orderRef, {
            id: orderId,
            orderNumber: generatedNumber,
            source: baseOrder.source,
            clientType: baseOrder.clientType,
            createdAt: createdIso,
            serverCreatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            updatedBy: 'customer',
            dateKey,
            deliveredAt: null,
            customerName: cleanName,
            customerPhone: plus254Phone,
            phone: plus254Phone,
            customerPhoneNormalized: baseOrder.customerPhoneNormalized,
            deliveryZone: cleanCounty,
            county: cleanCounty,
            deliveryAddress: cleanArea,
            area: cleanArea,
            deliveryInstructions: baseOrder.deliveryInstructions.trim().slice(0, 240),
            deliveryDate: baseOrder.deliveryDate.trim().slice(0, 32),
            deliverySlot: baseOrder.deliverySlot,
            channel: baseOrder.channel,
            items: firestoreItems,
            totalKg,
            orderNotes: cleanNotes,
            notes: cleanNotes,
            adminNotes: '',
            status: 'New',
            statusHistory: initialHistory,
          });

          // Upsert /customers/{phoneNormalized} without reading customer PII
          tx.set(
            customerRef,
            {
              phoneNormalized: baseOrder.customerPhoneNormalized,
              phone: plus254Phone,
              name: cleanName,
              clientType: baseOrder.clientType,
              county: cleanCounty,
              area: cleanArea,
              orderCount: increment(1),
              totalKg: increment(totalKg),
              lastOrderAt: createdIso,
              lastOrderId: orderId,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );

          return generatedNumber;
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
        } catch {
          // Local slip remains available cleanly if offline
        }
      }

      return {
        ...baseOrder,
        orderNumber: committedOrderNumber,
        customerPhone: plus254Phone,
        phone: plus254Phone,
        totalKg,
        dateKey,
        statusHistory: initialHistory,
      };
    },
    []
  );

  // Place customer cart order
  const placeOrder = useCallback(
    async (form: CheckoutFormInput): Promise<Order> => {
      const now = new Date();
      const fallbackNumber = generateOrderNumber(combinedOrders, now);
      const orderId = `ord-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
      const phoneNormalized = normalizeKenyanPhone(form.customerPhone);
      const plus254Phone = formatKenyanPhonePlus254(form.customerPhone);

      const orderItems: OrderItem[] = cart.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        meat: item.productName,
        category: item.category,
        cut: item.cutType || item.category,
        pricePerKg: 0,
        weightKg: roundWeightKg(item.weightKg),
        kg: roundWeightKg(item.weightKg),
        subtotalKes: 0,
        prepNotes: item.prepNotes.trim().slice(0, 160),
      }));

      const totalKg = calculateOrderTotalWeightKg(orderItems);
      const dateKey = formatDateKey(now);

      const baseOrder: Order = {
        id: orderId,
        orderNumber: fallbackNumber,
        source: 'cart',
        clientType: form.clientType,
        createdAt: now.toISOString(),
        dateKey,
        deliveredAt: null,
        customerName: form.customerName.trim().slice(0, 100),
        customerPhone: plus254Phone,
        phone: plus254Phone,
        customerPhoneNormalized: phoneNormalized,
        deliveryZone: form.deliveryZone.trim().slice(0, 100),
        county: form.deliveryZone.trim().slice(0, 100),
        deliveryAddress: form.deliveryAddress.trim().slice(0, 200),
        area: form.deliveryAddress.trim().slice(0, 200),
        deliveryInstructions: form.deliveryInstructions.trim().slice(0, 240),
        deliveryDate: form.deliveryDate.trim().slice(0, 32),
        deliverySlot: form.deliverySlot,
        channel: form.channel,
        items: orderItems,
        totalKg,
        orderNotes: '',
        notes: '',
        adminNotes: '',
        status: 'New',
        stockDeducted: false,
      };

      setProducts((prev) => deductStockForItems(prev, orderItems));
      setCart([]);

      const committed = await commitOrderTransaction(orderId, now, baseOrder);
      recordOrderSubmittedTimestamp(now.getTime());
      return committed;
    },
    [cart, combinedOrders, commitOrderTransaction]
  );

  // Save "Who We Serve" inquiry as a New order in Firestore
  const submitClientInquiryOrder = useCallback(
    async (input: ClientOrderInquiryInput): Promise<Order> => {
      const now = new Date();
      const fallbackNumber = generateOrderNumber(combinedOrders, now);
      const orderId = `inq-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
      const phoneNormalized = normalizeKenyanPhone(input.phone);
      const plus254Phone = formatKenyanPhonePlus254(input.phone);

      const hasExplicitCategories = input.categories.length > 0;
      const categoriesToLog: MeatCategory[] = hasExplicitCategories
        ? input.categories
        : ['Beef'];

      const inquiryItems: OrderItem[] = categoriesToLog.map((cat) => ({
        productId: hasExplicitCategories ? `category-${cat.toLowerCase()}` : 'category-custom',
        productName: hasExplicitCategories
          ? `${cat} (${input.clientType} selection)`
          : `Custom Cuts (${input.clientType} inquiry)`,
        meat: hasExplicitCategories
          ? `${cat} (${input.clientType} selection)`
          : `Custom Cuts (${input.clientType} inquiry)`,
        category: cat,
        cut: cat,
        pricePerKg: 0,
        weightKg: 1,
        kg: 1,
        subtotalKes: 0,
        prepNotes: 'Exact weight to confirm on call',
      }));

      const totalKg = calculateOrderTotalWeightKg(inquiryItems);
      const dateKey = formatDateKey(now);

      const baseOrder: Order = {
        id: orderId,
        orderNumber: fallbackNumber,
        source: 'inquiry',
        clientType: input.clientType,
        createdAt: now.toISOString(),
        dateKey,
        deliveredAt: null,
        customerName: input.contactName.trim().slice(0, 100),
        customerPhone: plus254Phone,
        phone: plus254Phone,
        customerPhoneNormalized: phoneNormalized,
        deliveryZone: input.deliveryZone.trim().slice(0, 100),
        county: input.deliveryZone.trim().slice(0, 100),
        deliveryAddress: input.locationDetails.trim().slice(0, 200),
        area: input.locationDetails.trim().slice(0, 200),
        deliveryInstructions: '',
        deliveryDate: dateKey,
        deliverySlot: 'ASAP (Confirmed on Call)',
        channel: input.channel,
        items: inquiryItems,
        totalKg,
        orderNotes: input.orderNotes.trim().slice(0, 500),
        notes: input.orderNotes.trim().slice(0, 500),
        adminNotes: '',
        status: 'New',
        stockDeducted: false,
      };

      const committed = await commitOrderTransaction(orderId, now, baseOrder);
      recordOrderSubmittedTimestamp(now.getTime());
      return committed;
    },
    [combinedOrders, commitOrderTransaction]
  );

  // Admin: update order status + append statusHistory + updatedBy
  const updateOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus): Promise<'deducted' | 'restored' | 'none'> => {
      const targetOrder = combinedOrders.find((o) => o.id === orderId);
      if (!targetOrder || !isFirebaseAdmin || !firebaseUser?.uid) return 'none';

      const { updatedOrder, stockAction } = applyOrderStatusTransition(
        products,
        targetOrder,
        nextStatus
      );
      const adminName = firebaseUser.displayName || firebaseUser.email || 'Admin Staff';
      const entry = createStatusHistoryEntry(
        updatedOrder.status,
        firebaseUser.uid,
        adminName,
        new Date().toISOString()
      );
      const nextHistory = appendStatusHistory(targetOrder.statusHistory, entry);

      const applyOptimistic = (list: Order[]) =>
        list.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: updatedOrder.status,
                deliveredAt: nextStatus === 'Delivered' ? new Date().toISOString() : o.deliveredAt,
                updatedAt: new Date().toISOString(),
                updatedBy: firebaseUser.uid,
                statusHistory: nextHistory,
              }
            : o
        );

      setOrders(applyOptimistic);
      setExtraOrders(applyOptimistic);

      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: updatedOrder.status,
          deliveredAt: nextStatus === 'Delivered' ? serverTimestamp() : null,
          statusHistory: nextHistory,
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
        void refreshOrderCounts();
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
        } catch {
          // Maintained in local state
        }
      }

      return stockAction;
    },
    [combinedOrders, firebaseUser, isFirebaseAdmin, products, refreshOrderCounts]
  );

  // Admin: update quantity, location, notes & updatedBy on an order
  const updateOrderDetails = useCallback(
    async (
      orderId: string,
      patch: {
        deliveryAddress?: string;
        deliveryZone?: string;
        deliveryInstructions?: string;
        items?: OrderItem[];
        clientType?: ClientType;
        orderNotes?: string;
      }
    ): Promise<void> => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) return;
      const targetOrder = combinedOrders.find((o) => o.id === orderId);
      if (!targetOrder) return;

      const nextTotalKg = Array.isArray(patch.items)
        ? calculateOrderTotalWeightKg(patch.items)
        : targetOrder.totalKg ?? calculateOrderTotalWeightKg(targetOrder.items);

      const applyOptimistic = (list: Order[]) =>
        list.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            ...(typeof patch.deliveryAddress === 'string'
              ? { deliveryAddress: patch.deliveryAddress, area: patch.deliveryAddress }
              : {}),
            ...(typeof patch.deliveryZone === 'string'
              ? { deliveryZone: patch.deliveryZone, county: patch.deliveryZone }
              : {}),
            ...(typeof patch.deliveryInstructions === 'string'
              ? { deliveryInstructions: patch.deliveryInstructions }
              : {}),
            ...(typeof patch.orderNotes === 'string'
              ? { orderNotes: patch.orderNotes, notes: patch.orderNotes }
              : {}),
            ...(Array.isArray(patch.items) ? { items: patch.items, totalKg: nextTotalKg } : {}),
            ...(patch.clientType ? { clientType: patch.clientType } : {}),
            updatedAt: new Date().toISOString(),
            updatedBy: firebaseUser.uid,
          };
        });

      setOrders(applyOptimistic);
      setExtraOrders(applyOptimistic);

      const updatePayload: Record<string, unknown> = {
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      };
      if (typeof patch.deliveryAddress === 'string') {
        updatePayload.deliveryAddress = patch.deliveryAddress;
        updatePayload.area = patch.deliveryAddress;
      }
      if (typeof patch.deliveryZone === 'string') {
        updatePayload.deliveryZone = patch.deliveryZone;
        updatePayload.county = patch.deliveryZone;
      }
      if (typeof patch.deliveryInstructions === 'string') {
        updatePayload.deliveryInstructions = patch.deliveryInstructions;
      }
      if (typeof patch.orderNotes === 'string') {
        updatePayload.orderNotes = patch.orderNotes;
        updatePayload.notes = patch.orderNotes;
      }
      if (Array.isArray(patch.items)) {
        updatePayload.items = serializeFirestoreOrderItems(patch.items);
        updatePayload.totalKg = nextTotalKg;
      }
      if (patch.clientType) updatePayload.clientType = patch.clientType;

      try {
        await updateDoc(doc(db, 'orders', orderId), updatePayload);
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
        } catch {
          // Maintained in local state
        }
      }
    },
    [combinedOrders, firebaseUser?.uid, isFirebaseAdmin]
  );

  // Admin: load strictly private internal staff notes for an order
  const loadOrderInternalNotes = useCallback(
    async (orderId: string): Promise<OrderInternalNotes | null> => {
      if (!isFirebaseAdmin) return null;
      try {
        const snap = await getDoc(doc(db, 'orders', orderId, 'internal', 'notes'));
        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          const noteObj: OrderInternalNotes = {
            text: String(d.text ?? ''),
            updatedByUid: String(d.updatedByUid ?? ''),
            updatedByName: String(d.updatedByName ?? 'Staff'),
            updatedAtMs:
              d.updatedAt instanceof Timestamp
                ? d.updatedAt.toMillis()
                : Date.now(),
          };
          localNotesCacheRef.current[orderId] = noteObj;
          return noteObj;
        }
        const parentOrder = combinedOrders.find((o) => o.id === orderId);
        if (parentOrder?.adminNotes) {
          return {
            text: parentOrder.adminNotes,
            updatedByUid: parentOrder.updatedBy ?? '',
            updatedByName: 'Admin Staff',
            updatedAtMs: Date.now(),
          };
        }
        return localNotesCacheRef.current[orderId] ?? null;
      } catch {
        return localNotesCacheRef.current[orderId] ?? null;
      }
    },
    [combinedOrders, isFirebaseAdmin]
  );

  // Admin: save private internal notes AND sync adminNotes on /orders/{orderId}
  const saveOrderInternalNotes = useCallback(
    async (orderId: string, text: string): Promise<void> => {
      if (!isFirebaseAdmin || !firebaseUser?.uid) return;
      const cleanText = text.trim().slice(0, 2000);
      const adminName = firebaseUser.displayName || firebaseUser.email || 'Admin Staff';
      const noteObj: OrderInternalNotes = {
        text: cleanText,
        updatedByUid: firebaseUser.uid,
        updatedByName: adminName,
        updatedAtMs: Date.now(),
      };
      localNotesCacheRef.current[orderId] = noteObj;

      const applyNotes = (list: Order[]) =>
        list.map((o) =>
          o.id === orderId ? { ...o, adminNotes: cleanText, updatedBy: firebaseUser.uid } : o
        );
      setOrders(applyNotes);
      setExtraOrders(applyNotes);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', orderId, 'internal', 'notes'), {
          text: cleanText,
          updatedByUid: firebaseUser.uid,
          updatedByName: adminName,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'orders', orderId), {
          adminNotes: cleanText,
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}/internal/notes`);
        } catch {
          // Cached in localNotesCacheRef
        }
      }
    },
    [firebaseUser, isFirebaseAdmin]
  );

  // Admin: Products CRUD + batch reset
  const addProduct = useCallback(
    async (input: ProductFormInput): Promise<void> => {
      if (!isFirebaseAdmin) return;
      const productId = input.id?.trim() || sanitizeProductId(input.name);
      const cuts = input.cuts.map((c) => c.trim()).filter(Boolean).slice(0, 20);
      const primaryCut = cuts[0] || 'Standard Cut';

      await setDoc(doc(db, 'products', productId), {
        id: productId,
        name: input.name.trim().slice(0, 100),
        category: input.category,
        cutType: primaryCut.slice(0, 40),
        cuts: cuts.length > 0 ? cuts : [primaryCut],
        description: input.description.trim().slice(0, 280),
        imageUrl: input.imageUrl.trim().slice(0, 500),
        imageKey: input.imageKey,
        visible: input.visible,
        isVisible: input.visible,
        availableToday: input.availableToday,
        isAvailableToday: input.availableToday,
        isOutOfStock: false,
        sortOrder: products.length + 1,
        updatedAt: serverTimestamp(),
      });
    },
    [isFirebaseAdmin, products.length]
  );

  const updateProduct = useCallback(
    async (productId: string, input: ProductFormInput): Promise<void> => {
      if (!isFirebaseAdmin) return;
      const cuts = input.cuts.map((c) => c.trim()).filter(Boolean).slice(0, 20);
      const primaryCut = cuts[0] || 'Standard Cut';

      await updateDoc(doc(db, 'products', productId), {
        name: input.name.trim().slice(0, 100),
        category: input.category,
        cutType: primaryCut.slice(0, 40),
        cuts: cuts.length > 0 ? cuts : [primaryCut],
        description: input.description.trim().slice(0, 280),
        imageUrl: input.imageUrl.trim().slice(0, 500),
        imageKey: input.imageKey,
        visible: input.visible,
        isVisible: input.visible,
        availableToday: input.availableToday,
        isAvailableToday: input.availableToday,
        updatedAt: serverTimestamp(),
      });
    },
    [isFirebaseAdmin]
  );

  const deleteProduct = useCallback(
    async (productId: string): Promise<void> => {
      if (!isFirebaseAdmin) return;
      await deleteDoc(doc(db, 'products', productId));
    },
    [isFirebaseAdmin]
  );

  const updateProductAvailability = useCallback(
    async (productId: string, availableToday: boolean): Promise<void> => {
      if (!isFirebaseAdmin) return;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, availableToday, isAvailableToday: availableToday }
            : p
        )
      );
      try {
        await updateDoc(doc(db, 'products', productId), {
          availableToday,
          isAvailableToday: availableToday,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
        } catch {
          // Maintained in local state
        }
      }
    },
    [isFirebaseAdmin]
  );

  const updateProductVisibility = useCallback(
    async (productId: string, visible: boolean): Promise<void> => {
      if (!isFirebaseAdmin) return;
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, visible, isVisible: visible } : p))
      );
      try {
        await updateDoc(doc(db, 'products', productId), {
          visible,
          isVisible: visible,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
        } catch {
          // Maintained in local state
        }
      }
    },
    [isFirebaseAdmin]
  );

  const resetAllProductsAvailability = useCallback(async (): Promise<void> => {
    if (!isFirebaseAdmin || products.length === 0) return;
    setProducts((prev) =>
      prev.map((p) => ({ ...p, availableToday: true, isAvailableToday: true }))
    );
    try {
      const chunkSize = 450;
      for (let i = 0; i < products.length; i += chunkSize) {
        const chunk = products.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((prod) => {
          batch.update(doc(db, 'products', prod.id), {
            availableToday: true,
            isAvailableToday: true,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      } catch {
        // Maintained in local state
      }
    }
  }, [isFirebaseAdmin, products]);

  const syncCatalogToCloud = useCallback(async () => {
    // Kept as no-op compatibility hook; no hardcoded demo products exist
  }, []);

  return {
    products,
    orders: combinedOrders,
    orderCounts,
    hasMoreOrders,
    loadingMoreOrders,
    newlyAddedOrdersEvent,
    modifiedOrdersEvent,
    customers,
    customersLoading,
    hasMoreCustomers,
    loadingMoreCustomers,
    adminSettings,
    cart,
    firebaseUser,
    authReady,
    isFirebaseAdmin,
    adminCheckLoading,
    cloudConnected,
    ordersLiveConnected,
    isBrowserOnline,
    ordersLoading,
    ordersError,
    productsLoading,
    productsError,
    setActiveOrderFilters,
    loadMoreOrders,
    refreshOrderCounts,
    fetchOrdersByDateRange,
    fetchOrdersForCsvExport,
    loadMoreCustomers,
    fetchCustomerOrders,
    saveAdminSettings,
    addToCart,
    updateCartItemWeight,
    removeFromCart,
    clearCart,
    placeOrder,
    submitClientInquiryOrder,
    updateOrderStatus,
    updateOrderDetails,
    loadOrderInternalNotes,
    saveOrderInternalNotes,
    syncCatalogToCloud,
    addProduct,
    updateProduct,
    deleteProduct,
    updateProductAvailability,
    updateProductVisibility,
    resetAllProductsAvailability,
  };
}
