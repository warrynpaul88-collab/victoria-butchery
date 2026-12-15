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
  description: string;
  pricePerKg: number;
  stockKg: number;
  lowStockThresholdKg: number;
  isOutOfStock: boolean;
  isVisible: boolean;
  isAvailableToday?: boolean;
  sortOrder?: number;
  imageKey: ImageKey;
  popular?: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  category: MeatCategory;
  pricePerKg: number;
  weightKg: number;
  prepNotes: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  category: MeatCategory;
  pricePerKg: number;
  weightKg: number;
  subtotalKes: number;
  prepNotes: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  source: OrderSource;
  clientType: ClientType;
  createdAt: string; // ISO string
  deliveredAt?: string | null;
  customerName: string;
  customerPhone: string;
  customerPhoneNormalized: string;
  deliveryZone: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  deliveryDate: string;
  deliverySlot: DeliveryTimeSlot;
  channel: DispatchChannel;
  items: OrderItem[];
  orderNotes: string;
  subtotalKes: number;
  deliveryFeeKes: number;
  totalKes: number;
  status: OrderStatus;
  stockDeducted: boolean;
}

export interface OrderInternalNotes {
  text: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtMs: number;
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
