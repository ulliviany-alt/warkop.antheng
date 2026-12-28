import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Clock,
  Copy,
  PlusCircle,
  Receipt,
  Search,
  UtensilsCrossed,
  ShoppingBag,
  Volume2,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  startPickupAnnouncementLoop,
  stopPickupAnnouncementLoop,
  unlockAnnouncementAudio,
} from '../lib/announcement';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  buildCashierScanUrl,
  formatCountdown,
  formatDateTimeWib,
  formatRupiah,
  getOrderStatusLabel,
  getOrderTypeLabel,
  getParkingLabel,
  getPaymentMethodLabel,
} from '../lib/format';
import { fetchOrderByCode } from '../lib/orders';
import { OrderRecord } from '../types/order';
import { BarcodeDisplay } from './BarcodeDisplay';
import { QrCodeBox } from './QrCodeBox';
import { QrisCard } from './QrisCard';

interface CustomerOrderTrackerProps {
  orderCode: string;
  initialOrder?: OrderRecord | null;
  recentOrderCodes: string[];
  onSelectOrderCode: (code: string) => void;
  onOpenReceipt: (order: OrderRecord) => void;
  onBackToMenu: () => void;
}

const STEPS = [
  { key: 'pending_payment', label: 'Menunggu Bayar' },
  { key: 'preparing', label: 'Disiapkan' },
  { key: 'ready', label: 'Siap Diambil' },
  { key: 'completed', label: 'Selesai' },
] as const;

export function CustomerOrderTracker({
  orderCode,
  initialOrder,
  recentOrderCodes,
  onSelectOrderCode,
  onOpenReceipt,
  onBackToMenu,
}: CustomerOrderTrackerProps) {
  const [order, setOrder] = useState<OrderRecord | null>(initialOrder ?? null);
  const [loading, setLoading] = useState(!initialOrder);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const prevStatusRef = useRef<string | null>(initialOrder?.status ?? null);

  // Real-time Firestore listener for THIS single order code
  useEffect(() => {
    if (!orderCode) return;
    setLoading(true);
    setErrorMsg('');
    const docPath = `orders/${orderCode}`;
    const unsubscribe = onSnapshot(
      doc(db, 'orders', orderCode),
      (snap) => {
        setLoading(false);
        if (!snap.exists()) {
          setOrder(null);
          setErrorMsg(`Pesanan dengan kode ${orderCode} tidak ditemukan.`);
          return;
        }
        const data = snap.data() as OrderRecord;
        // Trigger repeating pickup chime/voice & notification when transitioning into 'ready'
        if (prevStatusRef.current && prevStatusRef.current !== 'ready' && data.status === 'ready') {
          startPickupAnnouncementLoop([data.customerName]);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification('Pesanan Siap Diambil!', {
                body: `Pesanan atas nama ${data.customerName} (${data.orderCode}) di Warkop Antheng Jombang sudah selesai.`,
              });
            } catch {
              // Ignore browser notification restrictions inside iframes.
            }
          }
        }
        prevStatusRef.current = data.status;
        setOrder(data);
      },
      (err) => {
        setLoading(false);
        setErrorMsg('Gagal memuat status pesanan secara langsung.');
        try {
          handleFirestoreError(err, OperationType.GET, docPath);
        } catch {
          // Already logged structured error context.
        }
      },
    );
    return unsubscribe;
  }, [orderCode]);

  // Smooth 1-second local clock tick for live countdown (zero Firestore reads)
  useEffect(() => {
    if (!order || order.status !== 'preparing' || !order.estimatedReadyAtMs) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [order]);

  // Auto-ring pickup voice while order status is 'ready', stop automatically when cashier completes it
  useEffect(() => {
    if (order?.status === 'ready') {
      startPickupAnnouncementLoop([order.customerName]);
    } else {
      stopPickupAnnouncementLoop();
    }
  }, [order?.status, order?.customerName]);

  useEffect(() => {
    return () => {
      stopPickupAnnouncementLoop();
    };
  }, []);

  const handleEnableNotifications = async () => {
    unlockAnnouncementAudio();
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      // Ignore permission dialog issues.
    }
  };

  const handleCopyCode = async () => {
    unlockAnnouncementAudio();
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions.
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualCode.trim().toUpperCase();
    if (!trimmed) return;
    const found = await fetchOrderByCode(trimmed);
    if (!found) {
      setErrorMsg(`Kode pesanan ${trimmed} tidak ditemukan. Periksa kembali kode Anda.`);
      return;
    }
    setManualCode('');
    onSelectOrderCode(found.orderCode);
  };

  const remainingMs =
    order && order.status === 'preparing' && order.estimatedReadyAtMs > 0
      ? order.estimatedReadyAtMs - nowMs
      : 0;

  const activeStepIndex = order
    ? STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#171717] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Pesan Menu Lagi
        </button>

        <form onSubmit={handleLookup} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              placeholder="Cek kode (ANT-...)"
              className="pl-9 pr-3 py-2 text-xs font-mono bg-white border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308] w-44 sm:w-52"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold text-[#171717] bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
          >
            Lacak
          </button>
        </form>
      </div>

      {loading && (
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-10 text-center">
          <div className="text-sm text-[#57534E]">Memuat status pesanan Anda...</div>
        </div>
      )}

      {!loading && errorMsg && !order && (
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#B91C1C] mb-4">{errorMsg}</p>
          <button
            onClick={onBackToMenu}
            className="px-5 py-2.5 text-sm font-semibold bg-[#171717] text-white rounded-lg hover:bg-[#292524] transition-colors"
          >
            Kembali ke Daftar Menu
          </button>
        </div>
      )}

      {!loading && order && (
        <div className="space-y-6">
          {/* Status Alert Banner for Ready / Preparing / Cancelled */}
          {order.status === 'ready' && (
            <div className="bg-[#15803D] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <BellRing className="w-7 h-7 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                    Pesanan Sudah Selesai!
                  </h2>
                  <p className="text-sm text-white/90 mt-1">
                    Pesanan atas nama <strong>{order.customerName}</strong> ({order.orderCode}) siap diambil di meja kasir Warkop Antheng.
                  </p>
                  <p className="text-xs font-semibold text-[#FEF08A] mt-2 inline-flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    Panggilan otomatis aktif sampai pesanan selesai diserahkan.
                  </p>
                </div>
              </div>
              <button
                onClick={() => onOpenReceipt(order)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-[#15803D] text-sm font-semibold rounded-lg hover:bg-[#F0FDF4] transition-colors whitespace-nowrap shrink-0"
              >
                <Receipt className="w-4 h-4" />
                Struk Digital
              </button>
            </div>
          )}

          {order.status === 'preparing' && (
            <div className="bg-[#171717] text-white rounded-xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <div className="text-xs font-medium text-[#EAB308] mb-1">
                    Pembayaran Dikonfirmasi · Sedang Diproses
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {remainingMs > 0
                      ? 'Pesanan Anda sedang disiapkan'
                      : 'Pesanan segera selesai'}
                  </h2>
                  <p className="text-sm text-white/75 mt-1.5">
                    {remainingMs > 0
                      ? `Perkiraan awal ${order.estimatedMinutes} menit. Waktu bisa berubah otomatis mengikuti antrean kasir.`
                      : 'Estimasi waktu telah tercapai. Mohon tunggu panggilan singkat dari kasir.'}
                  </p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-6 py-4 text-center shrink-0">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-white/70 mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    Sisa Waktu
                  </div>
                  <div className="font-mono text-3xl sm:text-4xl font-bold text-[#EAB308] tabular-nums">
                    {formatCountdown(remainingMs)}
                  </div>
                </div>
              </div>

              {notifPermission === 'default' && (
                <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-white/80">
                    Aktifkan notifikasi browser agar langsung diberi tahu saat pesanan selesai.
                  </span>
                  <button
                    onClick={handleEnableNotifications}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#171717] bg-[#EAB308] rounded-lg hover:bg-[#FACC15] transition-colors whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    Aktifkan Notifikasi
                  </button>
                </div>
              )}
            </div>
          )}

          {order.status === 'completed' && (
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#15803D] mb-1">Pesanan Selesai</div>
                <h2 className="font-display text-xl font-bold text-[#171717]">
                  Terima kasih sudah berkunjung, {order.customerName}!
                </h2>
                <p className="text-sm text-[#57534E] mt-1">
                  Pesanan Anda telah diserahkan. Struk digital tetap dapat dilihat atau dicetak kapan saja.
                </p>
              </div>
              <button
                onClick={() => onOpenReceipt(order)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
              >
                <Receipt className="w-4 h-4" />
                Lihat Struk
              </button>
            </div>
          )}

          {order.status === 'cancelled' && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-6">
              <h2 className="font-display text-lg font-bold text-[#991B1B]">
                Pesanan Dibatalkan
              </h2>
              <p className="text-sm text-[#B91C1C] mt-1">
                Pesanan {order.orderCode} telah dibatalkan oleh kasir. Silakan buat pesanan baru bila diperlukan.
              </p>
            </div>
          )}

          {/* Stepper progress */}
          {order.status !== 'cancelled' && (
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
              <div className="grid grid-cols-4 gap-2">
                {STEPS.map((step, idx) => {
                  const isDone = activeStepIndex > idx || order.status === 'completed';
                  const isActive = activeStepIndex === idx;
                  return (
                    <div key={step.key} className="text-center">
                      <div
                        className={`h-1.5 rounded-full mb-2 transition-colors ${
                          isDone || isActive ? 'bg-[#EAB308]' : 'bg-[#E5E5E0]'
                        }`}
                      />
                      <div
                        className={`text-xs font-medium ${
                          isDone || isActive ? 'text-[#171717] font-semibold' : 'text-[#78716C]'
                        }`}
                      >
                        {step.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Main ticket grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Barcode & Payment ticket */}
            <div className="lg:col-span-7 bg-white border border-[#E5E5E0] rounded-xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5E5E0]">
                <div>
                  <div className="text-xs text-[#57534E]">Kode Pembayaran Kasir</div>
                  <div className="flex items-center gap-2.5 mt-1">
                    <h3 className="font-mono text-2xl font-bold text-[#171717] tabular-nums tracking-tight">
                      {order.orderCode}
                    </h3>
                    <button
                      onClick={handleCopyCode}
                      className="p-1.5 text-[#57534E] hover:text-[#171717] border border-[#E5E5E0] rounded-md transition-colors"
                      aria-label="Salin kode pesanan"
                    >
                      {copied ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#57534E]">Status</div>
                  <div className="text-sm font-semibold text-[#171717] mt-0.5">
                    {getOrderStatusLabel(order.status)}
                  </div>
                </div>
              </div>

              <div className="py-6 flex flex-col items-center justify-center border-b border-[#E5E5E0] gap-4">
                <div className="text-center">
                  <div className="text-xs font-semibold text-[#171717]">
                    Barcode Kotak (QR) · Mudah di-scan HP Kasir
                  </div>
                  <p className="text-[11px] text-[#78716C] mt-0.5">
                    {order.status === 'pending_payment'
                      ? 'Arahkan kamera HP kantor/kasir ke kotak ini untuk konfirmasi pembayaran.'
                      : 'Simpan barcode kotak ini sebagai bukti pengambilan pesanan.'}
                  </p>
                </div>

                <div className="p-3 bg-white border-2 border-[#171717] rounded-xl inline-flex items-center justify-center">
                  <QrCodeBox
                    value={buildCashierScanUrl(order.orderCode)}
                    size={208}
                    level="M"
                    alt={`Barcode kotak pesanan ${order.orderCode}`}
                  />
                </div>

                <div className="w-full pt-3 border-t border-dashed border-[#E5E5E0] flex flex-col items-center gap-1">
                  <span className="text-[10px] text-[#78716C]">
                    Barcode garis (untuk scanner USB / manual)
                  </span>
                  <BarcodeDisplay value={order.orderCode} height={46} width={1.6} />
                </div>
              </div>

              <div className="pt-4 grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
                <div>
                  <div className="text-xs text-[#78716C]">Nama Pesanan</div>
                  <div className="font-semibold text-[#171717] mt-0.5">{order.customerName}</div>
                </div>
                <div>
                  <div className="text-xs text-[#78716C]">Pilihan Layanan</div>
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#171717] mt-0.5">
                    {order.orderType === 'dine_in' ? (
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                    ) : (
                      <ShoppingBag className="w-3.5 h-3.5" />
                    )}
                    {getOrderTypeLabel(order.orderType)}
                    {order.orderType === 'dine_in' && order.tableNumber
                      ? ` · Meja ${order.tableNumber}`
                      : ''}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#78716C]">Metode Pembayaran</div>
                  <div className="font-semibold text-[#171717] mt-0.5">
                    {getPaymentMethodLabel(order.paymentMethod)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#78716C]">Waktu Pesan</div>
                  <div className="font-mono text-xs text-[#171717] mt-1 tabular-nums">
                    {formatDateTimeWib(order.createdAt)}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onOpenReceipt(order)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#EAB308] text-[#171717] text-sm font-semibold rounded-lg hover:bg-[#CA8A04] hover:text-white transition-colors whitespace-nowrap"
                >
                  <Receipt className="w-4 h-4" />
                  Buka Struk Digital
                </button>
                <button
                  onClick={onBackToMenu}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#E5E5E0] text-[#171717] text-sm font-medium rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  Tambah Pesanan Baru
                </button>
              </div>
            </div>

            {/* Right column: QRIS (if unpaid QRIS) + Order summary */}
            <div className="lg:col-span-5 space-y-5">
              {order.paymentMethod === 'qris' && order.paymentStatus === 'unpaid' && (
                <QrisCard amount={order.totalAmount} orderCode={order.orderCode} compact />
              )}

              <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
                <h4 className="font-display font-bold text-base text-[#171717] pb-3 border-b border-[#E5E5E0]">
                  Rincian Pesanan ({order.itemCount} item)
                </h4>
                <div className="divide-y divide-[#F0F0EC]">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.menuId}-${idx}`}
                      className="py-2.5 flex items-start justify-between gap-3 text-sm tabular-nums"
                    >
                      <div>
                        <div className="font-medium text-[#171717]">{item.name}</div>
                        <div className="text-xs text-[#78716C]">
                          {item.qty} x {formatRupiah(item.price)}
                        </div>
                      </div>
                      <div className="font-mono font-semibold text-[#171717] shrink-0">
                        {formatRupiah(item.price * item.qty)}
                      </div>
                    </div>
                  ))}
                </div>
                {order.notes && (
                  <div className="mt-3 pt-3 border-t border-[#E5E5E0] text-xs text-[#57534E]">
                    Catatan: <span className="text-[#171717]">{order.notes}</span>
                  </div>
                )}
                {(order.parkingFee ?? 0) > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#F0F0EC] flex items-center justify-between text-xs text-[#57534E] tabular-nums">
                    <span>{getParkingLabel(order.parkingType)}</span>
                    <span className="font-mono font-semibold text-[#171717]">
                      +{formatRupiah(order.parkingFee ?? 0)}
                    </span>
                  </div>
                )}
                <div className="mt-3 pt-3 border-t border-[#E5E5E0] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#171717]">Total Belanja</span>
                  <span className="font-mono text-lg font-bold text-[#171717] tabular-nums">
                    {formatRupiah(order.totalAmount)}
                  </span>
                </div>
                {(order.cashReceived ?? 0) > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-dashed border-[#E5E5E0] space-y-1 text-xs tabular-nums">
                    <div className="flex items-center justify-between text-[#57534E]">
                      <span>Uang Bayar</span>
                      <span className="font-mono font-semibold text-[#171717]">
                        {formatRupiah(order.cashReceived ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#15803D] font-bold">
                      <span>Kembali</span>
                      <span className="font-mono">
                        {formatRupiah(
                          order.changeAmount ??
                            Math.max(0, (order.cashReceived ?? 0) - order.totalAmount),
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent orders placed on this device */}
          {recentOrderCodes.length > 1 && (
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
              <div className="text-xs font-semibold text-[#57534E] mb-3">
                Riwayat Pesanan di Perangkat Ini
              </div>
              <div className="flex flex-wrap gap-2">
                {recentOrderCodes.map((code) => (
                  <button
                    key={code}
                    onClick={() => onSelectOrderCode(code)}
                    className={`px-3 py-1.5 font-mono text-xs rounded-lg border transition-colors whitespace-nowrap tabular-nums ${
                      code === order.orderCode
                        ? 'bg-[#171717] text-white border-[#171717]'
                        : 'bg-[#F8F8F5] text-[#171717] border-[#E5E5E0] hover:bg-[#EFEFEA]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
