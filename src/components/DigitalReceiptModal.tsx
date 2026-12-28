import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Banknote, Check, CheckCircle2, Copy, Printer, X } from 'lucide-react';
import { OUTLET_INFO } from '../data/menu';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  buildCashierScanUrl,
  formatDateTimeWib,
  formatRupiah,
  getFriendlyErrorMessage,
  getOrderStatusLabel,
  getOrderTypeLabel,
  getParkingLabel,
  getPaymentMethodLabel,
  parseRupiahInput,
} from '../lib/format';
import { markOrderCompleted, updateOrderCashPayment } from '../lib/orders';
import { OrderRecord } from '../types/order';
import { BarcodeDisplay } from './BarcodeDisplay';
import { QrCodeBox } from './QrCodeBox';

interface DigitalReceiptModalProps {
  order: OrderRecord | null;
  roleLabel: 'Struk Pelanggan' | 'Struk Kasir';
  onClose: () => void;
}

function getCashPresets(totalAmount: number): { label: string; value: number }[] {
  const base = [
    { label: 'Uang Pas', value: totalAmount },
    { label: '20rb', value: 20_000 },
    { label: '50rb', value: 50_000 },
    { label: '100rb', value: 100_000 },
  ];
  const filtered = base.filter((p, idx) => idx === 0 || p.value > totalAmount);
  if (totalAmount > 100_000) {
    const rounded50k = Math.ceil(totalAmount / 50_000) * 50_000;
    if (rounded50k > totalAmount) {
      filtered.push({ label: `${rounded50k / 1000}rb`, value: rounded50k });
    }
  }
  return filtered;
}

export function DigitalReceiptModal({
  order,
  roleLabel,
  onClose,
}: DigitalReceiptModalProps) {
  const [liveOrder, setLiveOrder] = useState<OrderRecord | null>(order);
  const [copied, setCopied] = useState(false);

  // Cashier adjustment state
  const [cashInput, setCashInput] = useState<string>('');
  const [savingCash, setSavingCash] = useState(false);
  const [completingOrder, setCompletingOrder] = useState(false);
  const [cashMessage, setCashMessage] = useState('');
  const [cashError, setCashError] = useState('');

  useEffect(() => {
    setLiveOrder(order);
    setCashInput(
      order && (order.cashReceived ?? 0) > 0 ? String(order.cashReceived) : '',
    );
    setCashMessage('');
    setCashError('');
  }, [order?.orderCode]);

  // Real-time listener so customer & cashier digital receipts auto-update immediately
  useEffect(() => {
    if (!order?.orderCode) return;
    const docPath = `orders/${order.orderCode}`;
    const unsubscribe = onSnapshot(
      doc(db, 'orders', order.orderCode),
      (snap) => {
        if (!snap.exists()) return;
        const fresh = snap.data() as OrderRecord;
        setLiveOrder(fresh);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, docPath);
        } catch {
          // Structured error logged.
        }
      },
    );
    return unsubscribe;
  }, [order?.orderCode]);

  const presets = useMemo(
    () => (liveOrder ? getCashPresets(liveOrder.totalAmount) : []),
    [liveOrder],
  );

  if (!liveOrder) return null;

  const parsedCash = parseRupiahInput(cashInput);
  const previewChange = parsedCash >= liveOrder.totalAmount ? parsedCash - liveOrder.totalAmount : 0;
  const cashIsShort = parsedCash > 0 && parsedCash < liveOrder.totalAmount;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(liveOrder.orderCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors in restricted frames.
    }
  };

  const handleSaveCash = async () => {
    setCashError('');
    setCashMessage('');
    if (cashIsShort) {
      setCashError(`Nominal uang kurang ${formatRupiah(liveOrder.totalAmount - parsedCash)}.`);
      return;
    }
    setSavingCash(true);
    try {
      await updateOrderCashPayment(liveOrder.orderCode, liveOrder.totalAmount, parsedCash);
      setCashMessage(
        parsedCash > 0
          ? `Struk diperbarui: Uang ${formatRupiah(parsedCash)} · Kembali ${formatRupiah(previewChange)}.`
          : 'Rincian uang tunai dihapus dari struk.',
      );
    } catch (err) {
      setCashError(
        getFriendlyErrorMessage(err, 'Gagal memperbarui uang & kembalian.'),
      );
    } finally {
      setSavingCash(false);
    }
  };

  const handleCompleteFromReceipt = async () => {
    setCashError('');
    setCashMessage('');
    setCompletingOrder(true);
    try {
      await markOrderCompleted(liveOrder.orderCode);
      setCashMessage('Pesanan ditandai selesai diserahkan.');
    } catch (err) {
      setCashError(
        getFriendlyErrorMessage(err, 'Gagal menyelesaikan pesanan.'),
      );
    } finally {
      setCompletingOrder(false);
    }
  };

  const canEditCash =
    roleLabel === 'Struk Kasir' &&
    liveOrder.status !== 'cancelled';

  const canCompleteFromReceipt =
    roleLabel === 'Struk Kasir' &&
    liveOrder.paymentStatus === 'paid' &&
    (liveOrder.status === 'ready' || liveOrder.status === 'preparing');

  const savedCashReceived = liveOrder.cashReceived ?? 0;
  const savedChangeAmount =
    savedCashReceived >= liveOrder.totalAmount
      ? (liveOrder.changeAmount ?? savedCashReceived - liveOrder.totalAmount)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Struk digital ${liveOrder.orderCode}`}
    >
      <div
        className="w-full max-w-md bg-[#F8F8F5] rounded-xl border border-[#E5E5E0] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal toolbar */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 bg-white border-b border-[#E5E5E0]">
          <span className="text-sm font-semibold text-[#171717]">{roleLabel}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#171717] border border-[#E5E5E0] rounded-lg hover:bg-[#F8F8F5] transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Disalin' : 'Salin Kode'}
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#171717] bg-[#EAB308] rounded-lg hover:bg-[#CA8A04] hover:text-white transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              onClick={onClose}
              aria-label="Tutup struk"
              className="p-1.5 text-[#57534E] hover:text-[#171717] rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Paper */}
        <div className="p-5 max-h-[82vh] overflow-y-auto space-y-4">
          {/* Cashier Cash & Change Editor (hidden on print & hidden from customer) */}
          {canEditCash && (
            <div className="no-print bg-white border border-[#E5E5E0] rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                <Banknote className="w-4 h-4 text-[#15803D]" />
                Sesuaikan Uang Bayar &amp; Kembalian
              </div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setCashInput(String(p.value));
                      setCashError('');
                      setCashMessage('');
                    }}
                    className={`px-2.5 py-1.5 text-xs font-mono font-semibold rounded-md border transition-colors tabular-nums ${
                      parsedCash === p.value
                        ? 'bg-[#171717] text-white border-[#171717]'
                        : 'bg-[#F8F8F5] text-[#171717] border-[#E5E5E0] hover:bg-[#EFEFEA]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="text-xs font-mono text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cashInput}
                    onChange={(e) => {
                      setCashInput(e.target.value);
                      setCashError('');
                      setCashMessage('');
                    }}
                    placeholder="Misal: 50000 atau 50k"
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308] tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  disabled={savingCash || cashIsShort}
                  onClick={() => void handleSaveCash()}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#15803D] hover:bg-[#166534] text-white rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {savingCash ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
              {parsedCash > 0 && (
                <div
                  className={`text-xs font-mono tabular-nums ${
                    cashIsShort ? 'text-[#B91C1C]' : 'text-[#15803D] font-semibold'
                  }`}
                >
                  {cashIsShort
                    ? `Kurang ${formatRupiah(liveOrder.totalAmount - parsedCash)}`
                    : `Uang ${formatRupiah(parsedCash)} · Kembali ${formatRupiah(previewChange)}`}
                </div>
              )}
              {cashError && (
                <div className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-2.5 py-1.5">
                  {cashError}
                </div>
              )}
              {cashMessage && (
                <div className="text-[11px] text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md px-2.5 py-1.5">
                  {cashMessage}
                </div>
              )}
              <p className="text-[10px] text-[#78716C] leading-snug">
                Perubahan otomatis langsung tampil di struk digital pelanggan.
              </p>
              {canCompleteFromReceipt && (
                <button
                  type="button"
                  disabled={completingOrder}
                  onClick={() => void handleCompleteFromReceipt()}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#171717] hover:bg-[#292524] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {completingOrder ? 'Menyelesaikan...' : 'Selesai Diserahkan'}
                </button>
              )}
            </div>
          )}

          <div
            id="printable-receipt"
            className="bg-white border border-[#E5E5E0] rounded-lg px-6 py-6 text-[#171717] font-mono text-xs"
          >
            {/* Brand header */}
            <div className="text-center pb-4 border-b border-dashed border-[#A8A29E]">
              <div className="font-display font-bold text-xl tracking-tight text-[#171717]">
                {OUTLET_INFO.name.toUpperCase()}
              </div>
              <div className="text-[11px] font-sans text-[#57534E] mt-1">
                {OUTLET_INFO.address}
              </div>
              <div className="text-[11px] font-sans text-[#78716C] mt-0.5">
                {OUTLET_INFO.hours}
              </div>
              <div className="mt-2.5 text-[11px] font-semibold tracking-wider text-[#171717]">
                {roleLabel.toUpperCase()}
              </div>
            </div>

            {/* Order meta */}
            <div className="py-3.5 border-b border-dashed border-[#A8A29E] space-y-1.5 tabular-nums">
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Kode Pesanan</span>
                <span className="font-bold text-[#171717]">{liveOrder.orderCode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Waktu</span>
                <span>{formatDateTimeWib(liveOrder.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Atas Nama</span>
                <span className="font-semibold text-right">{liveOrder.customerName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Layanan</span>
                <span className="font-semibold">
                  {getOrderTypeLabel(liveOrder.orderType)}
                  {liveOrder.orderType === 'dine_in' && liveOrder.tableNumber
                    ? ` (Meja ${liveOrder.tableNumber})`
                    : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Pembayaran</span>
                <span>
                  {getPaymentMethodLabel(liveOrder.paymentMethod)} ·{' '}
                  <strong className={liveOrder.paymentStatus === 'paid' ? 'text-[#15803D]' : 'text-[#B45309]'}>
                    {liveOrder.paymentStatus === 'paid' ? 'LUNAS' : 'BELUM BAYAR'}
                  </strong>
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#57534E]">Status</span>
                <span>{getOrderStatusLabel(liveOrder.status)}</span>
              </div>
              {liveOrder.cashierName && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#57534E]">Kasir</span>
                  <span className="truncate max-w-[180px]">{liveOrder.cashierName}</span>
                </div>
              )}
              {liveOrder.estimatedMinutes > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#57534E]">Estimasi Siap</span>
                  <span>{liveOrder.estimatedMinutes} menit</span>
                </div>
              )}
            </div>

            {/* Line items */}
            <div className="py-3.5 border-b border-dashed border-[#A8A29E] space-y-2">
              {liveOrder.items.map((item, idx) => (
                <div key={`${item.menuId}-${idx}`} className="tabular-nums">
                  <div className="font-medium text-[#171717] font-sans text-xs">
                    {item.name}
                  </div>
                  <div className="flex justify-between text-[11px] text-[#57534E] mt-0.5">
                    <span>
                      {item.qty} x {formatRupiah(item.price)}
                    </span>
                    <span className="text-[#171717] font-medium">
                      {formatRupiah(item.price * item.qty)}
                    </span>
                  </div>
                </div>
              ))}
              {liveOrder.notes && (
                <div className="pt-2 text-[11px] font-sans text-[#57534E]">
                  Catatan: <span className="text-[#171717]">{liveOrder.notes}</span>
                </div>
              )}
            </div>

            {/* Total + Cash & Change */}
            <div className="py-3.5 border-b border-dashed border-[#A8A29E] space-y-1.5 tabular-nums">
              <div className="flex justify-between text-[#57534E]">
                <span>Total Item</span>
                <span>{liveOrder.itemCount} pcs</span>
              </div>
              {(liveOrder.parkingFee ?? 0) > 0 && (
                <>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Subtotal Menu</span>
                    <span>{formatRupiah(liveOrder.totalAmount - (liveOrder.parkingFee ?? 0))}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>{getParkingLabel(liveOrder.parkingType)}</span>
                    <span>{formatRupiah(liveOrder.parkingFee ?? 0)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-base font-bold text-[#171717] pt-1">
                <span>TOTAL</span>
                <span>{formatRupiah(liveOrder.totalAmount)}</span>
              </div>

              {savedCashReceived > 0 && (
                <div className="pt-2 mt-2 border-t border-dotted border-[#D6D3D1] space-y-1">
                  <div className="flex justify-between text-[#171717]">
                    <span>Uang Bayar</span>
                    <span className="font-semibold">{formatRupiah(savedCashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-[#15803D] font-bold">
                    <span>Kembali</span>
                    <span>{formatRupiah(savedChangeAmount)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Scannable Square QR & Linear Barcode */}
            <div className="pt-4 pb-3 flex flex-col items-center gap-3 text-center">
              <div className="text-[10px] font-sans font-semibold text-[#171717]">
                Scan Barcode Kotak di HP Kasir
              </div>
              <div className="p-2 bg-white border-2 border-[#171717] rounded-lg inline-flex">
                <QrCodeBox
                  value={buildCashierScanUrl(liveOrder.orderCode)}
                  size={156}
                  level="M"
                  alt={`QR Code pesanan ${liveOrder.orderCode}`}
                />
              </div>
              <BarcodeDisplay value={liveOrder.orderCode} height={42} width={1.5} />
              <div className="text-[10px] font-sans text-[#57534E] leading-snug">
                Scan dengan kamera HP kantor atau sebutkan kode <strong>{liveOrder.orderCode}</strong>.
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-dashed border-[#A8A29E] text-center font-sans text-[11px] text-[#57534E] leading-relaxed">
              <div>Terima kasih sudah nongkrong di</div>
              <div className="font-semibold text-[#171717]">Warkop Antheng Jombang</div>
              <div className="text-[10px] text-[#78716C] mt-1">
                Simpan struk digital ini sebagai bukti pesanan.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
