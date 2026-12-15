import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOrderStatusTransition,
  buildBulkOrderWhatsAppUrl,
  buildClientOrderEmailUrl,
  buildClientOrderWhatsAppUrl,
  buildEmailOrderUrl,
  buildWhatsAppInquiryUrl,
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  calculateDailySalesSummary,
  calculateItemSubtotal,
  calculateOrderTotalWeightKg,
  canOrderWeight,
  deductStockForItems,
  formatDateKey,
  formatKenyanPhonePlus254,
  formatOrderNumberFromSeq,
  formatOrderSlipText,
  generateOrderNumber,
  getCategoryStockTotals,
  getDefaultCutForCategory,
  getLowStockCategories,
  getNextTabIndex,
  getOrderCooldownRemainingMs,
  getProductsForCategory,
  getProductStockStatus,
  getVisibleProducts,
  isHoneypotTriggered,
  normalizeClientType,
  normalizeKenyanPhone,
  normalizeOrderStatus,
  ORDER_COOLDOWN_MS,
  resolveHorizontalSwipe,
  restoreStockForItems,
  validateCheckoutForm,
  validateClientOrderInquiry,
} from './butcheryLogic';
import type { Order, Product } from '../types';

const sampleProducts: Product[] = [
  {
    id: 'beef-tbone',
    name: 'Prime Beef T-Bone Steak',
    category: 'Beef',
    cutType: 'Steak',
    description: 'Aged T-bone cut',
    pricePerKg: 1150,
    stockKg: 25,
    lowStockThresholdKg: 10,
    isOutOfStock: false,
    isVisible: true,
    sortOrder: 1,
    imageKey: 'beef',
  },
  {
    id: 'goat-ribs',
    name: 'Prime Goat Ribs',
    category: 'Goat',
    cutType: 'Ribs',
    description: 'Fresh mbuzi ribs',
    pricePerKg: 1050,
    stockKg: 6.5,
    lowStockThresholdKg: 10,
    isOutOfStock: false,
    isVisible: true,
    sortOrder: 2,
    imageKey: 'goat',
  },
  {
    id: 'pork-chops',
    name: 'Thick-Cut Pork Chops',
    category: 'Pork',
    cutType: 'Chops',
    description: 'Bone-in loin chops',
    pricePerKg: 900,
    stockKg: 0,
    lowStockThresholdKg: 10,
    isOutOfStock: true,
    isVisible: true,
    sortOrder: 3,
    imageKey: 'pork',
  },
];

test('calculateItemSubtotal handles decimals and rounds to nearest KES', () => {
  assert.equal(calculateItemSubtotal(1150, 1.5), 1725);
  assert.equal(calculateItemSubtotal(950, 2.25), 2138);
  assert.equal(calculateItemSubtotal(800, 0.5), 400);
  assert.equal(calculateItemSubtotal(800, 0), 0);
});

test('getProductStockStatus classifies In Stock, Low Stock, and Out of Stock accurately', () => {
  assert.equal(getProductStockStatus(sampleProducts[0]), 'In Stock');
  assert.equal(getProductStockStatus(sampleProducts[1]), 'Low Stock');
  assert.equal(getProductStockStatus(sampleProducts[2]), 'Out of Stock');
});

test('canOrderWeight blocks out-of-stock items and requests exceeding available kg', () => {
  assert.equal(canOrderWeight(sampleProducts[2], 1).allowed, false);
  assert.equal(canOrderWeight(sampleProducts[1], 7).allowed, false);
  assert.equal(canOrderWeight(sampleProducts[1], 4, 3).allowed, false);
  assert.equal(canOrderWeight(sampleProducts[1], 3.5, 3).allowed, true);
  assert.equal(canOrderWeight(sampleProducts[0], 0.1).allowed, false);
});

test('calculateCartTotals computes total weight and subtotals accurately', () => {
  const under = calculateCartTotals([
    {
      id: 'c1',
      productId: 'beef-tbone',
      productName: 'Prime Beef T-Bone Steak',
      category: 'Beef',
      pricePerKg: 1150,
      weightKg: 2,
      prepNotes: '',
    },
  ]);
  assert.equal(under.totalWeightKg, 2);
  assert.equal(under.subtotalKes, 2300);
  assert.equal(under.deliveryFeeKes, 250);
  assert.equal(under.totalKes, 2550);

  const over = calculateCartTotals([
    {
      id: 'c2',
      productId: 'beef-tbone',
      productName: 'Prime Beef T-Bone Steak',
      category: 'Beef',
      pricePerKg: 1150,
      weightKg: 4,
      prepNotes: '',
    },
  ]);
  assert.equal(over.totalWeightKg, 4);
  assert.equal(over.subtotalKes, 4600);
  assert.equal(over.deliveryFeeKes, 0);
  assert.equal(over.totalKes, 4600);
});

test('deductStockForItems and restoreStockForItems update kg accurately and toggle out-of-stock', () => {
  const deducted = deductStockForItems(sampleProducts, [
    { productId: 'goat-ribs', weightKg: 6.5 },
    { productId: 'beef-tbone', weightKg: 2.25 },
  ]);
  assert.equal(deducted[0].stockKg, 22.75);
  assert.equal(deducted[1].stockKg, 0);
  assert.equal(deducted[1].isOutOfStock, true);

  const restored = restoreStockForItems(deducted, [{ productId: 'goat-ribs', weightKg: 6.5 }]);
  assert.equal(restored[1].stockKg, 6.5);
  assert.equal(restored[1].isOutOfStock, false);
});

test('applyOrderStatusTransition restores stock on cancellation and re-deducts if reopened', () => {
  const order: Order = {
    id: 'ord-1',
    orderNumber: 'VBL-2026-001',
    source: 'cart',
    clientType: 'Household',
    createdAt: '2026-12-11T08:00:00.000Z',
    deliveredAt: null,
    customerName: 'Amina Wanjiku',
    customerPhone: '0712345678',
    customerPhoneNormalized: '254712345678',
    deliveryZone: 'Westlands & Parklands',
    deliveryAddress: 'Woodvale Grove Apt 4B',
    deliveryInstructions: '',
    deliveryDate: '2026-12-11',
    deliverySlot: 'ASAP (Confirmed on Call)',
    channel: 'whatsapp',
    items: [
      {
        productId: 'beef-tbone',
        productName: 'Prime Beef T-Bone Steak',
        category: 'Beef',
        pricePerKg: 0,
        weightKg: 3,
        subtotalKes: 0,
        prepNotes: 'Thick cuts',
      },
    ],
    orderNotes: '',
    subtotalKes: 0,
    deliveryFeeKes: 0,
    totalKes: 0,
    status: 'New',
    stockDeducted: true,
  };

  const cancelled = applyOrderStatusTransition(sampleProducts, order, 'Cancelled');
  assert.equal(cancelled.stockAction, 'restored');
  assert.equal(cancelled.updatedOrder.stockDeducted, false);
  assert.equal(cancelled.updatedProducts[0].stockKg, 28);

  const reopened = applyOrderStatusTransition(cancelled.updatedProducts, cancelled.updatedOrder, 'Confirmed');
  assert.equal(reopened.stockAction, 'deducted');
  assert.equal(reopened.updatedOrder.stockDeducted, true);
  assert.equal(reopened.updatedProducts[0].stockKg, 25);

  const delivered = applyOrderStatusTransition(reopened.updatedProducts, reopened.updatedOrder, 'Delivered');
  assert.equal(delivered.updatedOrder.status, 'Delivered');
  assert.ok(delivered.updatedOrder.deliveredAt);
});

test('generateOrderNumber increments sequentially for the year', () => {
  const next = generateOrderNumber(
    [{ orderNumber: 'VBL-2026-001' }, { orderNumber: 'VBL-2026-004' }],
    new Date('2026-12-11T10:00:00Z')
  );
  assert.equal(next, 'VBL-2026-005');
});

test('validateCheckoutForm rejects empty fields and invalid phone numbers', () => {
  const invalid = validateCheckoutForm({
    clientType: 'Household',
    customerName: '',
    customerPhone: '12345',
    deliveryZone: '',
    deliveryAddress: 'Hi',
    deliveryInstructions: '',
    deliveryDate: '',
    deliverySlot: 'ASAP (Confirmed on Call)',
    channel: 'whatsapp',
  });
  assert.ok(invalid.customerName);
  assert.ok(invalid.customerPhone);
  assert.ok(invalid.deliveryZone);
  assert.ok(invalid.deliveryAddress);
  assert.ok(invalid.deliveryDate);

  const valid = validateCheckoutForm({
    clientType: 'Hotel',
    customerName: 'David Kamau',
    customerPhone: '0719888245',
    deliveryZone: 'Kilimani, Kileleshwa & Lavington',
    deliveryAddress: 'Argwings Kodhek Rd, Apt 12',
    deliveryInstructions: 'Call at gate',
    deliveryDate: '2026-12-11',
    deliverySlot: 'Morning (8:00 AM – 11:00 AM)',
    channel: 'email',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('WhatsApp and Email dispatch URLs and order slip omit KES prices and include order details', () => {
  const order: Order = {
    id: 'ord-2',
    orderNumber: 'VBL-2026-009',
    source: 'cart',
    clientType: 'Household',
    createdAt: '2026-12-11T09:00:00.000Z',
    deliveredAt: null,
    customerName: 'Grace Njeri',
    customerPhone: '0711223344',
    customerPhoneNormalized: '254711223344',
    deliveryZone: 'Karen & Langata',
    deliveryAddress: 'Hardy Estate House 7',
    deliveryInstructions: 'Leave with security',
    deliveryDate: '2026-12-11',
    deliverySlot: 'Afternoon (12:00 PM – 4:00 PM)',
    channel: 'whatsapp',
    items: [
      {
        productId: 'goat-ribs',
        productName: 'Prime Goat Ribs',
        category: 'Goat',
        pricePerKg: 0,
        weightKg: 2,
        subtotalKes: 0,
        prepNotes: 'Cut for nyama choma',
      },
    ],
    orderNotes: '',
    subtotalKes: 0,
    deliveryFeeKes: 0,
    totalKes: 0,
    status: 'New',
    stockDeducted: false,
  };

  const slipText = formatOrderSlipText(order);
  assert.ok(slipText.includes('Client Type: Household'));
  assert.ok(slipText.includes('TOTAL WEIGHT: 2.0 kg'));
  assert.equal(slipText.includes('KES'), false);

  const waUrl = buildWhatsAppOrderUrl(order);
  assert.ok(waUrl.startsWith('https://wa.me/254719888245?text='));
  assert.ok(decodeURIComponent(waUrl).includes('VBL-2026-009'));
  assert.ok(decodeURIComponent(waUrl).includes('Cut for nyama choma'));
  assert.equal(decodeURIComponent(waUrl).includes('KES'), false);

  const mailUrl = buildEmailOrderUrl(order);
  assert.ok(mailUrl.startsWith('mailto:victoriabutcherieslimited@gmail.com?subject='));
  assert.ok(decodeURIComponent(mailUrl).includes('VBL-2026-009'));
  assert.equal(decodeURIComponent(mailUrl).includes('KES'), false);

  const inquiryUrl = buildWhatsAppInquiryUrl();
  assert.ok(inquiryUrl.startsWith('https://wa.me/254719888245?text='));
  assert.ok(decodeURIComponent(inquiryUrl).includes('Victoria Butcheries Limited'));
  assert.equal(calculateOrderTotalWeightKg(order.items), 2);
});

test('category stock totals, low-stock alerts, and daily sales summary compute accurately', () => {
  const totals = getCategoryStockTotals(sampleProducts);
  assert.equal(totals.Beef, 25);
  assert.equal(totals.Goat, 6.5);
  assert.equal(totals.Pork, 0);

  const low = getLowStockCategories(sampleProducts, 10);
  assert.ok(low.some((item) => item.category === 'Goat'));
  assert.ok(low.some((item) => item.category === 'Pork'));
  assert.ok(!low.some((item) => item.category === 'Beef'));

  const summary = calculateDailySalesSummary(
    [
      {
        id: 'o1',
        orderNumber: 'VBL-2026-001',
        source: 'cart',
        clientType: 'Household',
        createdAt: '2026-12-11T09:15:00.000Z',
        deliveredAt: '2026-12-11T11:00:00.000Z',
        customerName: 'A',
        customerPhone: '0712345678',
        customerPhoneNormalized: '254712345678',
        deliveryZone: 'Westlands',
        deliveryAddress: '123',
        deliveryInstructions: '',
        deliveryDate: '2026-12-11',
        deliverySlot: 'ASAP (Confirmed on Call)',
        channel: 'whatsapp',
        items: [
          {
            productId: 'beef-tbone',
            productName: 'Prime Beef T-Bone Steak',
            category: 'Beef',
            pricePerKg: 1150,
            weightKg: 2,
            subtotalKes: 2300,
            prepNotes: '',
          },
        ],
        orderNotes: '',
        subtotalKes: 2300,
        deliveryFeeKes: 250,
        totalKes: 2550,
        status: 'Delivered',
        stockDeducted: true,
      },
      {
        id: 'o2',
        orderNumber: 'VBL-2026-002',
        source: 'cart',
        clientType: 'Hotel',
        createdAt: '2026-12-11T10:15:00.000Z',
        deliveredAt: null,
        customerName: 'B',
        customerPhone: '0712345679',
        customerPhoneNormalized: '254712345679',
        deliveryZone: 'Westlands',
        deliveryAddress: '456',
        deliveryInstructions: '',
        deliveryDate: '2026-12-11',
        deliverySlot: 'ASAP (Confirmed on Call)',
        channel: 'email',
        items: [
          {
            productId: 'goat-ribs',
            productName: 'Prime Goat Ribs',
            category: 'Goat',
            pricePerKg: 1050,
            weightKg: 1.5,
            subtotalKes: 1575,
            prepNotes: '',
          },
        ],
        orderNotes: '',
        subtotalKes: 1575,
        deliveryFeeKes: 250,
        totalKes: 1825,
        status: 'Cancelled',
        stockDeducted: false,
      },
    ],
    new Date('2026-12-11T12:00:00.000Z')
  );

  assert.equal(summary.totalOrdersToday, 2);
  assert.equal(summary.activeOrdersToday, 1);
  assert.equal(summary.totalRevenueKes, 2550);
  assert.equal(summary.kgByCategory.Beef, 2);
  assert.equal(summary.kgByCategory.Goat, 0);
});

test('category cut helpers exclude hidden cuts, pick first in-stock cut, and build bulk WhatsApp link', () => {
  const extendedProducts: Product[] = [
    ...sampleProducts,
    {
      id: 'pork-ribs',
      name: 'Meaty Pork Spare Ribs',
      category: 'Pork',
      cutType: 'Ribs',
      description: 'Full-rack pork ribs',
      pricePerKg: 920,
      stockKg: 14,
      lowStockThresholdKg: 10,
      isOutOfStock: false,
      isVisible: true,
      sortOrder: 4,
      imageKey: 'pork',
    },
    {
      id: 'pork-hidden',
      name: 'Hidden Seasonal Pork Cut',
      category: 'Pork',
      cutType: 'Roast',
      description: 'Not currently listed',
      pricePerKg: 0,
      stockKg: 12,
      lowStockThresholdKg: 10,
      isOutOfStock: false,
      isVisible: false,
      sortOrder: 5,
      imageKey: 'pork',
    },
  ];

  const visibleOnly = getVisibleProducts(extendedProducts);
  assert.equal(visibleOnly.some((p) => p.id === 'pork-hidden'), false);

  const porkCuts = getProductsForCategory(extendedProducts, 'Pork');
  assert.equal(porkCuts.length, 2);
  assert.equal(getProductsForCategory(extendedProducts, 'Pork', true).length, 3);

  // First pork cut is out of stock, so default cut should pick the in-stock spare ribs
  const defaultPork = getDefaultCutForCategory(extendedProducts, 'Pork');
  assert.equal(defaultPork?.id, 'pork-ribs');

  const defaultBeef = getDefaultCutForCategory(extendedProducts, 'Beef');
  assert.equal(defaultBeef?.id, 'beef-tbone');

  const bulkUrl = buildBulkOrderWhatsAppUrl();
  assert.ok(bulkUrl.startsWith('https://wa.me/254719888245?text='));
  assert.ok(decodeURIComponent(bulkUrl).toLowerCase().includes('bulk'));
  assert.ok(decodeURIComponent(bulkUrl).toLowerCase().includes('hotel'));
});

test('normalizeOrderStatus maps legacy statuses and normalizeKenyanPhone standardizes Kenyan numbers', () => {
  assert.equal(normalizeOrderStatus('Pending'), 'New');
  assert.equal(normalizeOrderStatus('New'), 'New');
  assert.equal(normalizeOrderStatus('Called'), 'Called');
  assert.equal(normalizeOrderStatus('Confirmed & Cutting'), 'Confirmed');
  assert.equal(normalizeOrderStatus('Out for Delivery'), 'Confirmed');
  assert.equal(normalizeOrderStatus('Completed'), 'Delivered');
  assert.equal(normalizeOrderStatus('Delivered'), 'Delivered');
  assert.equal(normalizeOrderStatus('Cancelled'), 'Cancelled');
  assert.equal(normalizeOrderStatus('unknown'), 'New');

  assert.equal(normalizeKenyanPhone('0719 888 245'), '254719888245');
  assert.equal(normalizeKenyanPhone('+254 719-888-245'), '254719888245');
  assert.equal(normalizeKenyanPhone('0115593115'), '254115593115');
  assert.equal(normalizeKenyanPhone('254712345678'), '254712345678');
});

test('client order inquiry validates inputs and includes selected client type in WhatsApp and Email links', () => {
  const invalid = validateClientOrderInquiry({
    clientType: 'Hotel',
    contactName: 'A',
    phone: '999',
    deliveryZone: '',
    locationDetails: 'X',
    categories: [],
    orderNotes: 'Hi',
    channel: 'whatsapp',
  });
  assert.ok(invalid.contactName);
  assert.ok(invalid.phone);
  assert.ok(invalid.deliveryZone);
  assert.ok(invalid.locationDetails);
  assert.ok(invalid.orderNotes);

  const validInput = {
    clientType: 'Supermarket' as const,
    contactName: 'Central Retail Counter',
    phone: '0719888245',
    deliveryZone: 'Nakuru, Naivasha & Rift Valley',
    locationDetails: 'Nakuru Town Main Branch',
    categories: ['Beef', 'Goat'] as ('Beef' | 'Goat')[],
    orderNotes: 'Weekly counter restock for beef and goat cuts',
    channel: 'email' as const,
  };
  assert.equal(Object.keys(validateClientOrderInquiry(validInput)).length, 0);

  const waUrl = buildClientOrderWhatsAppUrl(validInput);
  assert.ok(waUrl.startsWith('https://wa.me/254719888245?text='));
  assert.ok(decodeURIComponent(waUrl).includes('Client Type: Supermarket'));
  assert.ok(decodeURIComponent(waUrl).includes('Beef, Goat'));

  const mailUrl = buildClientOrderEmailUrl(validInput);
  assert.ok(mailUrl.startsWith('mailto:victoriabutcherieslimited@gmail.com?subject='));
  assert.ok(decodeURIComponent(mailUrl).includes('Supermarket Order Inquiry'));
});

test('tab keyboard navigation wraps cleanly and horizontal swipe ignores vertical scrolling', () => {
  assert.equal(getNextTabIndex(0, 3, 'next'), 1);
  assert.equal(getNextTabIndex(2, 3, 'next'), 0);
  assert.equal(getNextTabIndex(0, 3, 'prev'), 2);
  assert.equal(getNextTabIndex(1, 3, 'first'), 0);
  assert.equal(getNextTabIndex(0, 3, 'last'), 2);

  // Horizontal left swipe -> next tab; right swipe -> previous tab
  assert.equal(resolveHorizontalSwipe(-72, 12), 'next');
  assert.equal(resolveHorizontalSwipe(68, -10), 'prev');
  // Small jitter or mostly vertical scroll -> ignored
  assert.equal(resolveHorizontalSwipe(-24, 4), null);
  assert.equal(resolveHorizontalSwipe(-55, 80), null);
});

test('order rate limit enforces 60s cooldown and honeypot triggers only when populated', () => {
  assert.equal(ORDER_COOLDOWN_MS, 60_000);
  assert.equal(getOrderCooldownRemainingMs(null, 100_000), 0);
  assert.equal(getOrderCooldownRemainingMs(80_000, 100_000), 40_000);
  assert.equal(getOrderCooldownRemainingMs(40_000, 100_000), 0);
  assert.equal(getOrderCooldownRemainingMs(10_000, 100_000), 0);

  assert.equal(isHoneypotTriggered(''), false);
  assert.equal(isHoneypotTriggered('   '), false);
  assert.equal(isHoneypotTriggered(undefined), false);
  assert.equal(isHoneypotTriggered('https://spam.example'), true);
});

test('formatKenyanPhonePlus254, formatDateKey, normalizeClientType, and formatOrderNumberFromSeq handle valid inputs', () => {
  assert.equal(formatKenyanPhonePlus254('0719 888 245'), '+254719888245');
  assert.equal(formatKenyanPhonePlus254('254115593115'), '+254115593115');
  assert.equal(formatKenyanPhonePlus254('+254712345678'), '+254712345678');

  assert.equal(formatDateKey('2026-12-15'), '2026-12-15');
  assert.equal(formatDateKey(new Date(2026, 11, 5, 14, 30)), '2026-12-05');

  assert.equal(normalizeClientType('hotel'), 'Hotel');
  assert.equal(normalizeClientType('SUPERMARKET'), 'Supermarket');
  assert.equal(normalizeClientType('other'), 'Household');

  assert.equal(formatOrderNumberFromSeq(2026, 1), 'VBL-2026-001');
  assert.equal(formatOrderNumberFromSeq(2026, 42), 'VBL-2026-042');
  assert.equal(formatOrderNumberFromSeq(2026, 1205), 'VBL-2026-1205');
});

test('visible and availableToday flags hide unlisted cuts and block sold-out-today cuts', () => {
  const catalog: Product[] = [
    { ...sampleProducts[0], visible: false, isVisible: true },
    { ...sampleProducts[1], visible: true, availableToday: false, isAvailableToday: false },
  ];
  assert.equal(getVisibleProducts(catalog).length, 1);
  assert.equal(getVisibleProducts(catalog)[0].id, 'goat-ribs');

  const check = canOrderWeight(catalog[1], 1);
  assert.equal(check.allowed, false);
  assert.equal(check.reason, 'Sold out today.');
});




