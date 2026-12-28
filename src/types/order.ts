export type OrderType = 'dine_in' | 'takeaway';
export type ParkingType = 'none' | 'bike' | 'car';
export type PaymentMethod = 'qris' | 'cash';
export type PaymentStatus = 'unpaid' | 'paid';
export type OrderStatus =
  | 'pending_payment'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  recommended?: boolean;
}

export type MenuCategory =
  | 'Dhaharan'
  | 'Cemilan'
  | 'Mie Antheng'
  | 'Pizza'
  | 'Milk Based'
  | 'Seger-Seger'
  | 'Unjukan'
  | 'Es Kopsu'
  | 'Donat';

export interface OrderItem {
  menuId: string;
  name: string;
  category: string;
  price: number;
  qty: number;
}

export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  toDate?: () => Date;
  toMillis?: () => number;
}

export interface OrderRecord {
  orderCode: string;
  customerName: string;
  orderType: OrderType;
  tableNumber: string;
  notes: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  items: OrderItem[];
  itemCount: number;
  totalAmount: number;
  parkingType?: ParkingType;
  parkingFee?: number;
  cashReceived?: number;
  changeAmount?: number;
  callingActive?: boolean;
  estimatedMinutes: number;
  estimatedReadyAtMs: number;
  createdDayKey: string;
  createdMonthKey: string;
  createdYearKey: string;
  cashierName: string;
  cashierUid: string;
  paidAt?: TimestampLike | null;
  completedAt?: TimestampLike | null;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface CartItem {
  item: MenuItem;
  qty: number;
}
