import { OrderStatus, OrderType, ParkingType, PaymentMethod, TimestampLike } from '../types/order';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getWibDateKeys(date: Date = new Date()): {
  dayKey: string;
  monthKey: string;
  yearKey: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return {
    dayKey: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    yearKey: year,
  };
}

export function generateOrderCode(now: Date = new Date()): string {
  const { dayKey } = getWibDateKeys(now);
  const compactDate = dayKey.slice(2).replace(/-/g, '');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const randomBytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomBytes);
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[randomBytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `ANT-${compactDate}-${suffix}`;
}

export function timestampToDate(ts?: TimestampLike | null): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') {
    return new Date(ts.seconds * 1000 + Math.floor((ts.nanoseconds ?? 0) / 1e6));
  }
  return null;
}

export function formatDateTimeWib(ts?: TimestampLike | Date | null): string {
  const date = ts instanceof Date ? ts : timestampToDate(ts);
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeOnlyWib(ts?: TimestampLike | Date | null): string {
  const date = ts instanceof Date ? ts : timestampToDate(ts);
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '00:00';
  const totalSec = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function getOrderTypeLabel(type: OrderType): string {
  return type === 'dine_in' ? 'Makan di Sini' : 'Bawa Pulang';
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return method === 'qris' ? 'QRIS' : 'Cash (Tunai)';
}

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending_payment':
      return 'Menunggu Pembayaran';
    case 'preparing':
      return 'Sedang Disiapkan';
    case 'ready':
      return 'Siap Diambil';
    case 'completed':
      return 'Selesai';
    case 'cancelled':
      return 'Dibatalkan';
  }
}

export function playReadyChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.5);
    });
  } catch {
    // Ignore audio context autoplay restrictions silently.
  }
}

export function getParkingFee(type?: ParkingType): number {
  if (type === 'bike') return 2000;
  if (type === 'car') return 3000;
  return 0;
}

export function getParkingLabel(type?: ParkingType): string {
  if (type === 'bike') return 'Parkir Sepeda / Motor';
  if (type === 'car') return 'Parkir Mobil';
  return 'Tanpa Kendaraan';
}

export function formatFullDateId(dayKey: string): string {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 5, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export const ORDER_CODE_PATTERN = /^[A-Z0-9-]+$/;

export function buildCashierScanUrl(orderCode: string): string {
  if (typeof window === 'undefined') return orderCode;
  return `${window.location.origin}/?kasirScan=${encodeURIComponent(orderCode)}`;
}

export function extractOrderCodeFromScan(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const fromParam =
        url.searchParams.get('kasirScan') ||
        url.searchParams.get('order') ||
        url.searchParams.get('code');
      if (fromParam) return fromParam.trim().toUpperCase();
    }
  } catch {
    // Fallback to raw code parsing below.
  }
  const match = trimmed.toUpperCase().match(/ANT-[A-Z0-9]{6}-[A-Z0-9]{4}/);
  if (match) return match[0];
  return trimmed.toUpperCase();
}

export const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatNumberId(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(amount)));
}

export function parseRupiahInput(raw: string): number {
  const cleaned = raw.trim().toLowerCase().replace(/^rp\.?\s*/, '');
  if (!cleaned) return 0;

  // Support shorthand like "50k", "50rb", "50ribu", "1.5k"
  const shortMatch = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*(k|rb|ribu)$/);
  if (shortMatch) {
    const num = Number(shortMatch[1].replace(',', '.'));
    if (Number.isFinite(num) && num > 0) {
      return Math.round(num * 1000);
    }
  }

  // Otherwise strip all non-digits so "50.000", "50,000", "50000" all parse to 50000
  const digits = cleaned.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const value = Number(digits);
  return Number.isFinite(value) ? Math.min(50_000_000, Math.round(value)) : 0;
}

export function getFriendlyErrorMessage(err: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    const inner = String(parsed?.error ?? '');
    if (/permission|insufficient/i.test(inner)) {
      return 'Izin menyimpan ke database ditolak. Coba muat ulang halaman atau periksa koneksi.';
    }
    if (/offline|network|unavailable/i.test(inner)) {
      return 'Koneksi internet terputus. Periksa jaringan lalu coba lagi.';
    }
    if (inner) return inner;
  } catch {
    // Plain error message
  }
  if (/permission|insufficient/i.test(raw)) {
    return 'Izin menyimpan ke database ditolak. Coba muat ulang halaman.';
  }
  if (/offline|network|unavailable/i.test(raw)) {
    return 'Koneksi internet terputus. Periksa jaringan lalu coba lagi.';
  }
  return raw.length > 160 ? fallback : raw;
}

