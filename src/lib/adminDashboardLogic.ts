import {
  calculateOrderTotalWeightKg,
  DELIVERY_ZONES,
  formatKg,
  normalizeKenyanPhone,
} from './butcheryLogic';
import type { ClientType, Order, OrderStatus } from '../types';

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
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString.slice(0, 10);
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
    const z = order.deliveryZone.trim();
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

    if (hasZone) {
      const target = zoneFilter.toLowerCase();
      const matchesZone =
        order.deliveryZone.toLowerCase() === target ||
        order.deliveryZone.toLowerCase().includes(target) ||
        order.deliveryAddress.toLowerCase().includes(target);
      if (!matchesZone) return false;
    }

    if (criteria.dateFrom || criteria.dateTo) {
      const orderDay = getOrderDateKey(order.createdAt);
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
        order.deliveryZone.toLowerCase().includes(q) ||
        order.deliveryAddress.toLowerCase().includes(q) ||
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

    const orderKg = calculateOrderTotalWeightKg(order.items);
    const existing = map.get(normalized);

    if (!existing) {
      map.set(normalized, {
        id: normalized,
        customerName: order.customerName || 'Customer',
        customerPhone: order.customerPhone,
        customerPhoneNormalized: normalizeKenyanPhone(order.customerPhone),
        clientType: order.clientType,
        primaryZone: order.deliveryZone,
        primaryAddress: order.deliveryAddress,
        orderCount: 1,
        totalWeightKg: orderKg,
        lastOrderAt: order.createdAt,
        orders: [order],
      });
    } else {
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
