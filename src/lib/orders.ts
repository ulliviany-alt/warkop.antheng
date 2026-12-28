import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CartItem,
  OrderItem,
  OrderRecord,
  OrderType,
  ParkingType,
  PaymentMethod,
} from '../types/order';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  ORDER_CODE_PATTERN,
  extractOrderCodeFromScan,
  generateOrderCode,
  getParkingFee,
  getWibDateKeys,
} from './format';

const ORDERS_COLLECTION = 'orders';
const SETTINGS_COLLECTION = 'settings';
const CASHIER_SETTING_ID = 'cashier';
const LOCAL_HISTORY_KEY = 'warkop_antheng_customer_orders_v1';
const CASHIER_SESSION_KEY = 'warkop_antheng_cashier_session_v1';

export const DEFAULT_CASHIER_CODE = 'ANTHENG';

export interface CreateOrderInput {
  customerName: string;
  orderType: OrderType;
  tableNumber: string;
  notes: string;
  parkingType: ParkingType;
  paymentMethod: PaymentMethod;
  cart: CartItem[];
}

export interface CashierSession {
  name: string;
  unlockedAt: number;
}

export function getCashierSession(): CashierSession | null {
  try {
    const raw =
      localStorage.getItem(CASHIER_SESSION_KEY) ??
      sessionStorage.getItem(CASHIER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CashierSession;
    if (!parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCashierSession(name: string): CashierSession {
  const session: CashierSession = {
    name: name.trim().slice(0, 60) || 'Kasir',
    unlockedAt: Date.now(),
  };
  try {
    localStorage.setItem(CASHIER_SESSION_KEY, JSON.stringify(session));
    sessionStorage.removeItem(CASHIER_SESSION_KEY);
  } catch {
    try {
      sessionStorage.setItem(CASHIER_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage restriction.
    }
  }
  return session;
}

export function clearCashierSession() {
  try {
    localStorage.removeItem(CASHIER_SESSION_KEY);
  } catch {
    // Ignore storage restriction.
  }
  try {
    sessionStorage.removeItem(CASHIER_SESSION_KEY);
  } catch {
    // Ignore storage restriction.
  }
}

export async function verifyCashierCode(inputCode: string): Promise<boolean> {
  const normalized = inputCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!normalized || normalized.length < 4) return false;
  const docPath = `${SETTINGS_COLLECTION}/${CASHIER_SETTING_ID}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, CASHIER_SETTING_ID));
    if (!snap.exists()) {
      return normalized === DEFAULT_CASHIER_CODE;
    }
    const storedCode = String(snap.data()?.code ?? '').trim().toUpperCase();
    return Boolean(storedCode) && normalized === storedCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function updateCashierCode(
  currentCode: string,
  nextCode: string,
): Promise<void> {
  const cleanCurrent = currentCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanNext = nextCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleanNext.length < 4 || cleanNext.length > 20) {
    throw new Error('Kode kasir baru harus 4–20 karakter (huruf atau angka).');
  }
  const validCurrent = await verifyCashierCode(cleanCurrent);
  if (!validCurrent) {
    throw new Error('Kode kasir lama tidak sesuai.');
  }
  const docPath = `${SETTINGS_COLLECTION}/${CASHIER_SETTING_ID}`;
  try {
    await setDoc(doc(db, SETTINGS_COLLECTION, CASHIER_SETTING_ID), {
      code: cleanNext,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export function saveCustomerOrderId(orderCode: string) {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = [orderCode, ...list.filter((code) => code !== orderCode)].slice(0, 20);
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function loadCustomerOrderIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && ORDER_CODE_PATTERN.test(x))
      : [];
  } catch {
    return [];
  }
}

export async function createCustomerOrder(input: CreateOrderInput): Promise<OrderRecord> {
  const cleanName = input.customerName.trim().slice(0, 60);
  if (!cleanName) {
    throw new Error('Nama pesanan wajib diisi.');
  }
  if (input.cart.length === 0) {
    throw new Error('Pilih minimal satu menu sebelum memesan.');
  }
  if (input.cart.length > 40) {
    throw new Error('Maksimal 40 baris menu dalam satu pesanan.');
  }

  const orderItems: OrderItem[] = input.cart.map(({ item, qty }) => ({
    menuId: item.id.slice(0, 64),
    name: item.name.slice(0, 80),
    category: item.category.slice(0, 40),
    price: Math.round(item.price),
    qty: Math.min(99, Math.max(1, Math.round(qty))),
  }));

  const itemCount = orderItems.reduce((sum, i) => sum + i.qty, 0);
  if (itemCount < 1 || itemCount > 200) {
    throw new Error('Total jumlah item harus antara 1 sampai 200.');
  }

  const subtotalAmount = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const parkingFee = getParkingFee(input.parkingType);
  const totalAmount = subtotalAmount + parkingFee;
  if (totalAmount < 1000 || totalAmount > 50_000_000) {
    throw new Error('Total belanjaan tidak valid.');
  }

  const now = new Date();
  const orderCode = generateOrderCode(now);
  const { dayKey, monthKey, yearKey } = getWibDateKeys(now);
  const cleanTable =
    input.orderType === 'dine_in' ? input.tableNumber.trim().slice(0, 20) : '';
  const cleanNotes = input.notes.trim().slice(0, 200);

  const payload = {
    orderCode,
    customerName: cleanName,
    orderType: input.orderType,
    tableNumber: cleanTable,
    notes: cleanNotes,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'unpaid' as const,
    status: 'pending_payment' as const,
    items: orderItems,
    itemCount,
    totalAmount,
    parkingType: input.parkingType,
    parkingFee,
    estimatedMinutes: 0,
    estimatedReadyAtMs: 0,
    createdDayKey: dayKey,
    createdMonthKey: monthKey,
    createdYearKey: yearKey,
    cashierName: '',
    cashierUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await setDoc(doc(db, ORDERS_COLLECTION, orderCode), payload);
    saveCustomerOrderId(orderCode);
    return {
      ...payload,
      createdAt: { seconds: Math.floor(now.getTime() / 1000), nanoseconds: 0 },
      updatedAt: { seconds: Math.floor(now.getTime() / 1000), nanoseconds: 0 },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function fetchOrderByCode(rawCode: string): Promise<OrderRecord | null> {
  const code = extractOrderCodeFromScan(rawCode);
  if (!code || code.length < 6 || code.length > 32 || !ORDER_CODE_PATTERN.test(code)) {
    return null;
  }
  const docPath = `${ORDERS_COLLECTION}/${code}`;
  try {
    const snap = await getDoc(doc(db, ORDERS_COLLECTION, code));
    if (!snap.exists()) return null;
    return snap.data() as OrderRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function confirmOrderPayment(
  orderCode: string,
  estimatedMinutes: number,
  cashierName = 'Kasir',
  cashPayment?: { totalAmount: number; cashReceived: number },
) {
  const mins = Math.min(180, Math.max(1, Math.round(estimatedMinutes)));
  const readyAtMs = Math.floor(Date.now() + mins * 60_000);
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  const updatePayload: Record<string, unknown> = {
    paymentStatus: 'paid',
    status: 'preparing',
    estimatedMinutes: mins,
    estimatedReadyAtMs: readyAtMs,
    paidAt: serverTimestamp(),
    cashierName: cashierName.trim().slice(0, 60) || 'Kasir',
    cashierUid: 'cashier-pin',
    updatedAt: serverTimestamp(),
  };
  if (cashPayment && cashPayment.cashReceived > 0) {
    const received = Math.round(cashPayment.cashReceived);
    const total = Math.round(cashPayment.totalAmount);
    if (received < total) {
      throw new Error('Nominal uang diterima kurang dari total tagihan.');
    }
    updatePayload.cashReceived = received;
    updatePayload.changeAmount = received - total;
  }
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updateOrderCashPayment(
  orderCode: string,
  totalAmount: number,
  cashReceived: number,
) {
  const received = Math.max(0, Math.round(cashReceived));
  const total = Math.round(totalAmount);
  if (received > 0 && received < total) {
    throw new Error('Nominal uang diterima kurang dari total tagihan.');
  }
  const changeAmount = received > 0 ? received - total : 0;
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), {
      cashReceived: received,
      changeAmount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function adjustOrderEta(order: OrderRecord, deltaMinutes: number) {
  const now = Date.now();
  const baseMs = order.estimatedReadyAtMs > now ? order.estimatedReadyAtMs : now;
  const nextReadyAtMs = Math.max(now + 30_000, Math.floor(baseMs + deltaMinutes * 60_000));
  const remainingMins = Math.max(1, Math.min(180, Math.ceil((nextReadyAtMs - now) / 60_000)));
  const docPath = `${ORDERS_COLLECTION}/${order.orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, order.orderCode), {
      estimatedMinutes: remainingMins,
      estimatedReadyAtMs: nextReadyAtMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function markOrderReady(orderCode: string) {
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), {
      status: 'ready',
      estimatedReadyAtMs: 0,
      callingActive: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function setOrderCalling(orderCode: string, active: boolean) {
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), {
      callingActive: active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function markOrderCompleted(orderCode: string) {
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), {
      status: 'completed',
      callingActive: false,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function cancelOrder(orderCode: string) {
  const docPath = `${ORDERS_COLLECTION}/${orderCode}`;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, orderCode), {
      status: 'cancelled',
      callingActive: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}
