import type {
  CartItem,
  CheckoutFormInput,
  ClientOrderInquiryInput,
  ClientOrderValidationErrors,
  ClientType,
  DailySalesSummary,
  MeatCategory,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  StockStatus,
  ValidationErrors,
} from '../types';

export const BUSINESS_INFO = {
  name: 'Victoria Butcheries Limited',
  shortName: 'Victoria Butcheries',
  tagline: 'Quality Meat, Freshness and Excellence You Can Trust',
  email: 'victoriabutcherieslimited@gmail.com',
  primaryPhoneDisplay: '0719 888 245',
  secondaryPhoneDisplay: '0115 593 115',
  primaryPhoneRaw: '0719888245',
  secondaryPhoneRaw: '0115593115',
  primaryWhatsApp: '254719888245',
  secondaryWhatsApp: '254115593115',
  currency: 'KES',
  freeDeliveryThresholdKes: 3500,
  standardDeliveryFeeKes: 250,
  defaultLowStockThresholdKg: 10,
} as const;

export const MEAT_CATEGORIES: MeatCategory[] = ['Beef', 'Goat', 'Chicken', 'Pork'];

export const PRESET_WEIGHTS_KG = [0.5, 1, 2, 5] as const;

export const DELIVERY_ZONES = [
  'Nairobi & Metropolitan',
  'Kiambu, Thika & Central Kenya',
  'Nakuru, Naivasha & Rift Valley',
  'Mombasa, Kilifi & Coast',
  'Kisumu & Western Kenya',
  'Eldoret & North Rift',
  'Machakos, Kitengela & Eastern',
  'Nyeri, Nanyuki & Mt. Kenya',
  'Other Town in Kenya (Confirm on Call)',
] as const;

export const DELIVERY_SLOTS = [
  'ASAP (Confirmed on Call)',
  'Morning (8:00 AM – 11:00 AM)',
  'Afternoon (12:00 PM – 4:00 PM)',
  'Evening (4:00 PM – 7:00 PM)',
] as const;

export const ORDER_STATUS_WORKFLOW: OrderStatus[] = [
  'New',
  'Called',
  'Confirmed',
  'Delivered',
  'Cancelled',
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    dotClass: string;
  }
> = {
  New: {
    label: 'New',
    textClass: 'text-[#1D4ED8] dark:text-[#93C5FD]',
    bgClass: 'bg-[#EFF6FF] dark:bg-[#1E3A8A]/35',
    borderClass: 'border-[#BFDBFE] dark:border-[#3B82F6]/45',
    dotClass: 'bg-[#2563EB] dark:bg-[#60A5FA]',
  },
  Called: {
    label: 'Called',
    textClass: 'text-[#B45309] dark:text-[#FCD34D]',
    bgClass: 'bg-[#FFFBEB] dark:bg-[#78350F]/35',
    borderClass: 'border-[#FDE68A] dark:border-[#F59E0B]/45',
    dotClass: 'bg-[#D97706] dark:bg-[#FBBF24]',
  },
  Confirmed: {
    label: 'Confirmed',
    textClass: 'text-[#6D28D9] dark:text-[#C4B5FD]',
    bgClass: 'bg-[#F5F3FF] dark:bg-[#4C1D95]/35',
    borderClass: 'border-[#DDD6FE] dark:border-[#8B5CF6]/45',
    dotClass: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
  },
  Delivered: {
    label: 'Delivered',
    textClass: 'text-[#15803D] dark:text-[#86EFAC]',
    bgClass: 'bg-[#F0FDF4] dark:bg-[#14532D]/35',
    borderClass: 'border-[#BBF7D0] dark:border-[#22C55E]/45',
    dotClass: 'bg-[#16A34A] dark:bg-[#4ADE80]',
  },
  Cancelled: {
    label: 'Cancelled',
    textClass: 'text-[#525252] dark:text-[#D4D4D8]',
    bgClass: 'bg-[#F5F5F4] dark:bg-[#27272A]',
    borderClass: 'border-[#E7E5E4] dark:border-[#3F3F46]',
    dotClass: 'bg-[#737373] dark:bg-[#A1A1AA]',
  },
};

/**
 * Safely maps both current and legacy order status strings into the canonical 5-state workflow.
 */
export function normalizeOrderStatus(raw: unknown): OrderStatus {
  const value = String(raw ?? '').trim();
  switch (value) {
    case 'New':
    case 'Pending':
      return 'New';
    case 'Called':
      return 'Called';
    case 'Confirmed':
    case 'Confirmed & Cutting':
    case 'Out for Delivery':
      return 'Confirmed';
    case 'Delivered':
    case 'Completed':
      return 'Delivered';
    case 'Cancelled':
      return 'Cancelled';
    default:
      return 'New';
  }
}

/**
 * Normalizes any valid Kenyan phone input (07..., 01..., +254..., 254...) to canonical 254XXXXXXXXX digits.
 */
export function normalizeKenyanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return `254${digits.slice(1, 10)}`;
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length >= 9) {
    return `254${digits.slice(0, 9)}`;
  }
  return digits;
}

/**
 * Formats any valid Kenyan phone input into canonical +254XXXXXXXXX display format.
 */
export function formatKenyanPhonePlus254(phone: string): string {
  const normalized = normalizeKenyanPhone(phone);
  if (/^254[17]\d{8}$/.test(normalized)) {
    return `+${normalized}`;
  }
  const trimmed = phone.trim();
  return trimmed || '+254700000000';
}

export function formatDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const parsed = typeof input === 'string' ? new Date(input) : input;
  const safe = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const year = safe.getFullYear();
  const month = String(safe.getMonth() + 1).padStart(2, '0');
  const day = String(safe.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeClientType(raw: unknown): ClientType {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'hotel') return 'Hotel';
  if (val === 'supermarket') return 'Supermarket';
  return 'Household';
}

export function formatOrderNumberFromSeq(year: number, seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `VBL-${year}-${String(safeSeq).padStart(3, '0')}`;
}

export function roundWeightKg(weight: number): number {
  if (!Number.isFinite(weight) || weight < 0) return 0;
  return Math.round(weight * 100) / 100;
}

export function calculateItemSubtotal(pricePerKg: number, weightKg: number): number {
  if (!Number.isFinite(pricePerKg) || !Number.isFinite(weightKg) || pricePerKg < 0 || weightKg <= 0) {
    return 0;
  }
  return Math.round(pricePerKg * weightKg);
}

export function formatKes(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `KES ${safe.toLocaleString('en-KE')}`;
}

export function formatKg(weightKg: number): string {
  const safe = roundWeightKg(weightKg);
  return `${safe % 1 === 0 ? safe.toFixed(1) : safe.toFixed(2).replace(/0$/, '')} kg`;
}

export function getVisibleProducts(products: Product[]): Product[] {
  return [...products]
    .filter((product) => product.visible !== false && product.isVisible !== false)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

export function getProductStockStatus(product: Pick<Product, 'stockKg' | 'lowStockThresholdKg' | 'isOutOfStock'>): StockStatus {
  if (product.isOutOfStock || product.stockKg <= 0) {
    return 'Out of Stock';
  }
  const threshold = product.lowStockThresholdKg > 0 ? product.lowStockThresholdKg : BUSINESS_INFO.defaultLowStockThresholdKg;
  if (product.stockKg < threshold) {
    return 'Low Stock';
  }
  return 'In Stock';
}

export function getCategoryStockTotals(products: Product[]): Record<MeatCategory, number> {
  const totals: Record<MeatCategory, number> = {
    Beef: 0,
    Goat: 0,
    Chicken: 0,
    Pork: 0,
  };
  for (const product of products) {
    if (product.isVisible !== false && !product.isOutOfStock && product.stockKg > 0) {
      totals[product.category] = roundWeightKg(totals[product.category] + product.stockKg);
    }
  }
  return totals;
}

export function getLowStockCategories(
  products: Product[],
  thresholdKg: number = BUSINESS_INFO.defaultLowStockThresholdKg
): { category: MeatCategory; totalKg: number }[] {
  const totals = getCategoryStockTotals(products);
  return MEAT_CATEGORIES
    .map((category) => ({ category, totalKg: totals[category] }))
    .filter((entry) => entry.totalKg < thresholdKg);
}

export function canOrderWeight(
  product: Pick<Product, 'stockKg' | 'isOutOfStock' | 'isAvailableToday' | 'availableToday'>,
  requestedWeightKg: number,
  alreadyInCartKg: number = 0
): { allowed: boolean; reason?: string } {
  if (product.availableToday === false || product.isAvailableToday === false) {
    return { allowed: false, reason: 'Sold out today.' };
  }
  if (product.isOutOfStock || product.stockKg <= 0) {
    return { allowed: false, reason: 'Currently out of stock.' };
  }
  if (!Number.isFinite(requestedWeightKg) || requestedWeightKg <= 0) {
    return { allowed: false, reason: 'Enter a valid weight above 0 kg.' };
  }
  if (requestedWeightKg < 0.25) {
    return { allowed: false, reason: 'Minimum order weight is 0.25 kg.' };
  }
  const totalRequested = roundWeightKg(requestedWeightKg + alreadyInCartKg);
  if (totalRequested > roundWeightKg(product.stockKg)) {
    const remaining = roundWeightKg(Math.max(0, product.stockKg - alreadyInCartKg));
    return {
      allowed: false,
      reason:
        remaining > 0
          ? `Only ${formatKg(remaining)} more available in stock.`
          : `All available stock (${formatKg(product.stockKg)}) is already in your cart.`,
    };
  }
  return { allowed: true };
}

export function calculateDeliveryFee(subtotalKes: number): number {
  if (subtotalKes <= 0) return 0;
  return subtotalKes >= BUSINESS_INFO.freeDeliveryThresholdKes
    ? 0
    : BUSINESS_INFO.standardDeliveryFeeKes;
}

export function calculateCartTotals(items: CartItem[]): {
  subtotalKes: number;
  deliveryFeeKes: number;
  totalKes: number;
  totalWeightKg: number;
} {
  const subtotalKes = items.reduce(
    (sum, item) => sum + calculateItemSubtotal(item.pricePerKg, item.weightKg),
    0
  );
  const totalWeightKg = roundWeightKg(
    items.reduce((sum, item) => sum + item.weightKg, 0)
  );
  const deliveryFeeKes = calculateDeliveryFee(subtotalKes);
  return {
    subtotalKes,
    deliveryFeeKes,
    totalKes: subtotalKes + deliveryFeeKes,
    totalWeightKg,
  };
}

export function calculateOrderTotalWeightKg(items: Pick<OrderItem, 'weightKg'>[]): number {
  return roundWeightKg(items.reduce((sum, item) => sum + item.weightKg, 0));
}

export function generateOrderNumber(existingOrders: Pick<Order, 'orderNumber'>[], now: Date = new Date()): string {
  const year = now.getFullYear();
  const prefix = `VBL-${year}-`;
  let maxSeq = 0;
  for (const order of existingOrders) {
    if (order.orderNumber.startsWith(prefix)) {
      const num = parseInt(order.orderNumber.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${nextSeq}`;
}

export function validateCheckoutForm(form: CheckoutFormInput): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!form.customerName.trim() || form.customerName.trim().length < 2) {
    errors.customerName = 'Please enter your full name or business name.';
  }
  const cleanedPhone = form.customerPhone.replace(/[\s\-()]/g, '');
  if (!/^(?:\+?254|0)[17]\d{8}$/.test(cleanedPhone)) {
    errors.customerPhone = 'Enter a valid Kenyan phone number (e.g. 0712 345 678 or 0115 593 115).';
  }
  if (!form.deliveryZone.trim()) {
    errors.deliveryZone = 'Select a delivery region.';
  }
  if (!form.deliveryAddress.trim() || form.deliveryAddress.trim().length < 4) {
    errors.deliveryAddress = 'Enter your town, estate, building, or landmark.';
  }
  if (!form.deliveryDate.trim()) {
    errors.deliveryDate = 'Choose a delivery date.';
  }
  return errors;
}

export function deductStockForItems(products: Product[], items: Pick<OrderItem, 'productId' | 'weightKg'>[]): Product[] {
  const weightsByProduct = new Map<string, number>();
  for (const item of items) {
    weightsByProduct.set(
      item.productId,
      roundWeightKg((weightsByProduct.get(item.productId) ?? 0) + item.weightKg)
    );
  }
  return products.map((product) => {
    const deductKg = weightsByProduct.get(product.id);
    if (!deductKg) return product;
    const nextStock = roundWeightKg(Math.max(0, product.stockKg - deductKg));
    return {
      ...product,
      stockKg: nextStock,
      isOutOfStock: nextStock <= 0 ? true : product.isOutOfStock,
    };
  });
}

export function restoreStockForItems(products: Product[], items: Pick<OrderItem, 'productId' | 'weightKg'>[]): Product[] {
  const weightsByProduct = new Map<string, number>();
  for (const item of items) {
    weightsByProduct.set(
      item.productId,
      roundWeightKg((weightsByProduct.get(item.productId) ?? 0) + item.weightKg)
    );
  }
  return products.map((product) => {
    const restoreKg = weightsByProduct.get(product.id);
    if (!restoreKg) return product;
    const nextStock = roundWeightKg(product.stockKg + restoreKg);
    return {
      ...product,
      stockKg: nextStock,
      isOutOfStock: nextStock > 0 ? false : product.isOutOfStock,
    };
  });
}

export function applyOrderStatusTransition(
  products: Product[],
  order: Order,
  nextStatus: OrderStatus
): { updatedOrder: Order; updatedProducts: Product[]; stockAction: 'deducted' | 'restored' | 'none' } {
  if (order.status === nextStatus) {
    return { updatedOrder: order, updatedProducts: products, stockAction: 'none' };
  }

  const deliveredAt =
    nextStatus === 'Delivered'
      ? order.deliveredAt ?? new Date().toISOString()
      : null;

  if (nextStatus === 'Cancelled' && order.stockDeducted) {
    return {
      updatedOrder: { ...order, status: nextStatus, deliveredAt, stockDeducted: false },
      updatedProducts: restoreStockForItems(products, order.items),
      stockAction: 'restored',
    };
  }

  if (nextStatus !== 'Cancelled' && !order.stockDeducted) {
    return {
      updatedOrder: { ...order, status: nextStatus, deliveredAt, stockDeducted: true },
      updatedProducts: deductStockForItems(products, order.items),
      stockAction: 'deducted',
    };
  }

  return {
    updatedOrder: { ...order, status: nextStatus, deliveredAt },
    updatedProducts: products,
    stockAction: 'none',
  };
}

export function calculateDailySalesSummary(orders: Order[], referenceDate: Date = new Date()): DailySalesSummary {
  const todayIso = referenceDate.toISOString().slice(0, 10);
  const kgByCategory: Record<MeatCategory, number> = {
    Beef: 0,
    Goat: 0,
    Chicken: 0,
    Pork: 0,
  };

  let totalOrdersToday = 0;
  let activeOrdersToday = 0;
  let totalRevenueKes = 0;
  let totalKgSold = 0;

  for (const order of orders) {
    const orderDay = order.createdAt.slice(0, 10);
    if (orderDay !== todayIso) continue;
    totalOrdersToday += 1;
    if (order.status === 'Cancelled') continue;
    activeOrdersToday += 1;
    totalRevenueKes += order.totalKes ?? 0;
    for (const item of order.items) {
      totalKgSold = roundWeightKg(totalKgSold + item.weightKg);
      kgByCategory[item.category] = roundWeightKg(kgByCategory[item.category] + item.weightKg);
    }
  }

  return {
    totalOrdersToday,
    activeOrdersToday,
    totalRevenueKes,
    totalKgSold,
    kgByCategory,
  };
}

export function formatOrderSlipText(order: Order): string {
  const totalWeightKg = calculateOrderTotalWeightKg(order.items);
  const lines: string[] = [
    `*${BUSINESS_INFO.name.toUpperCase()}*`,
    BUSINESS_INFO.tagline,
    `--------------------------------`,
    `Order ID: ${order.orderNumber}`,
    `Client Type: ${order.clientType}`,
    `Date: ${new Date(order.createdAt).toLocaleString('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })}`,
    `Status: ${order.status}`,
    ``,
    `*CUSTOMER DETAILS*`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Location: ${order.deliveryZone} — ${order.deliveryAddress}`,
  ];

  if (order.deliveryInstructions.trim()) {
    lines.push(`Drop-off Note: ${order.deliveryInstructions.trim()}`);
  }

  lines.push(
    `Delivery Slot: ${order.deliveryDate} (${order.deliverySlot})`,
    ``,
    `*ORDER ITEMS*`
  );

  for (const item of order.items) {
    lines.push(`• ${item.productName} (${item.category}) — ${formatKg(item.weightKg)}`);
    if (item.prepNotes.trim()) {
      lines.push(`   Prep: ${item.prepNotes.trim()}`);
    }
  }

  if (order.orderNotes.trim()) {
    lines.push(``, `Notes: ${order.orderNotes.trim()}`);
  }

  lines.push(
    ``,
    totalWeightKg > 0
      ? `*TOTAL WEIGHT: ${formatKg(totalWeightKg)}*`
      : `*QUANTITY: To be confirmed on call*`,
    `--------------------------------`,
    `Our team will call to confirm your order and delivery details.`,
    `Dispatch Contacts: ${BUSINESS_INFO.primaryPhoneDisplay} / ${BUSINESS_INFO.secondaryPhoneDisplay}`,
    `Email: ${BUSINESS_INFO.email}`
  );

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(order: Order, whatsappNumber: string = BUSINESS_INFO.primaryWhatsApp): string {
  const text = formatOrderSlipText(order);
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
}

export function buildEmailOrderUrl(order: Order): string {
  const totalWeightKg = calculateOrderTotalWeightKg(order.items);
  const weightSuffix = totalWeightKg > 0 ? ` (${formatKg(totalWeightKg)})` : '';
  const subject = `New Meat Order ${order.orderNumber} — ${order.customerName}${weightSuffix}`;
  const body = formatOrderSlipText(order).replace(/\*/g, '');
  return `mailto:${BUSINESS_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppInquiryUrl(
  message: string = `Hello ${BUSINESS_INFO.name}, I would like to place a fresh meat order.`,
  whatsappNumber: string = BUSINESS_INFO.primaryWhatsApp
): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildBulkOrderWhatsAppUrl(
  whatsappNumber: string = BUSINESS_INFO.primaryWhatsApp
): string {
  const message = `Hello ${BUSINESS_INFO.name}, I would like to inquire about a bulk meat order for a hotel or supermarket.`;
  return buildWhatsAppInquiryUrl(message, whatsappNumber);
}

export function getProductsForCategory(
  products: Product[],
  category: MeatCategory,
  includeHidden: boolean = false
): Product[] {
  return products
    .filter(
      (product) =>
        product.category === category &&
        (includeHidden || (product.visible !== false && product.isVisible !== false))
    )
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

export function getDefaultCutForCategory(
  products: Product[],
  category: MeatCategory
): Product | null {
  const categoryProducts = getProductsForCategory(products, category);
  if (categoryProducts.length === 0) return null;
  const firstInStock = categoryProducts.find(
    (product) => !product.isOutOfStock && product.stockKg > 0
  );
  return firstInStock ?? categoryProducts[0];
}

export const CLIENT_TYPES: ClientType[] = ['Household', 'Hotel', 'Supermarket'];

export function validateClientOrderInquiry(
  input: ClientOrderInquiryInput
): ClientOrderValidationErrors {
  const errors: ClientOrderValidationErrors = {};
  if (!input.contactName.trim() || input.contactName.trim().length < 2) {
    errors.contactName = 'Please enter your name or business name.';
  }
  const cleanedPhone = input.phone.replace(/[\s\-()]/g, '');
  if (!/^(?:\+?254|0)[17]\d{8}$/.test(cleanedPhone)) {
    errors.phone = 'Enter a valid Kenyan phone number (e.g. 0712 345 678 or 0115 593 115).';
  }
  if (!input.deliveryZone.trim()) {
    errors.deliveryZone = 'Select a region in Kenya.';
  }
  if (!input.locationDetails.trim() || input.locationDetails.trim().length < 3) {
    errors.locationDetails = 'Enter your town, estate, or business location.';
  }
  if (!input.orderNotes.trim() || input.orderNotes.trim().length < 5) {
    errors.orderNotes = 'Please share the cuts, quantities, or supply details you need.';
  }
  return errors;
}

export function formatClientOrderInquiryText(input: ClientOrderInquiryInput): string {
  const categoriesLabel =
    input.categories.length > 0 ? input.categories.join(', ') : 'To be confirmed on call';
  return [
    `*${BUSINESS_INFO.name.toUpperCase()}*`,
    BUSINESS_INFO.tagline,
    `Client Type: ${input.clientType}`,
    `--------------------------------`,
    `Name / Business: ${input.contactName.trim()}`,
    `Phone: ${input.phone.trim()}`,
    `Region: ${input.deliveryZone}`,
    `Location: ${input.locationDetails.trim()}`,
    `Meat Selection: ${categoriesLabel}`,
    ``,
    `Order / Supply Details:`,
    input.orderNotes.trim(),
    `--------------------------------`,
    `Dispatch Contacts: ${BUSINESS_INFO.primaryPhoneDisplay} / ${BUSINESS_INFO.secondaryPhoneDisplay}`,
    `Email: ${BUSINESS_INFO.email}`,
  ].join('\n');
}

export function buildClientOrderWhatsAppUrl(
  input: ClientOrderInquiryInput,
  whatsappNumber: string = BUSINESS_INFO.primaryWhatsApp
): string {
  const text = formatClientOrderInquiryText(input);
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
}

export function buildClientOrderEmailUrl(input: ClientOrderInquiryInput): string {
  const subject = `${input.clientType} Order Inquiry — ${input.contactName.trim()}`;
  const body = formatClientOrderInquiryText(input).replace(/\*/g, '');
  return `mailto:${BUSINESS_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export type TabNavAction = 'next' | 'prev' | 'first' | 'last';

export function getNextTabIndex(
  currentIndex: number,
  totalTabs: number,
  action: TabNavAction
): number {
  if (totalTabs <= 0) return 0;
  const safeCurrent = ((currentIndex % totalTabs) + totalTabs) % totalTabs;
  switch (action) {
    case 'next':
      return (safeCurrent + 1) % totalTabs;
    case 'prev':
      return (safeCurrent - 1 + totalTabs) % totalTabs;
    case 'first':
      return 0;
    case 'last':
      return totalTabs - 1;
  }
}

export function resolveHorizontalSwipe(
  deltaX: number,
  deltaY: number,
  thresholdPx: number = 44
): 'next' | 'prev' | null {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return null;
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < thresholdPx) return null;
  // Ignore mostly vertical scroll gestures
  if (absX <= absY * 1.2) return null;
  return deltaX < 0 ? 'next' : 'prev';
}

export const ORDER_COOLDOWN_MS = 60_000;
export const ORDER_COOLDOWN_STORAGE_KEY = 'vbl.lastOrderAtMs.v1';

export function getOrderCooldownRemainingMs(
  lastSubmittedAtMs: number | null,
  nowMs: number = Date.now(),
  cooldownMs: number = ORDER_COOLDOWN_MS
): number {
  if (!lastSubmittedAtMs || !Number.isFinite(lastSubmittedAtMs)) return 0;
  const elapsed = nowMs - lastSubmittedAtMs;
  if (elapsed >= cooldownMs) return 0;
  return Math.max(0, cooldownMs - elapsed);
}

export function readLastOrderSubmittedAtMs(): number | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ORDER_COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function recordOrderSubmittedTimestamp(nowMs: number = Date.now()): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ORDER_COOLDOWN_STORAGE_KEY, String(nowMs));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function isHoneypotTriggered(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

