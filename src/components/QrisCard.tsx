import { OUTLET_INFO } from '../data/menu';
import { formatRupiah } from '../lib/format';
import { QrCodeBox } from './QrCodeBox';

interface QrisCardProps {
  amount: number;
  orderCode?: string;
  compact?: boolean;
}

export function QrisCard({ amount, orderCode, compact = false }: QrisCardProps) {
  const qrisPayload = `00020101021226580014ID.CO.QRIS.WWW0118${OUTLET_INFO.qrisNmid}0215WARKOPANTHENG52045812530336054${Math.max(1000, Math.round(amount))}5802ID5923${OUTLET_INFO.qrisMerchant}6007JOMBANG62${orderCode ? `120508${orderCode}` : '0400'}6304`;

  return (
    <div className={`bg-white border border-[#E5E5E0] rounded-xl text-center ${compact ? 'p-4' : 'p-6'}`}>
      <div className="flex items-center justify-between border-b border-[#E5E5E0] pb-3 mb-4">
        <span className="font-display font-bold text-base tracking-tight text-[#171717]">
          QRIS
        </span>
        <span className="text-xs text-[#57534E] font-mono tabular-nums">
          NMID {OUTLET_INFO.qrisNmid}
        </span>
      </div>
      <div className="text-xs font-semibold text-[#171717] mb-3">
        {OUTLET_INFO.qrisMerchant}
      </div>
      <div className="inline-flex p-2.5 bg-white border border-[#E5E5E0] rounded-lg">
        <QrCodeBox
          value={qrisPayload}
          size={compact ? 168 : 200}
          level="M"
          alt={`QRIS pembayaran ${formatRupiah(amount)}`}
        />
      </div>
      <div className="mt-4 pt-3 border-t border-[#E5E5E0]">
        <div className="text-xs text-[#57534E]">Total Nominal QRIS</div>
        <div className="font-mono font-bold text-xl text-[#171717] tabular-nums mt-0.5">
          {formatRupiah(amount)}
        </div>
        <p className="text-xs text-[#78716C] mt-2 leading-relaxed">
          Tunjukkan bukti bayar QRIS beserta barcode pesanan ke kasir untuk konfirmasi.
        </p>
      </div>
    </div>
  );
}
