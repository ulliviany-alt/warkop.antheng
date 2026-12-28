import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Banknote,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Receipt,
  ScanLine,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { MENU_PRICE_BY_ID } from '../data/menu';
import {
  extractOrderCodeFromScan,
  formatRupiah,
  getFriendlyErrorMessage,
  getOrderStatusLabel,
  getOrderTypeLabel,
  getParkingLabel,
  getPaymentMethodLabel,
  parseRupiahInput,
} from '../lib/format';
import { confirmOrderPayment, fetchOrderByCode } from '../lib/orders';
import { OrderRecord } from '../types/order';

interface CashierScannerProps {
  pendingOrders: OrderRecord[];
  cashierName: string;
  initialScanCode?: string;
  onConsumeInitialScan?: () => void;
  onOrderConfirmed: (orderCode: string) => void;
  onOpenReceipt: (order: OrderRecord) => void;
}

const PRESET_MINUTES = [5, 10, 15, 20, 30];

export function CashierScanner({
  pendingOrders,
  cashierName,
  initialScanCode,
  onConsumeInitialScan,
  onOrderConfirmed,
  onOpenReceipt,
}: CashierScannerProps) {
  const [scanInput, setScanInput] = useState('');
  const [scanningCamera, setScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [prepMinutes, setPrepMinutes] = useState<number>(10);
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [confirming, setConfirming] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readerElementId = 'warkop-antheng-scanner';

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // Ignore scanner stop cleanup errors.
      }
    }
    setScanningCamera(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const lookupOrder = async (rawCode: string) => {
    const code = extractOrderCodeFromScan(rawCode);
    if (!code) return;
    setLookupError('');
    setSuccessMsg('');
    setLoadingLookup(true);
    try {
      const order = await fetchOrderByCode(code);
      if (!order) {
        setLookupError(`Pesanan dengan kode "${code}" tidak ditemukan.`);
        setSelectedOrder(null);
        return;
      }
      setSelectedOrder(order);
      setPrepMinutes(order.estimatedMinutes > 0 ? order.estimatedMinutes : 10);
      setCashReceivedInput(
        (order.cashReceived ?? 0) > 0 ? String(order.cashReceived) : '',
      );
      setScanInput('');
    } catch {
      setLookupError('Gagal membaca data pesanan. Periksa koneksi internet dan coba lagi.');
    } finally {
      setLoadingLookup(false);
    }
  };

  // Auto-load order if opened directly by scanning square QR code with HP kantor native camera
  useEffect(() => {
    if (!initialScanCode) return;
    void lookupOrder(initialScanCode);
    onConsumeInitialScan?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialScanCode]);

  const startCamera = async () => {
    setCameraError('');
    setLookupError('');
    setScanningCamera(true);
    // Allow container div to mount before attaching html5-qrcode
    window.setTimeout(async () => {
      try {
        const instance = new Html5Qrcode(readerElementId);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            await stopCamera();
            await lookupOrder(decodedText);
          },
          () => {
            // Ignore continuous frame decode misses.
          },
        );
      } catch {
        setCameraError(
          'Kamera tidak dapat diakses di browser ini. Anda bisa scan langsung dari kamera bawaan HP kantor atau ketik kode pesanan secara manual.',
        );
        setScanningCamera(false);
        scannerRef.current = null;
      }
    }, 60);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await lookupOrder(scanInput);
  };

  const parsedCash = parseRupiahInput(cashReceivedInput);
  const cashIsShort = selectedOrder ? parsedCash > 0 && parsedCash < selectedOrder.totalAmount : false;
  const calculatedChange =
    selectedOrder && parsedCash >= selectedOrder.totalAmount
      ? parsedCash - selectedOrder.totalAmount
      : 0;

  const getCashPresets = (total: number) => {
    const base = [
      { label: 'Uang Pas', value: total },
      { label: '20rb', value: 20_000 },
      { label: '50rb', value: 50_000 },
      { label: '100rb', value: 100_000 },
    ];
    const items = base.filter((p, idx) => idx === 0 || p.value > total);
    if (total > 100_000) {
      const next50k = Math.ceil(total / 50_000) * 50_000;
      if (next50k > total) {
        items.push({ label: `${next50k / 1000}rb`, value: next50k });
      }
    }
    return items;
  };

  const handleConfirmPayment = async () => {
    if (!selectedOrder) return;
    if (cashIsShort) {
      setLookupError(
        `Nominal uang tunai kurang ${formatRupiah(selectedOrder.totalAmount - parsedCash)}.`,
      );
      return;
    }
    setConfirming(true);
    setLookupError('');
    try {
      await confirmOrderPayment(
        selectedOrder.orderCode,
        prepMinutes,
        cashierName,
        parsedCash > 0
          ? { totalAmount: selectedOrder.totalAmount, cashReceived: parsedCash }
          : undefined,
      );
      const cashNote =
        parsedCash > 0
          ? ` Uang ${formatRupiah(parsedCash)}, kembali ${formatRupiah(calculatedChange)}.`
          : '';
      setSuccessMsg(
        `Pembayaran ${selectedOrder.orderCode} (${selectedOrder.customerName}) dikonfirmasi.${cashNote} Estimasi siap ${prepMinutes} menit.`,
      );
      onOrderConfirmed(selectedOrder.orderCode);
      setSelectedOrder(null);
      setCashReceivedInput('');
      inputRef.current?.focus();
    } catch (err) {
      setLookupError(
        getFriendlyErrorMessage(err, 'Gagal mengonfirmasi pembayaran.'),
      );
    } finally {
      setConfirming(false);
    }
  };

  const priceMismatchCount = selectedOrder
    ? selectedOrder.items.filter((item) => {
        const official = MENU_PRICE_BY_ID.get(item.menuId);
        return typeof official === 'number' && official !== item.price;
      }).length
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Scanner Input + Camera + Pending list */}
      <div className="lg:col-span-6 space-y-5">
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2 font-display font-bold text-lg text-[#171717]">
              <ScanLine className="w-5 h-5" />
              Scan Barcode / Kode Pesanan
            </div>
            <button
              type="button"
              onClick={() => (scanningCamera ? void stopCamera() : void startCamera())}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                scanningCamera
                  ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'bg-[#171717] text-white hover:bg-[#292524]'
              }`}
            >
              {scanningCamera ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              {scanningCamera ? 'Tutup Kamera' : 'Scan Kamera'}
            </button>
          </div>

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value.toUpperCase())}
                placeholder="Arahkan scanner barcode atau ketik ANT-..."
                autoFocus
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
              />
            </div>
            <button
              type="submit"
              disabled={loadingLookup}
              className="px-4 py-2.5 text-sm font-semibold bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {loadingLookup ? 'Mencari...' : 'Cari'}
            </button>
          </form>

          {scanningCamera && (
            <div className="mt-4 overflow-hidden rounded-xl border border-[#E5E5E0] bg-[#171717]">
              <div id={readerElementId} className="w-full min-h-[220px]" />
            </div>
          )}

          {cameraError && (
            <p className="mt-3 text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3">
              {cameraError}
            </p>
          )}

          {lookupError && (
            <p className="mt-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
              {lookupError}
            </p>
          )}

          {successMsg && (
            <div className="mt-3 flex items-start gap-2 text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>

        {/* Pending orders waiting to be scanned / paid */}
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E0]">
            <h3 className="font-display font-bold text-base text-[#171717]">
              Menunggu Scan / Pembayaran
            </h3>
            <span className="font-mono text-xs text-[#57534E] tabular-nums">
              {pendingOrders.length} pesanan
            </span>
          </div>

          {pendingOrders.length === 0 ? (
            <p className="text-sm text-[#78716C] py-6 text-center">
              Tidak ada pesanan baru yang menunggu pembayaran saat ini.
            </p>
          ) : (
            <div className="divide-y divide-[#F0F0EC] max-h-96 overflow-y-auto mt-1">
              {pendingOrders.map((order) => (
                <button
                  key={order.orderCode}
                  type="button"
                  onClick={() => {
                    setSelectedOrder(order);
                    setPrepMinutes(10);
                    setCashReceivedInput('');
                    setLookupError('');
                    setSuccessMsg('');
                  }}
                  className={`w-full py-3 px-2 -mx-2 text-left flex items-center justify-between gap-3 rounded-lg transition-colors ${
                    selectedOrder?.orderCode === order.orderCode
                      ? 'bg-[#EAB308]/15'
                      : 'hover:bg-[#F8F8F5]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
                      <span className="truncate">{order.customerName}</span>
                      <span className="text-[#78716C] font-normal">·</span>
                      <span className="font-mono text-xs text-[#57534E] tabular-nums">
                        {order.orderCode}
                      </span>
                    </div>
                    <div className="text-xs text-[#57534E] mt-0.5">
                      {getOrderTypeLabel(order.orderType)}
                      {order.orderType === 'dine_in' && order.tableNumber
                        ? ` (Meja ${order.tableNumber})`
                        : ''}{' '}
                      · {getPaymentMethodLabel(order.paymentMethod)} · {order.itemCount} item
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#171717] tabular-nums shrink-0">
                    {formatRupiah(order.totalAmount)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Scanned Order Verification & Payment Confirmation */}
      <div className="lg:col-span-6">
        {!selectedOrder ? (
          <div className="bg-white border border-[#E5E5E0] rounded-xl p-10 text-center">
            <ScanLine className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
            <h3 className="font-display font-bold text-lg text-[#171717]">
              Siap Memindai Pesanan
            </h3>
            <p className="text-sm text-[#57534E] mt-1 max-w-sm mx-auto leading-relaxed">
              Scan barcode pelanggan, ketik kode pesanan, atau klik salah satu pesanan di daftar menunggu pembayaran untuk memproses transaksi.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#171717] rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5E5E0]">
              <div>
                <div className="font-mono text-xs text-[#57534E] tabular-nums">
                  {selectedOrder.orderCode}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#171717] mt-0.5">
                  {selectedOrder.customerName}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mt-1">
                  <span className="inline-flex items-center gap-1 font-medium text-[#171717]">
                    {selectedOrder.orderType === 'dine_in' ? (
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                    ) : (
                      <ShoppingBag className="w-3.5 h-3.5" />
                    )}
                    {getOrderTypeLabel(selectedOrder.orderType)}
                    {selectedOrder.orderType === 'dine_in' && selectedOrder.tableNumber
                      ? ` · Meja ${selectedOrder.tableNumber}`
                      : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getPaymentMethodLabel(selectedOrder.paymentMethod)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getOrderStatusLabel(selectedOrder.status)}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                aria-label="Tutup detail pesanan"
                className="p-1.5 text-[#57534E] hover:text-[#171717] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {priceMismatchCount > 0 && (
              <div className="flex items-start gap-2.5 p-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Perhatian: Terdapat {priceMismatchCount} item yang harganya berbeda dari daftar menu resmi. Harap periksa nominal sebelum konfirmasi.
                </span>
              </div>
            )}

            <div className="divide-y divide-[#F0F0EC] max-h-60 overflow-y-auto">
              {selectedOrder.items.map((item, idx) => (
                <div
                  key={`${item.menuId}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm tabular-nums"
                >
                  <div>
                    <div className="font-medium text-[#171717]">{item.name}</div>
                    <div className="text-xs text-[#78716C]">
                      {item.qty} x {formatRupiah(item.price)}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-[#171717]">
                    {formatRupiah(item.price * item.qty)}
                  </div>
                </div>
              ))}
            </div>

            {selectedOrder.notes && (
              <div className="text-xs text-[#57534E] bg-[#F8F8F5] rounded-lg p-3">
                Catatan pelanggan:{' '}
                <strong className="text-[#171717]">{selectedOrder.notes}</strong>
              </div>
            )}

            {(selectedOrder.parkingFee ?? 0) > 0 && (
              <div className="flex items-center justify-between text-xs text-[#57534E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2 tabular-nums">
                <span className="font-medium text-[#92400E]">
                  Tambahan {getParkingLabel(selectedOrder.parkingType)}
                </span>
                <span className="font-mono font-bold text-[#92400E]">
                  +{formatRupiah(selectedOrder.parkingFee ?? 0)}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-[#E5E5E0] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#171717]">Total Tagihan</span>
              <span className="font-mono text-2xl font-bold text-[#171717] tabular-nums">
                {formatRupiah(selectedOrder.totalAmount)}
              </span>
            </div>

            {selectedOrder.status === 'pending_payment' ? (
              <div className="pt-2 space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#171717] mb-2">
                    <Clock className="w-3.5 h-3.5" />
                    Atur Estimasi Waktu Pesanan Selesai (menit)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_MINUTES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPrepMinutes(m)}
                        className={`px-3 py-2 text-xs font-mono font-semibold rounded-lg border transition-colors tabular-nums ${
                          prepMinutes === m
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-white text-[#171717] border-[#E5E5E0] hover:bg-[#F5F5F0]'
                        }`}
                      >
                        {m} mnt
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={prepMinutes}
                      onChange={(e) =>
                        setPrepMinutes(Math.max(1, Math.min(180, Number(e.target.value) || 1)))
                      }
                      aria-label="Estimasi menit kustom"
                      className="w-20 px-2.5 py-2 text-xs font-mono text-center bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                {/* Cash Received & Change Calculator */}
                <div className="p-3.5 bg-[#F8F8F5] border border-[#E5E5E0] rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="scanner-cash-input"
                      className="flex items-center gap-1.5 text-xs font-semibold text-[#171717]"
                    >
                      <Banknote className="w-4 h-4 text-[#15803D]" />
                      {selectedOrder.paymentMethod === 'cash'
                        ? 'Uang Tunai Pelanggan & Kembalian'
                        : 'Input Uang Tunai (opsional jika bayar tunai)'}
                    </label>
                    {parsedCash > 0 && (
                      <button
                        type="button"
                        onClick={() => setCashReceivedInput('')}
                        className="text-[11px] text-[#78716C] hover:text-[#171717] underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getCashPresets(selectedOrder.totalAmount).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setCashReceivedInput(String(preset.value));
                          setLookupError('');
                        }}
                        className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors tabular-nums ${
                          parsedCash === preset.value
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'bg-white text-[#171717] border-[#E5E5E0] hover:bg-[#EFEFEA]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <span className="text-xs font-mono text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2">
                      Rp
                    </span>
                    <input
                      id="scanner-cash-input"
                      type="text"
                      inputMode="numeric"
                      value={cashReceivedInput}
                      onChange={(e) => {
                        setCashReceivedInput(e.target.value);
                        setLookupError('');
                      }}
                      placeholder="Misal: 50000 atau 50k"
                      className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308] tabular-nums"
                    />
                  </div>
                  {parsedCash > 0 && (
                    <div
                      className={`rounded-lg px-3 py-2 text-xs font-mono tabular-nums flex items-center justify-between gap-2 ${
                        cashIsShort
                          ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                          : 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] font-bold'
                      }`}
                    >
                      {cashIsShort ? (
                        <>
                          <span>Uang kurang</span>
                          <span>{formatRupiah(selectedOrder.totalAmount - parsedCash)}</span>
                        </>
                      ) : (
                        <>
                          <span>Uang {formatRupiah(parsedCash)}</span>
                          <span>Kembali {formatRupiah(calculatedChange)}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleConfirmPayment}
                    disabled={confirming || cashIsShort}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] text-sm font-bold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {confirming
                      ? 'Mengonfirmasi...'
                      : `Konfirmasi Lunas (${getPaymentMethodLabel(selectedOrder.paymentMethod)})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(selectedOrder)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 bg-white border border-[#E5E5E0] text-sm font-medium text-[#171717] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
                  >
                    <Receipt className="w-4 h-4" />
                    Struk
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#15803D]">
                  Pesanan ini sudah dikonfirmasi lunas ({getOrderStatusLabel(selectedOrder.status)}).
                </span>
                <button
                  type="button"
                  onClick={() => onOpenReceipt(selectedOrder)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#171717] text-white text-xs font-semibold rounded-lg hover:bg-[#292524] whitespace-nowrap"
                >
                  <Receipt className="w-4 h-4" />
                  Buka Struk Kasir
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
