import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_INACTIVITY_TIMEOUT_MS,
  ADMIN_INACTIVITY_WARNING_MS,
  appendStatusHistory,
  buildCustomerDirectWhatsAppUrl,
  buildCustomerDirectory,
  buildDailySummaryMetrics,
  buildOrdersCsv,
  createStatusHistoryEntry,
  customerRecordToDirectoryEntry,
  detectNewOrderIds,
  escapeCsvCell,
  filterAdminOrders,
  filterCustomerDirectory,
  formatOrderItemsSummary,
  getAvailableOrderZones,
  getUrgentAttentionOrders,
  hasActiveOrderFilters,
} from './adminDashboardLogic';
import type { Order } from '../types';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    orderNumber: 'VBL-2026-001',
    source: 'cart',
    clientType: 'Household',
    createdAt: '2026-12-15T09:00:00.000Z',
    deliveredAt: null,
    customerName: 'Amina Hassan',
    customerPhone: '0712 345 678',
    customerPhoneNormalized: '254712345678',
    deliveryZone: 'Nairobi & Metropolitan',
    deliveryAddress: 'Kilimani, Argwings Kodhek',
    deliveryInstructions: '',
    deliveryDate: '2026-12-15',
    deliverySlot: 'Morning (8:00 AM – 11:00 AM)',
    channel: 'whatsapp',
    items: [
      {
        productId: 'beef-tbone-steak',
        productName: 'Prime Beef T-Bone Steak',
        category: 'Beef',
        pricePerKg: 0,
        weightKg: 2.5,
        subtotalKes: 0,
        prepNotes: '',
      },
    ],
    orderNotes: '',
    subtotalKes: 0,
    deliveryFeeKes: 0,
    totalKes: 0,
    status: 'New',
    stockDeducted: false,
    ...overrides,
  };
}

test('getUrgentAttentionOrders prioritizes New orders ahead of Called and excludes Confirmed/Delivered/Cancelled', () => {
  const orders: Order[] = [
    makeOrder({ id: 'o-del', status: 'Delivered', createdAt: '2026-12-15T12:00:00.000Z' }),
    makeOrder({ id: 'o-cal-new', status: 'Called', createdAt: '2026-12-15T11:30:00.000Z' }),
    makeOrder({ id: 'o-new-old', status: 'New', createdAt: '2026-12-15T08:00:00.000Z' }),
    makeOrder({ id: 'o-new-fresh', status: 'New', createdAt: '2026-12-15T10:00:00.000Z' }),
    makeOrder({ id: 'o-conf', status: 'Confirmed', createdAt: '2026-12-15T11:45:00.000Z' }),
  ];

  const urgent = getUrgentAttentionOrders(orders);
  assert.deepEqual(
    urgent.map((o) => o.id),
    ['o-new-fresh', 'o-new-old', 'o-cal-new']
  );
  assert.equal(urgent.slice(0, 2).length, 2);
});

test('filterAdminOrders handles Urgent status, date range, county/zone, client type, search, and Clear detection', () => {
  const orders: Order[] = [
    makeOrder({
      id: '1',
      orderNumber: 'VBL-2026-010',
      status: 'New',
      clientType: 'Hotel',
      deliveryZone: 'Nakuru, Naivasha & Rift Valley',
      deliveryAddress: 'Milimani Road',
      createdAt: '2026-12-10T09:00:00.000Z',
    }),
    makeOrder({
      id: '2',
      orderNumber: 'VBL-2026-011',
      status: 'Called',
      clientType: 'Household',
      deliveryZone: 'Nairobi & Metropolitan',
      deliveryAddress: 'Westlands',
      createdAt: '2026-12-14T10:00:00.000Z',
      items: [
        {
          productId: 'goat-ribs',
          productName: 'Prime Goat Ribs',
          category: 'Goat',
          pricePerKg: 0,
          weightKg: 4,
          subtotalKes: 0,
          prepNotes: '',
        },
      ],
    }),
    makeOrder({
      id: '3',
      orderNumber: 'VBL-2026-012',
      status: 'Delivered',
      clientType: 'Supermarket',
      deliveryZone: 'Nairobi & Metropolitan',
      deliveryAddress: 'Parklands',
      createdAt: '2026-12-15T11:00:00.000Z',
    }),
  ];

  const defaults = {
    status: 'All' as const,
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    zone: 'All',
    clientType: 'All' as const,
  };
  assert.equal(hasActiveOrderFilters(defaults), false);
  assert.equal(filterAdminOrders(orders, defaults).length, 3);

  const urgentOnly = filterAdminOrders(orders, { ...defaults, status: 'Urgent' });
  assert.deepEqual(urgentOnly.map((o) => o.id), ['1', '2']);

  const byZoneAndType = filterAdminOrders(orders, {
    ...defaults,
    zone: 'Nairobi & Metropolitan',
    clientType: 'Supermarket',
  });
  assert.deepEqual(byZoneAndType.map((o) => o.id), ['3']);
  assert.equal(
    hasActiveOrderFilters({ ...defaults, zone: 'Nairobi & Metropolitan' }),
    true
  );

  const byDateAndItem = filterAdminOrders(orders, {
    ...defaults,
    dateFrom: '2026-12-13',
    dateTo: '2026-12-15',
    searchQuery: 'goat ribs',
  });
  assert.deepEqual(byDateAndItem.map((o) => o.id), ['2']);
});

test('buildCustomerDirectory aggregates real orders cleanly without prices and handles empty list', () => {
  assert.deepEqual(buildCustomerDirectory([]), []);

  const orders: Order[] = [
    makeOrder({
      id: 'a1',
      orderNumber: 'VBL-2026-001',
      customerName: 'Amina Hassan',
      customerPhone: '0712 345 678',
      customerPhoneNormalized: '254712345678',
      createdAt: '2026-12-14T09:00:00.000Z',
    }),
    makeOrder({
      id: 'a2',
      orderNumber: 'VBL-2026-002',
      customerName: 'Amina Hassan',
      customerPhone: '+254712345678',
      customerPhoneNormalized: '254712345678',
      createdAt: '2026-12-15T09:00:00.000Z',
      items: [
        {
          productId: 'p2',
          productName: 'Boneless Goat Leg',
          category: 'Goat',
          pricePerKg: 0,
          weightKg: 3,
          subtotalKes: 0,
          prepNotes: '',
        },
      ],
    }),
    makeOrder({
      id: 'b1',
      orderNumber: 'VBL-2026-003',
      customerName: 'Savanna Bistro',
      customerPhone: '0700 111 222',
      customerPhoneNormalized: '254700111222',
      clientType: 'Hotel',
      deliveryZone: 'Kiambu, Thika & Central Kenya',
      createdAt: '2026-12-13T09:00:00.000Z',
    }),
  ];

  const directory = buildCustomerDirectory(orders);
  assert.equal(directory.length, 2);
  assert.equal(directory[0].customerName, 'Amina Hassan');
  assert.equal(directory[0].orderCount, 2);
  assert.equal(directory[0].totalWeightKg, 5.5);

  const hotels = filterCustomerDirectory(directory, '', 'Hotel');
  assert.equal(hotels.length, 1);
  assert.equal(hotels[0].customerName, 'Savanna Bistro');

  const phoneSearch = filterCustomerDirectory(directory, '0712345', 'All');
  assert.equal(phoneSearch.length, 1);
});

test('detectNewOrderIds ignores initial hydration and catches newly added orders', () => {
  const first = makeOrder({ id: 'ord-1' });
  const second = makeOrder({ id: 'ord-2' });

  assert.deepEqual(detectNewOrderIds(null, [first]), []);
  const known = new Set(['ord-1']);
  const detected = detectNewOrderIds(known, [first, second]);
  assert.deepEqual(detected.map((o) => o.id), ['ord-2']);
});

test('buildCustomerDirectWhatsAppUrl, formatOrderItemsSummary, getAvailableOrderZones, and timeout constants', () => {
  const url = buildCustomerDirectWhatsAppUrl('0719 888 245', 'VBL-2026-009', 'Mercy');
  assert.ok(url.startsWith('https://wa.me/254719888245?text='));
  assert.ok(decodeURIComponent(url).includes('VBL-2026-009'));
  assert.equal(decodeURIComponent(url).includes('KES'), false);

  const summary = formatOrderItemsSummary(
    makeOrder({
      items: [
        { productId: '1', productName: 'Steak', category: 'Beef', pricePerKg: 0, weightKg: 2, subtotalKes: 0, prepNotes: '' },
        { productId: '2', productName: 'Ribs', category: 'Goat', pricePerKg: 0, weightKg: 1.5, subtotalKes: 0, prepNotes: '' },
        { productId: '3', productName: 'Chops', category: 'Pork', pricePerKg: 0, weightKg: 1, subtotalKes: 0, prepNotes: '' },
      ],
    })
  );
  assert.equal(summary, 'Steak (2.0 kg), Ribs (1.5 kg) +1 more');

  const zones = getAvailableOrderZones([makeOrder({ deliveryZone: 'Custom Region' })]);
  assert.ok(zones.includes('Custom Region'));
  assert.ok(zones.includes('Nairobi & Metropolitan'));

  assert.equal(ADMIN_INACTIVITY_WARNING_MS, 29 * 60 * 1000);
  assert.equal(ADMIN_INACTIVITY_TIMEOUT_MS, 30 * 60 * 1000);
});

test('appendStatusHistory and customerRecordToDirectoryEntry preserve audit trail and customer totals', () => {
  const first = createStatusHistoryEntry('New', 'uid-1', 'Staff One', '2026-12-15T08:00:00.000Z');
  const second = createStatusHistoryEntry('Called', 'uid-2', 'Staff Two', '2026-12-15T08:15:00.000Z');
  const history = appendStatusHistory([first], second, 30);
  assert.equal(history.length, 2);
  assert.equal(history[1].status, 'Called');
  assert.equal(history[1].adminUid, 'uid-2');

  const dirEntry = customerRecordToDirectoryEntry({
    id: '254712345678',
    phoneNormalized: '254712345678',
    phone: '+254712345678',
    name: 'Victoria Hotel',
    clientType: 'Hotel',
    county: 'Nairobi & Metropolitan',
    area: 'Westlands',
    orderCount: 4,
    totalKg: 38.5,
    lastOrderAt: '2026-12-15T09:00:00.000Z',
    updatedAt: '2026-12-15T09:00:00.000Z',
  });
  assert.equal(dirEntry.customerName, 'Victoria Hotel');
  assert.equal(dirEntry.orderCount, 4);
  assert.equal(dirEntry.totalWeightKg, 38.5);
});

test('buildDailySummaryMetrics and buildOrdersCsv compute metrics and escape commas/quotes without prices', () => {
  const orders: Order[] = [
    makeOrder({
      id: 'o1',
      orderNumber: 'VBL-2026-101',
      status: 'Confirmed',
      customerName: 'Savanna, "Grill" Hotel',
      customerPhone: '0712 345 678',
      deliveryZone: 'Nairobi & Metropolitan',
      deliveryAddress: 'Kilimani, "Suite 2"',
      orderNotes: 'Trim fat, pack in 1kg bags',
      items: [
        {
          productId: 'beef-1',
          productName: 'Beef Fillet',
          category: 'Beef',
          pricePerKg: 1400,
          weightKg: 3.5,
          subtotalKes: 4900,
          prepNotes: '',
        },
        {
          productId: 'goat-1',
          productName: 'Goat Chops',
          category: 'Goat',
          pricePerKg: 1100,
          weightKg: 2,
          subtotalKes: 2200,
          prepNotes: '',
        },
      ],
    }),
    makeOrder({
      id: 'o2',
      orderNumber: 'VBL-2026-102',
      status: 'Cancelled',
      items: [
        {
          productId: 'pork-1',
          productName: 'Pork Ribs',
          category: 'Pork',
          pricePerKg: 900,
          weightKg: 5,
          subtotalKes: 4500,
          prepNotes: '',
        },
      ],
    }),
  ];

  const summary = buildDailySummaryMetrics(orders);
  assert.equal(summary.countsByStatus.Confirmed, 1);
  assert.equal(summary.countsByStatus.Cancelled, 1);
  assert.equal(summary.kgByCategory.Beef, 3.5);
  assert.equal(summary.kgByCategory.Goat, 2);
  assert.equal(summary.kgByCategory.Pork, 0);
  assert.equal(summary.totalKg, 5.5);
  assert.ok(summary.deliveryGroups['Nairobi & Metropolitan']);

  assert.equal(escapeCsvCell('A, "B"'), '"A, ""B"""');
  const csv = buildOrdersCsv([orders[0]]);
  assert.ok(csv.startsWith('"Order Number","Date","Customer Name","Phone","Client Type","County","Area","Items","Total Kg","Notes","Status"'));
  assert.ok(csv.includes('"Savanna, ""Grill"" Hotel"'));
  assert.ok(csv.includes('"+254712345678"'));
  assert.ok(csv.includes('"5.50"'));
  assert.equal(csv.includes('KES'), false);
  assert.equal(csv.includes('4900'), false);
});
