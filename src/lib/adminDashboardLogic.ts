import {
  calculateOrderTotalWeightKg,
  DELIVERY_ZONES,
  formatDateKey,
  formatKenyanPhonePlus254,
  formatKg,
  normalizeKenyanPhone,
} from './butcheryLogic';
import type {
  ClientType,
  CustomerRecord,
  MeatCategory,
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
} from '../types';

export const ADMIN_INACTIVITY_WARNING_MS = 29 * 60 * 1000;
export const ADMIN_INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

export const ADMIN_NEEDS_ATTENTION_COLLAPSED_KEY = 'vbl.admin.needsAttentionCollapsed.v1';
export const ADMIN_SOUND_MUTED_KEY = 'vbl.admin.soundMuted.v1';

export type AdminOrderStatusFilter = 'All' | 'Urgent' | OrderStatus;

export interface AdminOrderFilterCriteria {
  status: AdminOrderStatusFilter;
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  zone: string;
  clientType: 'All' | ClientType;
}

export interface CustomerDirectoryEntry {
  id: string;
  customerName: string;
  customerPhone: string;
  customerPhoneNormalized: string;
  clientType: ClientType;
  primaryZone: string;
  primaryAddress: string;
  orderCount: number;
  totalWeightKg: number;
  lastOrderAt: string;
  orders: Order[];
}

export interface DailySummaryMetrics {
  countsByStatus: Record<OrderStatus, number>;
  kgByCategory: Record<MeatCategory, number>;
  totalKg: number;
  deliveryGroups: Record<
    string,
    { zone: string; address: string; orders: Order[] }[]
  >;
}

export function buildCustomerDirectWhatsAppUrl(
  phone: string,
  orderNumber?: string,
  customerName?: string
): string {
  const normalized = normalizeKenyanPhone(phone);
  const digits = normalized || phone.replace(/\D/g, '');
  const greetingName = customerName?.trim() ? ` ${customerName.trim()}` : '';
  const orderRef = orderNumber?.trim()
    ? ` regarding your Victoria Butcheries order ${orderNumber.trim()}`
    : ' from Victoria Butcheries Limited';
  const message = `Hello${greetingName}, we are reaching out${orderRef}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getOrderDateKey(isoString: string): string {
  return formatDateKey(isoString);
}

export function createStatusHistoryEntry(
  status: OrderStatus,
  adminUid: string,
  adminName?: string,
  timeIso: string = new Date().toISOString()
): OrderStatusHistoryEntry {
  return {
    status,
    time: timeIso,
    adminUid: adminUid || 'admin',
    ...(adminName ? { adminName: adminName.trim().slice(0, 100) } : {}),
  };
}

export function appendStatusHistory(
  existing: OrderStatusHistoryEntry[] | undefined,
  entry: OrderStatusHistoryEntry,
  maxEntries: number = 30
): OrderStatusHistoryEntry[] {
  const base = Array.isArray(existing) ? [...existing] : [];
  base.push(entry);
  if (base.length <= maxEntries) return base;
  return base.slice(base.length - maxEntries);
}

export function getUrgentAttentionOrders(orders: Order[]): Order[] {
  return [...orders]
    .filter((o) => o.status === 'New' || o.status === 'Called')
    .sort((a, b) => {
      // Prioritize 'New' orders before 'Called', then newest first
      if (a.status !== b.status) {
        return a.status === 'New' ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}

export function formatOrderItemsSummary(order: Pick<Order, 'items'>, maxItems: number = 2): string {
  if (!order.items || order.items.length === 0) return 'Custom cuts (to confirm)';
  const shown = order.items
    .slice(0, maxItems)
    .map((item) => `${item.productName} (${formatKg(item.weightKg)})`);
  const extraCount = order.items.length - maxItems;
  if (extraCount > 0) {
    return `${shown.join(', ')} +${extraCount} more`;
  }
  return shown.join(', ');
}

export function getAvailableOrderZones(orders: Order[]): string[] {
  const seen = new Set<string>(DELIVERY_ZONES);
  for (const order of orders) {
    const z = (order.county || order.deliveryZone).trim();
    if (z) seen.add(z);
  }
  return Array.from(seen);
}

export function hasActiveOrderFilters(criteria: AdminOrderFilterCriteria): boolean {
  return (
    criteria.status !== 'All' ||
    criteria.searchQuery.trim().length > 0 ||
    criteria.dateFrom.trim().length > 0 ||
    criteria.dateTo.trim().length > 0 ||
    (criteria.zone.trim().length > 0 && criteria.zone !== 'All') ||
    criteria.clientType !== 'All'
  );
}

function getPhoneSearchVariants(queryText: string): string[] {
  const digits = queryText.replace(/\D/g, '');
  if (!digits) return [];
  const variants = new Set<string>([digits]);
  if (digits.startsWith('0') && digits.length > 1) {
    variants.add(`254${digits.slice(1)}`);
    variants.add(digits.slice(1));
  } else if (digits.startsWith('254') && digits.length > 3) {
    variants.add(`0${digits.slice(3)}`);
    variants.add(digits.slice(3));
  }
  return Array.from(variants);
}

export function filterAdminOrders(
  orders: Order[],
  criteria: AdminOrderFilterCriteria
): Order[] {
  const q = criteria.searchQuery.toLowerCase().trim();
  const zoneFilter = criteria.zone.trim();
  const hasZone = zoneFilter.length > 0 && zoneFilter !== 'All';

  return orders.filter((order) => {
    if (criteria.status === 'Urgent') {
      if (order.status !== 'New' && order.status !== 'Called') return false;
    } else if (criteria.status !== 'All' && order.status !== criteria.status) {
      return false;
    }

    if (criteria.clientType !== 'All' && order.clientType !== criteria.clientType) {
      return false;
    }

    const county = order.county || order.deliveryZone;
    const area = order.area || order.deliveryAddress;

    if (hasZone) {
      const target = zoneFilter.toLowerCase();
      const matchesZone =
        county.toLowerCase() === target ||
        county.toLowerCase().includes(target) ||
        area.toLowerCase().includes(target);
      if (!matchesZone) return false;
    }

    if (criteria.dateFrom || criteria.dateTo) {
      const orderDay = order.dateKey || getOrderDateKey(order.createdAt);
      if (criteria.dateFrom && orderDay < criteria.dateFrom) return false;
      if (criteria.dateTo && orderDay > criteria.dateTo) return false;
    }

    if (q) {
      const phoneVariants = getPhoneSearchVariants(q);
      const itemsMatch = order.items.some((item) =>
        item.productName.toLowerCase().includes(q)
      );
      const normalizedDigits = order.customerPhoneNormalized || '';
      const rawDigits = order.customerPhone.replace(/\D/g, '');
      const matchesPhone = phoneVariants.some(
        (v) => normalizedDigits.includes(v) || rawDigits.includes(v)
      );
      const matchesQuery =
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        matchesPhone ||
        county.toLowerCase().includes(q) ||
        area.toLowerCase().includes(q) ||
        itemsMatch;
      if (!matchesQuery) return false;
    }

    return true;
  });
}

export function detectNewOrderIds(
  previousKnownOrderIds: Set<string> | null,
  currentOrders: Order[]
): Order[] {
  if (previousKnownOrderIds === null) {
    return [];
  }
  return currentOrders.filter((order) => !previousKnownOrderIds.has(order.id));
}

export function customerRecordToDirectoryEntry(
  record: CustomerRecord,
  orders: Order[] = []
): CustomerDirectoryEntry {
  return {
    id: record.id || record.phoneNormalized,
    customerName: record.name?.trim() || 'Customer',
    customerPhone: record.phone || formatKenyanPhonePlus254(record.phoneNormalized),
    customerPhoneNormalized: record.phoneNormalized,
    clientType: record.clientType || 'Household',
    primaryZone: record.county || 'General Kenya',
    primaryAddress: record.area || '',
    orderCount: Math.max(0, record.orderCount ?? 0),
    totalWeightKg: Math.round((record.totalKg ?? 0) * 100) / 100,
    lastOrderAt: record.lastOrderAt || record.updatedAt || new Date().toISOString(),
    orders,
  };
}

export function buildCustomerDirectory(orders: Order[]): CustomerDirectoryEntry[] {
  const map = new Map<string, CustomerDirectoryEntry>();

  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  for (const order of sortedOrders) {
    const normalized =
      order.customerPhoneNormalized ||
      normalizeKenyanPhone(order.customerPhone) ||
      order.customerPhone.replace(/\D/g, '') ||
      order.customerName.trim().toLowerCase();

    if (!normalized) continue;

    const orderKg =
      typeof order.totalKg === 'number' && order.totalKg > 0
        ? order.totalKg
        : calculateOrderTotalWeightKg(order.items);
    const existing = map.get(normalized);

    if (!existing) {
      map.set(normalized, {
        id: normalized,
        customerName: order.customerName?.trim() || 'Customer',
        customerPhone: formatKenyanPhonePlus254(order.customerPhone),
        customerPhoneNormalized: normalizeKenyanPhone(order.customerPhone),
        clientType: order.clientType,
        primaryZone: order.county || order.deliveryZone,
        primaryAddress: order.area || order.deliveryAddress,
        orderCount: 1,
        totalWeightKg: orderKg,
        lastOrderAt: order.createdAt,
        orders: [order],
      });
    } else {
      if (existing.customerName === 'Customer' && order.customerName?.trim()) {
        existing.customerName = order.customerName.trim();
      }
      existing.orderCount += 1;
      existing.totalWeightKg = Math.round((existing.totalWeightKg + orderKg) * 100) / 100;
      existing.orders.push(order);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime()
  );
}

export function filterCustomerDirectory(
  customers: CustomerDirectoryEntry[],
  searchQuery: string,
  clientTypeFilter: 'All' | ClientType
): CustomerDirectoryEntry[] {
  const q = searchQuery.toLowerCase().trim();
  const phoneVariants = getPhoneSearchVariants(q);

  return customers.filter((customer) => {
    if (clientTypeFilter !== 'All' && customer.clientType !== clientTypeFilter) {
      return false;
    }
    if (!q) return true;
    const rawDigits = customer.customerPhone.replace(/\D/g, '');
    const matchesPhone = phoneVariants.some(
      (v) => customer.customerPhoneNormalized.includes(v) || rawDigits.includes(v)
    );
    return (
      customer.customerName.toLowerCase().includes(q) ||
      customer.customerPhone.toLowerCase().includes(q) ||
      matchesPhone ||
      customer.primaryZone.toLowerCase().includes(q) ||
      customer.primaryAddress.toLowerCase().includes(q)
    );
  });
}

export function buildDailySummaryMetrics(orders: Order[]): DailySummaryMetrics {
  const countsByStatus: Record<OrderStatus, number> = {
    New: 0,
    Called: 0,
    Confirmed: 0,
    Delivered: 0,
    Cancelled: 0,
  };
  const kgByCategory: Record<MeatCategory, number> = {
    Beef: 0,
    Goat: 0,
    Chicken: 0,
    Pork: 0,
  };
  const deliveryGroups: Record<
    string,
    { zone: string; address: string; orders: Order[] }[]
  > = {};

  let totalKg = 0;

  for (const order of orders) {
    if (countsByStatus[order.status] !== undefined) {
      countsByStatus[order.status] += 1;
    }
    if (order.status === 'Cancelled') continue;

    for (const item of order.items) {
      const weight = Number(item.weightKg ?? item.kg ?? 0);
      if (kgByCategory[item.category] !== undefined && Number.isFinite(weight)) {
        kgByCategory[item.category] =
          Math.round((kgByCategory[item.category] + weight) * 100) / 100;
        totalKg = Math.round((totalKg + weight) * 100) / 100;
      }
    }

    const zone = (order.county || order.deliveryZone || 'General Nairobi').trim();
    const area = (order.area || order.deliveryAddress || 'Standard Delivery').trim();
    if (!deliveryGroups[zone]) {
      deliveryGroups[zone] = [];
    }
    let areaBucket = deliveryGroups[zone].find(
      (b) => b.address.toLowerCase() === area.toLowerCase()
    );
    if (!areaBucket) {
      areaBucket = { zone, address: area, orders: [] };
      deliveryGroups[zone].push(areaBucket);
    }
    areaBucket.orders.push(order);
  }

  return {
    countsByStatus,
    kgByCategory,
    totalKg,
    deliveryGroups,
  };
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildOrdersCsv(orders: Order[]): string {
  const headers = [
    'Order Number',
    'Date',
    'Customer Name',
    'Phone',
    'Client Type',
    'County',
    'Area',
    'Items',
    'Total Kg',
    'Notes',
    'Status',
  ];

  const rows = orders.map((order) => {
    const totalKg = calculateOrderTotalWeightKg(order.items);
    const itemsStr = order.items
      .map((i) => `${i.productName} (${formatKg(i.weightKg)})`)
      .join('; ');
    const formattedDate = new Date(order.createdAt).toLocaleString('en-KE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const notesText = [order.notes || order.orderNotes, order.deliveryInstructions]
      .filter((n) => Boolean(n && n.trim()))
      .join(' | ');

    return [
      escapeCsvCell(order.orderNumber),
      escapeCsvCell(formattedDate),
      escapeCsvCell(order.customerName),
      escapeCsvCell(formatKenyanPhonePlus254(order.customerPhone)),
      escapeCsvCell(order.clientType),
      escapeCsvCell(order.county || order.deliveryZone),
      escapeCsvCell(order.area || order.deliveryAddress),
      escapeCsvCell(itemsStr),
      escapeCsvCell(totalKg.toFixed(2)),
      escapeCsvCell(notesText),
      escapeCsvCell(order.status),
    ].join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function readNeedsAttentionCollapsed(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ADMIN_NEEDS_ATTENTION_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeNeedsAttentionCollapsed(collapsed: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADMIN_NEEDS_ATTENTION_COLLAPSED_KEY, collapsed ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function readAdminSoundMuted(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ADMIN_SOUND_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeAdminSoundMuted(muted: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ADMIN_SOUND_MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}
