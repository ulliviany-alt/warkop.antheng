import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  Minus,
  Plus,
  Receipt,
  ScanLine,
  ShoppingBag,
  UtensilsCrossed,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  formatCountdown,
  formatFullDateId,
  formatRupiah,
  formatTimeOnlyWib,
  getFriendlyErrorMessage,
  getOrderTypeLabel,
  getParkingLabel,
  getPaymentMethodLabel,
  getWibDateKeys,
  timestampToDate,
} from '../lib/format';
import {
  CashierSession,
  adjustOrderEta,
  cancelOrder,
  clearCashierSession,
  getCashierSession,
  markOrderCompleted,
  markOrderReady,
  saveCashierSession,
  updateCashierCode,
  verifyCashierCode,
} from '../lib/orders';
import { OrderRecord } from '../types/order';
import { CashierRecap } from './CashierRecap';
import { CashierScanner } from './CashierScanner';

interface CashierViewProps {
  initialScanCode?: string;
  onConsumeInitialScan?: () => void;
  onOpenReceipt: (order: OrderRecord) => void;
}

type CashierTab = 'queue' | 'scan' | 'recap';

export function CashierView({
  initialScanCode,
  onConsumeInitialScan,
  onOpenReceipt,
}: CashierViewProps) {
  const [session, setSession] = useState<CashierSession | null>(() => getCashierSession());
  const [codeInput, setCodeInput] = useState('');
  const [shiftNameInput, setShiftNameInput] = useState('Kasir');
  const [loginError, setLoginError] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Change code modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [savingCode, setSavingCode] = useState(false);

  const [tab, setTab] = useState<CashierTab>(initialScanCode ? 'scan' : 'queue');
  const [activeOrders, setActiveOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [actionBusyCode, setActionBusyCode] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [recapFocusDayKey, setRecapFocusDayKey] = useState<string | undefined>(undefined);
  const [autoCompletedNotice, setAutoCompletedNotice] = useState<string>('');

  // Switch directly to scan tab when opened via HP kantor native camera QR scan
  useEffect(() => {
    if (initialScanCode) {
      setTab('scan');
    }
  }, [initialScanCode]);

  // Real-time listener for active orders (pending_payment, preparing, ready)
  useEffect(() => {
    if (!session) {
      setActiveOrders([]);
      return;
    }
    setLoadingOrders(true);
    const liveQuery = query(
      collection(db, 'orders'),
      where('status', 'in', ['pending_payment', 'preparing', 'ready']),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      liveQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as OrderRecord);
        list.sort((a, b) => {
          const da = timestampToDate(a.createdAt)?.getTime() ?? 0;
          const dbMs = timestampToDate(b.createdAt)?.getTime() ?? 0;
          return dbMs - da;
        });
        setActiveOrders(list);
        setLoadingOrders(false);
      },
      (err) => {
        setLoadingOrders(false);
        setActionError(
          getFriendlyErrorMessage(err, 'Gagal memuat antrean pesanan secara real-time.'),
        );
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        } catch {
          // Structured error logged.
        }
      },
    );
    return unsubscribe;
  }, [session]);

  // Local 1-second timer for active countdown badges
  useEffect(() => {
    if (tab !== 'queue') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [tab]);

  const pendingOrders = useMemo(
    () => activeOrders.filter((o) => o.status === 'pending_payment'),
    [activeOrders],
  );
  const preparingOrders = useMemo(
    () => activeOrders.filter((o) => o.status === 'preparing'),
    [activeOrders],
  );
  const readyOrders = useMemo(
    () => activeOrders.filter((o) => o.status === 'ready'),
    [activeOrders],
  );

  const handleCodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setVerifying(true);
    try {
      const ok = await verifyCashierCode(codeInput);
      if (!ok) {
        setLoginError('Kode kasir salah. Silakan periksa kembali kode akses outlet.');
        return;
      }
      const nextSession = saveCashierSession(shiftNameInput);
      setSession(nextSession);
      setCodeInput('');
    } catch {
      setLoginError('Gagal memverifikasi kode kasir. Periksa koneksi internet.');
    } finally {
      setVerifying(false);
    }
  };

  const handleLogout = () => {
    clearCashierSession();
    setSession(null);
  };

  const handleChangeCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    setSettingsMsg('');
    setSavingCode(true);
    try {
      await updateCashierCode(oldCode, newCode);
      setSettingsMsg('Kode kasir berhasil diperbarui.');
      setOldCode('');
      setNewCode('');
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'Gagal memperbarui kode kasir.',
      );
    } finally {
      setSavingCode(false);
    }
  };

  const runAction = async (orderCode: string, fn: () => Promise<void>) => {
    setActionError('');
    setActionBusyCode(orderCode);
    try {
      await fn();
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err, `Gagal memproses pesanan ${orderCode}.`),
      );
    } finally {
      setActionBusyCode(null);
    }
  };

  const handleMarkReady = async (order: OrderRecord) => {
    await runAction(order.orderCode, async () => {
      await markOrderReady(order.orderCode);
    });
  };

  const handleCompleteAndRecap = async (order: OrderRecord) => {
    await runAction(order.orderCode, async () => {
      await markOrderCompleted(order.orderCode);
      const targetDay = order.createdDayKey || getWibDateKeys(new Date()).dayKey;
      setRecapFocusDayKey(targetDay);
      setAutoCompletedNotice(
        `Pesanan atas nama ${order.customerName} (${order.orderCode}) selesai dan otomatis masuk rekap ${formatFullDateId(targetDay)}.`,
      );
      setTab('recap');
    });
  };

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-8">
          <div className="w-12 h-12 rounded-xl bg-[#171717] text-[#EAB308] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#171717] text-center">
            Masuk Kasir dengan Kode
          </h2>
          <p className="text-sm text-[#57534E] mt-1.5 text-center leading-relaxed">
            Masukkan kode akses kasir untuk membuka scanner barcode kotak, antrean pesanan, dan rekap penjualan di HP kantor.
          </p>

          {initialScanCode && (
            <div className="mt-4 p-3 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg text-center">
              Kode pesanan <strong className="font-mono">{initialScanCode}</strong> siap dibuka setelah kode kasir dimasukkan.
            </div>
          )}

          <form onSubmit={handleCodeLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="cashier-code-input"
                className="block text-xs font-semibold text-[#171717] mb-1.5"
              >
                Kode Kasir
              </label>
              <input
                id="cashier-code-input"
                type="password"
                autoComplete="off"
                autoFocus
                required
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value.toUpperCase());
                  setLoginError('');
                }}
                placeholder="Masukkan kode kasir"
                className="w-full px-4 py-3 text-center font-mono text-lg tracking-widest bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
              />
            </div>

            <div>
              <label
                htmlFor="cashier-shift-name"
                className="block text-xs font-semibold text-[#171717] mb-1.5"
              >
                Nama Kasir / Shift (opsional)
              </label>
              <input
                id="cashier-shift-name"
                type="text"
                maxLength={60}
                value={shiftNameInput}
                onChange={(e) => setShiftNameInput(e.target.value)}
                placeholder="Misal: Kasir Malam"
                className="w-full px-4 py-2.5 text-sm bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
              />
            </div>

            {loginError && (
              <div className="p-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full py-3 px-4 bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] font-semibold text-sm rounded-lg transition-colors disabled:opacity-60"
            >
              {verifying ? 'Memeriksa Kode...' : 'Buka Dashboard Kasir'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Cashier header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E5E5E0]">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#171717]">
            Dashboard Kasir
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Kasir aktif: <strong className="text-[#171717]">{session.name}</strong>
            <span aria-hidden="true"> · </span>
            {pendingOrders.length} menunggu bayar · {preparingOrders.length} diproses · {readyOrders.length} siap diambil
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFEFEA] rounded-lg">
            <button
              onClick={() => setTab('queue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'queue'
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#57534E] hover:text-[#171717]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Antrean ({preparingOrders.length + readyOrders.length})
            </button>
            <button
              onClick={() => setTab('scan')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'scan'
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#57534E] hover:text-[#171717]'
              }`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              Scan ({pendingOrders.length})
            </button>
            <button
              onClick={() => setTab('recap')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'recap'
                  ? 'bg-white text-[#171717] shadow-xs'
                  : 'text-[#57534E] hover:text-[#171717]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Rekap
            </button>
          </div>

          <button
            onClick={() => {
              setSettingsError('');
              setSettingsMsg('');
              setSettingsOpen(true);
            }}
            title="Ubah kode akses kasir"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#171717] bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Kode
          </button>

          <button
            onClick={handleLogout}
            title="Keluar kasir"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] bg-white border border-[#E5E5E0] rounded-lg hover:text-[#171717] hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </div>

      {/* Action error banner (never swallow Firestore failures silently) */}
      {actionError && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Tutup pesan error"
            className="p-1 text-[#991B1B] hover:bg-[#FEE2E2] rounded-md shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Silent cashier indicator: ringing only plays on customer devices */}
      {readyOrders.length > 0 && (
        <div
          role="status"
          className="bg-[#15803D] text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#166534]"
        >
          <div className="flex items-start gap-3">
            <Volume2 className="w-6 h-6 shrink-0 mt-0.5 text-[#FEF08A]" />
            <div>
              <div className="font-display font-bold text-base sm:text-lg leading-snug">
                Nada Dering Aktif di HP Pelanggan ({readyOrders.length} Pesanan Siap Diambil)
              </div>
              <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                Menunggu diambil: {readyOrders.map((o) => o.customerName).join(', ')} · Suara hanya berbunyi di perangkat pelanggan dan berhenti otomatis saat Anda menekan Selesai Diserahkan.
              </p>
            </div>
          </div>
          {tab !== 'queue' && (
            <button
              onClick={() => setTab('queue')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white text-[#171717] hover:bg-[#FEF08A] text-xs sm:text-sm font-bold rounded-lg transition-colors shrink-0 whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              Selesaikan Pesanan
            </button>
          )}
        </div>
      )}

      {/* TAB: SCANNER */}
      {tab === 'scan' && (
        <CashierScanner
          pendingOrders={pendingOrders}
          cashierName={session.name}
          initialScanCode={initialScanCode}
          onConsumeInitialScan={onConsumeInitialScan}
          onOrderConfirmed={() => {
            setTab('queue');
          }}
          onOpenReceipt={onOpenReceipt}
        />
      )}

      {/* TAB: RECAP */}
      {tab === 'recap' && (
        <CashierRecap
          onOpenReceipt={onOpenReceipt}
          focusDayKey={recapFocusDayKey}
          autoCompletedNotice={autoCompletedNotice}
          onBackToQueue={() => {
            setAutoCompletedNotice('');
            setTab('queue');
          }}
        />
      )}

      {/* TAB: LIVE QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-8">
          {pendingOrders.length > 0 && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-[#92400E]">
                Ada <strong>{pendingOrders.length} pesanan baru</strong> menunggu scan &amp; konfirmasi pembayaran di kasir.
              </div>
              <button
                onClick={() => setTab('scan')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#171717] text-white text-xs font-semibold rounded-lg hover:bg-[#292524] whitespace-nowrap"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Buka Scanner Kasir
              </button>
            </div>
          )}

          {/* Section 1: Sedang Disiapkan */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-[#171717]">
                Pesanan Lunas · Sedang Disiapkan ({preparingOrders.length})
              </h3>
            </div>

            {loadingOrders ? (
              <div className="bg-white border border-[#E5E5E0] rounded-xl p-8 text-center text-sm text-[#78716C]">
                Memuat antrean langsung...
              </div>
            ) : preparingOrders.length === 0 ? (
              <div className="bg-white border border-[#E5E5E0] rounded-xl p-8 text-center">
                <p className="text-sm text-[#57534E]">
                  Belum ada pesanan lunas yang sedang disiapkan.
                </p>
                <button
                  onClick={() => setTab('scan')}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#EAB308] text-[#171717] rounded-lg"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  Scan Pesanan Pelanggan
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {preparingOrders.map((order) => {
                  const remainingMs =
                    order.estimatedReadyAtMs > 0 ? order.estimatedReadyAtMs - nowMs : 0;
                  const overdue = remainingMs <= 0;
                  const busy = actionBusyCode === order.orderCode;

                  return (
                    <div
                      key={order.orderCode}
                      className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                        overdue ? 'border-[#D97706]' : 'border-[#E5E5E0]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#F0F0EC]">
                          <div>
                            <div className="font-mono text-xs text-[#78716C] tabular-nums">
                              {order.orderCode} · {formatTimeOnlyWib(order.createdAt)}
                            </div>
                            <h4 className="font-display font-bold text-xl text-[#171717] mt-0.5">
                              {order.customerName}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-[#57534E] mt-1">
                              <span className="inline-flex items-center gap-1 font-medium text-[#171717]">
                                {order.orderType === 'dine_in' ? (
                                  <UtensilsCrossed className="w-3.5 h-3.5" />
                                ) : (
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                )}
                                {getOrderTypeLabel(order.orderType)}
                                {order.orderType === 'dine_in' && order.tableNumber
                                  ? ` · Meja ${order.tableNumber}`
                                  : ''}
                              </span>
                              <span>·</span>
                              <span>{getPaymentMethodLabel(order.paymentMethod)}</span>
                              {(order.parkingFee ?? 0) > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#A16207] font-medium">
                                    {getParkingLabel(order.parkingType)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-[11px] text-[#78716C]">Sisa Waktu</div>
                            <div
                              className={`font-mono text-xl font-bold tabular-nums ${
                                overdue ? 'text-[#D97706]' : 'text-[#171717]'
                              }`}
                            >
                              {formatCountdown(remainingMs)}
                            </div>
                          </div>
                        </div>

                        <ul className="py-3 space-y-1 text-xs text-[#171717]">
                          {order.items.map((item, idx) => (
                            <li key={`${item.menuId}-${idx}`} className="flex justify-between gap-2">
                              <span>
                                <strong className="font-mono">{item.qty}x</strong> {item.name}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {order.notes && (
                          <p className="text-xs text-[#57534E] bg-[#F8F8F5] rounded-lg px-3 py-2 mb-2">
                            Catatan: {order.notes}
                          </p>
                        )}
                        {(order.cashReceived ?? 0) > 0 && (
                          <div className="text-xs font-mono text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-1.5 mb-2 flex items-center justify-between tabular-nums">
                            <span>Uang {formatRupiah(order.cashReceived ?? 0)}</span>
                            <span className="font-bold">
                              Kembali{' '}
                              {formatRupiah(
                                order.changeAmount ??
                                  Math.max(0, (order.cashReceived ?? 0) - order.totalAmount),
                              )}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-[#F0F0EC]">
                        <div>
                          <div className="text-[11px] font-medium text-[#78716C] mb-1.5">
                            Ubah Estimasi Waktu (otomatis tampil di layar pelanggan)
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            <button
                              disabled={busy}
                              onClick={() => void runAction(order.orderCode, () => adjustOrderEta(order, -5))}
                              className="inline-flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-mono font-semibold bg-[#F8F8F5] border border-[#E5E5E0] rounded-md hover:bg-[#EFEFEA] disabled:opacity-50"
                            >
                              <Minus className="w-3 h-3" />5m
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => void runAction(order.orderCode, () => adjustOrderEta(order, -2))}
                              className="inline-flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-mono font-semibold bg-[#F8F8F5] border border-[#E5E5E0] rounded-md hover:bg-[#EFEFEA] disabled:opacity-50"
                            >
                              <Minus className="w-3 h-3" />2m
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => void runAction(order.orderCode, () => adjustOrderEta(order, 5))}
                              className="inline-flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-mono font-semibold bg-[#F8F8F5] border border-[#E5E5E0] rounded-md hover:bg-[#EFEFEA] disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />5m
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => void runAction(order.orderCode, () => adjustOrderEta(order, 10))}
                              className="inline-flex items-center justify-center gap-0.5 py-1.5 text-[11px] font-mono font-semibold bg-[#F8F8F5] border border-[#E5E5E0] rounded-md hover:bg-[#EFEFEA] disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />10m
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            disabled={busy}
                            onClick={() => void handleMarkReady(order)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            Siap Diambil
                          </button>
                          <button
                            onClick={() => onOpenReceipt(order)}
                            title="Atur uang bayar, kembalian & lihat struk"
                            className="p-2.5 bg-white border border-[#E5E5E0] text-[#171717] rounded-lg hover:bg-[#F5F5F0]"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => void runAction(order.orderCode, () => cancelOrder(order.orderCode))}
                            title="Batalkan Pesanan"
                            className="p-2.5 bg-white border border-[#E5E5E0] text-[#78716C] hover:text-[#B91C1C] rounded-lg hover:bg-[#FEF2F2]"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: Ready for Pickup */}
          {readyOrders.length > 0 && (
            <section>
              <h3 className="font-display font-bold text-lg text-[#171717] mb-4">
                Siap Diambil Pelanggan ({readyOrders.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {readyOrders.map((order) => {
                  const busy = actionBusyCode === order.orderCode;
                  return (
                    <div
                      key={order.orderCode}
                      className="bg-[#DCFCE7] border border-[#15803D] rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                              <Volume2 className="w-3.5 h-3.5" />
                              Dering berbunyi di HP pelanggan
                            </div>
                            <h4 className="font-display font-bold text-xl text-[#171717] mt-0.5">
                              {order.customerName}
                            </h4>
                            <div className="text-xs text-[#57534E] font-mono mt-0.5 tabular-nums">
                              {order.orderCode} · {getOrderTypeLabel(order.orderType)}
                              {order.orderType === 'dine_in' && order.tableNumber
                                ? ` · Meja ${order.tableNumber}`
                                : ''}
                            </div>
                          </div>
                          <div className="font-mono font-bold text-sm text-[#171717] tabular-nums">
                            {formatRupiah(order.totalAmount)}
                          </div>
                        </div>

                        {(order.cashReceived ?? 0) > 0 && (
                          <div className="mt-3 text-xs font-mono text-[#166534] bg-white/80 border border-[#86EFAC] rounded-lg px-3 py-1.5 flex items-center justify-between tabular-nums">
                            <span>Uang {formatRupiah(order.cashReceived ?? 0)}</span>
                            <span className="font-bold">
                              Kembali{' '}
                              {formatRupiah(
                                order.changeAmount ??
                                  Math.max(0, (order.cashReceived ?? 0) - order.totalAmount),
                              )}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          disabled={busy}
                          onClick={() => void handleCompleteAndRecap(order)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#171717] hover:bg-[#292524] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {busy ? 'Memproses...' : 'Selesai Diserahkan'}
                        </button>
                        <button
                          onClick={() => onOpenReceipt(order)}
                          title="Atur uang bayar, kembalian & lihat struk"
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white border border-[#86EFAC] text-xs font-semibold text-[#171717] rounded-lg hover:bg-white/70 whitespace-nowrap"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Uang / Struk
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Change Cashier Code Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSettingsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Ubah Kode Kasir"
        >
          <div
            className="w-full max-w-sm bg-white border border-[#E5E5E0] rounded-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg text-[#171717]">
                Ubah Kode Kasir
              </h3>
              <button
                onClick={() => setSettingsOpen(false)}
                aria-label="Tutup"
                className="p-1 text-[#57534E] hover:text-[#171717]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleChangeCode} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  Kode Lama
                </label>
                <input
                  type="password"
                  required
                  value={oldCode}
                  onChange={(e) => setOldCode(e.target.value.toUpperCase())}
                  placeholder="Masukkan kode saat ini"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171717] mb-1">
                  Kode Baru (4–20 huruf/angka)
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={20}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="Misal: WARKOP2027"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg"
                />
              </div>
              {settingsError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-2.5">
                  {settingsError}
                </p>
              )}
              {settingsMsg && (
                <p className="text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-2.5">
                  {settingsMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={savingCode}
                className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-lg hover:bg-[#292524] disabled:opacity-60"
              >
                {savingCode ? 'Menyimpan...' : 'Simpan Kode Baru'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
