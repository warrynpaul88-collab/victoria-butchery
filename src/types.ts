export type MeatCategory = 'Beef' | 'Goat' | 'Chicken' | 'Pork';

export type OrderStatus =
  | 'New'
  | 'Called'
  | 'Confirmed'
  | 'Delivered'
  | 'Cancelled';

export type OrderSource = 'cart' | 'inquiry';

export type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'messages'
  | 'customers'
  | 'products'
  | 'summary';

export type DispatchChannel = 'whatsapp' | 'email';

export type DeliveryTimeSlot =
  | 'ASAP (Confirmed on Call)'
  | 'Morning (8:00 AM – 11:00 AM)'
  | 'Afternoon (12:00 PM – 4:00 PM)'
  | 'Evening (4:00 PM – 7:00 PM)';

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export type ImageKey = 'beef' | 'goat' | 'chicken' | 'pork';

export interface Product {
  id: string;
  name: string;
  category: MeatCategory;
  cutType: string;
  cuts?: string[];
  description: string;
  imageUrl?: string;
  pricePerKg: number;
  stockKg: number;
  lowStockThresholdKg: number;
  isOutOfStock: boolean;
  isVisible: boolean;
  visible?: boolean;
  isAvailableToday?: boolean;
  availableToday?: boolean;
  sortOrder?: number;
  imageKey: ImageKey;
  popular?: boolean;
  updatedAt?: string;
}

export interface ProductFormInput {
  id?: string;
  name: string;
  category: MeatCategory;
  description: string;
  cuts: string[];
  imageUrl: string;
  imageKey: ImageKey;
  visible: boolean;
  availableToday: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  category: MeatCategory;
  pricePerKg: number;
  weightKg: number;
  prepNotes: string;
  cutType?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  meat?: string;
  category: MeatCategory;
  cut?: string;
  pricePerKg: number;
  weightKg: number;
  kg?: number;
  subtotalKes: number;
  prepNotes: string;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  time: string;
  adminUid: string;
  adminName?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  source: OrderSource;
  clientType: ClientType;
  createdAt: string; // ISO string
  updatedAt?: string;
  updatedBy?: string;
  dateKey?: string; // YYYY-MM-DD
  deliveredAt?: string | null;
  customerName: string;
  customerPhone: string; // +254... normalized display phone
  phone?: string;
  customerPhoneNormalized: string; // 2547XXXXXXXX digits
  deliveryZone: string;
  county?: string;
  deliveryAddress: string;
  area?: string;
  deliveryInstructions: string;
  deliveryDate: string;
  deliverySlot: DeliveryTimeSlot;
  channel: DispatchChannel;
  items: OrderItem[];
  totalKg?: number;
  orderNotes: string;
  notes?: string;
  adminNotes?: string;
  subtotalKes?: number;
  deliveryFeeKes?: number;
  totalKes?: number;
  status: OrderStatus;
  statusHistory?: OrderStatusHistoryEntry[];
  stockDeducted: boolean;
}

export interface OrderInternalNotes {
  text: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtMs: number;
}

export interface CustomerRecord {
  id: string; // normalized 254XXXXXXXXX
  phone: string; // +254XXXXXXXXX
  phoneNormalized: string; // 254XXXXXXXXX
  name: string;
  clientType: ClientType;
  county: string;
  area: string;
  orderCount: number;
  totalKg: number;
  lastOrderAt: string;
  updatedAt: string;
  lastOrderId?: string;
}

export interface AdminSettings {
  soundEnabled: boolean;
  needsAttentionCollapsed: boolean;
  updatedAt?: string;
}

export interface OrderSummaryCounts {
  newCount: number;
  calledCount: number;
  confirmedCount: number;
  deliveredTodayCount: number;
}

export interface CheckoutFormInput {
  clientType: ClientType;
  customerName: string;
  customerPhone: string;
  deliveryZone: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  deliveryDate: string;
  deliverySlot: DeliveryTimeSlot;
  channel: DispatchChannel;
}

export interface ValidationErrors {
  customerName?: string;
  customerPhone?: string;
  deliveryZone?: string;
  deliveryAddress?: string;
  deliveryDate?: string;
}

export interface DailySalesSummary {
  totalOrdersToday: number;
  activeOrdersToday: number;
  totalRevenueKes: number;
  totalKgSold: number;
  kgByCategory: Record<MeatCategory, number>;
}

export type ClientType = 'Household' | 'Hotel' | 'Supermarket';

export interface ClientOrderInquiryInput {
  clientType: ClientType;
  contactName: string;
  phone: string;
  deliveryZone: string;
  locationDetails: string;
  categories: MeatCategory[];
  orderNotes: string;
  channel: DispatchChannel;
}

export interface ClientOrderValidationErrors {
  contactName?: string;
  phone?: string;
  deliveryZone?: string;
  locationDetails?: string;
  orderNotes?: string;
}

export type ChatStatus = 'open' | 'resolved';
export type ChatSenderRole = 'customer' | 'admin';
export type ChatMessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export interface ChatConversation {
  id: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  status: ChatStatus;
  lastMessageText: string;
  lastMessageSender: ChatSenderRole | 'system';
  lastMessageAtMs: number;
  lastCustomerMessageAtMs: number;
  unreadByAdmin: number;
  unreadByCustomer: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderUid: string;
  senderRole: ChatSenderRole;
  senderName: string;
  text: string;
  createdAtMs: number;
  deliveryStatus: ChatMessageDeliveryStatus;
  errorMessage?: string;
}

export interface ChatStartFormInput {
  customerName: string;
  customerPhone: string;
}

export interface ChatStartValidationErrors {
  customerName?: string;
  customerPhone?: string;
}
