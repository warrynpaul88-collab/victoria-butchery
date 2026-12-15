import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  applyOrderStatusTransition,
  calculateCartTotals,
  calculateItemSubtotal,
  deductStockForItems,
  generateOrderNumber,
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
import { INITIAL_PRODUCTS } from '../lib/seedData';
import type {
  CartItem,
  CheckoutFormInput,
  ClientOrderInquiryInput,
  ClientType,
  MeatCategory,
  Order,
  OrderItem,
  OrderInternalNotes,
  OrderSource,
  OrderStatus,
  Product,
} from '../types';

const STORAGE_KEYS = {
  products: 'vbl.inventory.v2',
  cart: 'vbl.cart.v1',
} as const;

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

function mapProductDoc(id: string, d: Record<string, unknown>, fallbackIndex: number): Product {
  return {
    id,
    name: String(d.name ?? ''),
    category: (d.category as MeatCategory) ?? 'Beef',
    cutType: String(d.cutType ?? 'Cut'),
    description: String(d.description ?? ''),
    pricePerKg: Number(d.pricePerKg ?? 0),
    stockKg: roundWeightKg(Number(d.stockKg ?? 25)),
    lowStockThresholdKg: Number(d.lowStockThresholdKg ?? 10),
    isOutOfStock: Boolean(d.isOutOfStock),
    isVisible: d.isVisible === undefined ? true : Boolean(d.isVisible),
    isAvailableToday: d.isAvailableToday === undefined ? true : Boolean(d.isAvailableToday),
    sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : fallbackIndex,
    imageKey: (d.imageKey as Product['imageKey']) ?? 'beef',
    popular: Boolean(d.popular),
  };
}

function mapOrderDoc(id: string, d: Record<string, unknown>): Order {
  const rawPhone = String(d.customerPhone ?? '');
  const normalizedPhone =
    typeof d.customerPhoneNormalized === 'string' && d.customerPhoneNormalized.length >= 12
      ? d.customerPhoneNormalized
      : normalizeKenyanPhone(rawPhone);
  const rawClientType = String(d.clientType ?? 'Household');
  const clientType: ClientType =
    rawClientType === 'Hotel' || rawClientType === 'Supermarket'
      ? rawClientType
      : 'Household';
  const source: OrderSource = d.source === 'inquiry' ? 'inquiry' : 'cart';

  return {
    id,
    orderNumber: String(d.orderNumber ?? id),
    source,
    clientType,
    createdAt:
      timestampToIso(d.serverCreatedAt) ??
      (typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString()),
    deliveredAt: timestampToIso(d.deliveredAt),
    customerName: String(d.customerName ?? ''),
    customerPhone: rawPhone,
    customerPhoneNormalized: normalizedPhone,
    deliveryZone: String(d.deliveryZone ?? ''),
    deliveryAddress: String(d.deliveryAddress ?? ''),
    deliveryInstructions: String(d.deliveryInstructions ?? ''),
    deliveryDate: String(d.deliveryDate ?? ''),
    deliverySlot: (d.deliverySlot as Order['deliverySlot']) ?? 'ASAP (Confirmed on Call)',
    channel: (d.channel as Order['channel']) ?? 'whatsapp',
    items: Array.isArray(d.items) ? (d.items as OrderItem[]) : [],
    orderNotes: String(d.orderNotes ?? ''),
    subtotalKes: Number(d.subtotalKes ?? 0),
    deliveryFeeKes: Number(d.deliveryFeeKes ?? 0),
    totalKes: Number(d.totalKes ?? 0),
    status: normalizeOrderStatus(d.status),
    stockDeducted: Boolean(d.stockDeducted),
  };
}

export function useButcheryStore() {
  const [products, setProducts] = useState<Product[]>(() =>
    readStorage<Product[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS)
  );
  const [orders, setOrders] = useState<Order[]>([]);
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
  const localNotesCacheRef = useRef<Record<string, OrderInternalNotes>>({});

  // Track browser online/offline state for real-time admin telemetry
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

  // Persist local cache whenever state updates
  useEffect(() => {
    writeStorage(STORAGE_KEYS.products, products);
  }, [products]);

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

  // Subscribe to Firestore products (all products for approved admins, visible-only for public shoppers)
  useEffect(() => {
    if (!authReady) return;
    setProductsLoading(true);
    setProductsError(null);
    const path = 'products';
    const q = isFirebaseAdmin
      ? query(collection(db, path), limit(80))
      : query(
          collection(db, path),
          where('isVisible', '==', true),
          limit(60)
        );

    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        setCloudConnected(!snapshot.metadata.fromCache && isBrowserOnline);
        setProductsLoading(false);
        if (!snapshot.empty) {
          const remoteProducts: Product[] = snapshot.docs
            .map((snap, idx) =>
              mapProductDoc(snap.id, snap.data() as Record<string, unknown>, idx)
            )
            .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
          setProducts(remoteProducts);
        }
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
  }, [authReady, isFirebaseAdmin, isBrowserOnline]);

  // Subscribe to Firestore orders ONLY when authenticated as an approved non-anonymous Admin
  useEffect(() => {
    if (!authReady || !isFirebaseAdmin) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError(null);
      setOrdersLiveConnected(false);
      return;
    }
    setOrdersLoading(true);
    setOrdersError(null);
    const path = 'orders';
    const q = query(collection(db, path), orderBy('serverCreatedAt', 'desc'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        setOrdersLoading(false);
        setOrdersError(null);
        setOrdersLiveConnected(isBrowserOnline && !snapshot.metadata.fromCache);
        const remoteOrders: Order[] = snapshot.docs.map((snap) =>
          mapOrderDoc(snap.id, snap.data() as Record<string, unknown>)
        );
        setOrders(remoteOrders);
      },
      (error) => {
        setOrdersLoading(false);
        setOrdersLiveConnected(false);
        setOrdersError('Live order updates paused. Check your internet connection or admin permissions.');
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Handled safely
        }
      }
    );
    return unsubscribe;
  }, [authReady, isFirebaseAdmin, isBrowserOnline]);

  // Cart operations
  const addToCart = useCallback(
    (product: Product, weightKg: number, prepNotes: string) => {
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
            pricePerKg: product.pricePerKg,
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
            pricePerKg: product.pricePerKg,
            weightKg: cleanWeight,
            prepNotes: cleanNotes,
          },
        ];
      });
    },
    []
  );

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

  // Place customer cart order: generates slip and logs New order to Firestore
  const placeOrder = useCallback(
    async (form: CheckoutFormInput): Promise<Order> => {
      const now = new Date();
      const orderNumber = generateOrderNumber(orders, now);
      const orderId = `ord-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
      const totals = calculateCartTotals(cart);
      const phoneNormalized = normalizeKenyanPhone(form.customerPhone);

      const orderItems: OrderItem[] = cart.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        category: item.category,
        pricePerKg: 0,
        weightKg: roundWeightKg(item.weightKg),
        subtotalKes: calculateItemSubtotal(0, item.weightKg),
        prepNotes: item.prepNotes.trim().slice(0, 160),
      }));

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        source: 'cart',
        clientType: form.clientType,
        createdAt: now.toISOString(),
        deliveredAt: null,
        customerName: form.customerName.trim().slice(0, 100),
        customerPhone: form.customerPhone.trim().slice(0, 24),
        customerPhoneNormalized: phoneNormalized,
        deliveryZone: form.deliveryZone.trim().slice(0, 100),
        deliveryAddress: form.deliveryAddress.trim().slice(0, 200),
        deliveryInstructions: form.deliveryInstructions.trim().slice(0, 240),
        deliveryDate: form.deliveryDate.trim().slice(0, 32),
        deliverySlot: form.deliverySlot,
        channel: form.channel,
        items: orderItems,
        orderNotes: '',
        subtotalKes: totals.subtotalKes,
        deliveryFeeKes: totals.deliveryFeeKes,
        totalKes: totals.totalKes,
        status: 'New',
        stockDeducted: false,
      };

      const updatedProducts = deductStockForItems(products, orderItems);
      setProducts(updatedProducts);
      setCart([]);

      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: newOrder.id,
          orderNumber: newOrder.orderNumber,
          source: newOrder.source,
          clientType: newOrder.clientType,
          createdAt: newOrder.createdAt,
          serverCreatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          deliveredAt: null,
          customerName: newOrder.customerName,
          customerPhone: newOrder.customerPhone,
          customerPhoneNormalized: newOrder.customerPhoneNormalized,
          deliveryZone: newOrder.deliveryZone,
          deliveryAddress: newOrder.deliveryAddress,
          deliveryInstructions: newOrder.deliveryInstructions,
          deliveryDate: newOrder.deliveryDate,
          deliverySlot: newOrder.deliverySlot,
          channel: newOrder.channel,
          items: newOrder.items,
          orderNotes: newOrder.orderNotes,
          status: 'New',
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
        } catch {
          // Local order slip still succeeds without disrupting checkout
        }
      }

      recordOrderSubmittedTimestamp(now.getTime());

      return newOrder;
    },
    [cart, orders, products]
  );

  // Save "Who We Serve" form inquiry as a New order in Firestore so admins see every request
  const submitClientInquiryOrder = useCallback(
    async (input: ClientOrderInquiryInput): Promise<Order> => {
      const now = new Date();
      const orderNumber = generateOrderNumber(orders, now);
      const orderId = `inq-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
      const phoneNormalized = normalizeKenyanPhone(input.phone);

      const hasExplicitCategories = input.categories.length > 0;
      const categoriesToLog: MeatCategory[] = hasExplicitCategories
        ? input.categories
        : ['Beef'];

      const inquiryItems: OrderItem[] = categoriesToLog.map((cat) => ({
        productId: hasExplicitCategories ? `category-${cat.toLowerCase()}` : 'category-custom',
        productName: hasExplicitCategories
          ? `${cat} (${input.clientType} selection)`
          : `Custom Cuts (${input.clientType} inquiry)`,
        category: cat,
        pricePerKg: 0,
        weightKg: 1,
        subtotalKes: 0,
        prepNotes: 'Exact weight to confirm on call',
      }));

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        source: 'inquiry',
        clientType: input.clientType,
        createdAt: now.toISOString(),
        deliveredAt: null,
        customerName: input.contactName.trim().slice(0, 100),
        customerPhone: input.phone.trim().slice(0, 24),
        customerPhoneNormalized: phoneNormalized,
        deliveryZone: input.deliveryZone.trim().slice(0, 100),
        deliveryAddress: input.locationDetails.trim().slice(0, 200),
        deliveryInstructions: '',
        deliveryDate: now.toISOString().slice(0, 10),
        deliverySlot: 'ASAP (Confirmed on Call)',
        channel: input.channel,
        items: inquiryItems,
        orderNotes: input.orderNotes.trim().slice(0, 500),
        subtotalKes: 0,
        deliveryFeeKes: 0,
        totalKes: 0,
        status: 'New',
        stockDeducted: false,
      };

      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: newOrder.id,
          orderNumber: newOrder.orderNumber,
          source: newOrder.source,
          clientType: newOrder.clientType,
          createdAt: newOrder.createdAt,
          serverCreatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          deliveredAt: null,
          customerName: newOrder.customerName,
          customerPhone: newOrder.customerPhone,
          customerPhoneNormalized: newOrder.customerPhoneNormalized,
          deliveryZone: newOrder.deliveryZone,
          deliveryAddress: newOrder.deliveryAddress,
          deliveryInstructions: newOrder.deliveryInstructions,
          deliveryDate: newOrder.deliveryDate,
          deliverySlot: newOrder.deliverySlot,
          channel: newOrder.channel,
          items: newOrder.items,
          orderNotes: newOrder.orderNotes,
          status: 'New',
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
        } catch {
          // Non-blocking so WhatsApp/Email handoff still completes
        }
      }

      recordOrderSubmittedTimestamp(now.getTime());

      return newOrder;
    },
    [orders]
  );

  // Admin: update order status
  const updateOrderStatus = useCallback(
    async (orderId: string, nextStatus: OrderStatus): Promise<'deducted' | 'restored' | 'none'> => {
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder || !isFirebaseAdmin) return 'none';

      const { updatedOrder, stockAction } = applyOrderStatusTransition(
        products,
        targetOrder,
        nextStatus
      );

      // Optimistic update
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: updatedOrder.status,
                deliveredAt: nextStatus === 'Delivered' ? new Date().toISOString() : o.deliveredAt,
              }
            : o
        )
      );

      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: updatedOrder.status,
          deliveredAt: nextStatus === 'Delivered' ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
        } catch {
          // Maintained in local state
        }
      }

      return stockAction;
    },
    [isFirebaseAdmin, orders, products]
  );

  // Admin: update delivery address, instructions, items or clientType on an order
  const updateOrderDetails = useCallback(
    async (
      orderId: string,
      patch: {
        deliveryAddress?: string;
        deliveryZone?: string;
        deliveryInstructions?: string;
        items?: OrderItem[];
        clientType?: ClientType;
      }
    ): Promise<void> => {
      if (!isFirebaseAdmin) return;
      const targetOrder = orders.find((o) => o.id === orderId);
      if (!targetOrder) return;

      // Optimistic update
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            ...(typeof patch.deliveryAddress === 'string' ? { deliveryAddress: patch.deliveryAddress } : {}),
            ...(typeof patch.deliveryZone === 'string' ? { deliveryZone: patch.deliveryZone } : {}),
            ...(typeof patch.deliveryInstructions === 'string' ? { deliveryInstructions: patch.deliveryInstructions } : {}),
            ...(Array.isArray(patch.items) ? { items: patch.items } : {}),
            ...(patch.clientType ? { clientType: patch.clientType } : {}),
          };
        })
      );

      const updatePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (typeof patch.deliveryAddress === 'string') updatePayload.deliveryAddress = patch.deliveryAddress;
      if (typeof patch.deliveryZone === 'string') updatePayload.deliveryZone = patch.deliveryZone;
      if (typeof patch.deliveryInstructions === 'string') updatePayload.deliveryInstructions = patch.deliveryInstructions;
      if (Array.isArray(patch.items)) updatePayload.items = patch.items;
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
    [isFirebaseAdmin, orders]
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
        return localNotesCacheRef.current[orderId] ?? null;
      } catch {
        return localNotesCacheRef.current[orderId] ?? null;
      }
    },
    [isFirebaseAdmin]
  );

  // Admin: save strictly private internal staff notes for an order
  const saveOrderInternalNotes = useCallback(
    async (orderId: string, text: string): Promise<void> => {
      if (!isFirebaseAdmin) return;
      const cleanText = text.trim().slice(0, 2000);
      const noteObj: OrderInternalNotes = {
        text: cleanText,
        updatedByUid: firebaseUser?.uid ?? 'admin-staff',
        updatedByName: firebaseUser?.displayName || firebaseUser?.email || 'Admin Staff',
        updatedAtMs: Date.now(),
      };
      localNotesCacheRef.current[orderId] = noteObj;

      try {
        if (!firebaseUser?.uid) return;
        await setDoc(doc(db, 'orders', orderId, 'internal', 'notes'), {
          text: cleanText,
          updatedByUid: firebaseUser.uid,
          updatedByName: firebaseUser.displayName || firebaseUser.email || 'Admin Staff',
          updatedAt: serverTimestamp(),
        });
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

  // Admin: seed or sync catalog products to Firestore
  const syncCatalogToCloud = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    try {
      const batch = writeBatch(db);
      for (let i = 0; i < products.length; i += 1) {
        const prod = products[i];
        batch.set(doc(db, 'products', prod.id), {
          id: prod.id,
          name: prod.name,
          category: prod.category,
          cutType: prod.cutType,
          description: prod.description,
          imageKey: prod.imageKey,
          isVisible: prod.isVisible !== false,
          isOutOfStock: Boolean(prod.isOutOfStock),
          popular: Boolean(prod.popular),
          sortOrder: prod.sortOrder ?? i + 1,
          stockKg: prod.stockKg,
          lowStockThresholdKg: prod.lowStockThresholdKg,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  }, [isFirebaseAdmin, products]);

  const updateProductAvailability = useCallback(
    async (productId: string, isAvailableToday: boolean): Promise<void> => {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, isAvailableToday } : p))
      );
      try {
        await updateDoc(doc(db, 'products', productId), {
          isAvailableToday,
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
    []
  );

  const resetAllProductsAvailability = useCallback(async (): Promise<void> => {
    setProducts((prev) => prev.map((p) => ({ ...p, isAvailableToday: true })));
    try {
      const batch = writeBatch(db);
      products.forEach((prod) => {
        batch.update(doc(db, 'products', prod.id), {
          isAvailableToday: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      } catch {
        // Maintained in local state
      }
    }
  }, [products]);

  return {
    products,
    orders,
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
    updateProductAvailability,
    resetAllProductsAvailability,
  };
}
