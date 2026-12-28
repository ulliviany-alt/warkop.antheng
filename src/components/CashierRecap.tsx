import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { ArrowLeft, Calendar, Download, Receipt, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  MONTH_NAMES_ID,
  formatDateTimeWib,
  formatFullDateId,
  formatRupiah,
  getOrderStatusLabel,
  getOrderTypeLabel,
  getParkingLabel,
  getPaymentMethodLabel,
  getWibDateKeys,
  timestampToDate,
} from '../lib/format';
import { OrderRecord } from '../types/order';

interface CashierRecapProps {
  onOpenReceipt: (order: OrderRecord) => void;
  focusDayKey?: string;
  autoCompletedNotice?: string;
  onBackToQueue?: () => void;
}

type RecapPeriod = 'daily' | 'monthly' | 'yearly';
type TypeFilter = 'all' | 'dine_in' | 'takeaway';
type PaymentFilter = 'all' | 'qris' | 'cash';

export function CashierRecap({
  onOpenReceipt,
  focusDayKey,
  autoCompletedNotice,
  onBackToQueue,
}: CashierRecapProps) {
  const initialKeys = useMemo(() => getWibDateKeys(new Date()), []);
  const [period, setPeriod] = useState<RecapPeriod>('daily');
  const [dayValue, setDayValue] = useState(focusDayKey || initialKeys.dayKey);
  const [monthValue, setMonthValue] = useState(initialKeys.monthKey);
  const [yearValue, setYearValue] = useState(initialKeys.yearKey);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [search, setSearch] = useState('');

  // When an order is marked completed, auto-focus Daily Recap on that date
  useEffect(() => {
    if (focusDayKey) {
      setPeriod('daily');
      setDayValue(focusDayKey);
    }
  }, [focusDayKey]);

  // Real-time listener for the selected period so completed orders appear instantly
  useEffect(() => {
    setLoading(true);
    setErrorMsg('');
    const field =
      period === 'daily'
        ? 'createdDayKey'
        : period === 'monthly'
          ? 'createdMonthKey'
          : 'createdYearKey';
    const val =
      period === 'daily' ? dayValue : period === 'monthly' ? monthValue : yearValue;

    const liveQuery = query(
      collection(db, 'orders'),
      where(field, '==', val),
      limit(500),
    );
    const unsubscribe = onSnapshot(
      liveQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as OrderRecord);
        rows.sort((a, b) => {
          const da = timestampToDate(a.completedAt ?? a.createdAt)?.getTime() ?? 0;
          const dbMs = timestampToDate(b.completedAt ?? b.createdAt)?.getTime() ?? 0;
          return dbMs - da;
        });
        setOrders(rows);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setErrorMsg('Gagal memuat rekap transaksi secara real-time.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        } catch {
          // Structured error logged.
        }
      },
    );
    return unsubscribe;
  }, [period, dayValue, monthValue, yearValue]);

  // Only count PAID, non-cancelled orders in revenue recap
  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled'),
    [orders],
  );

  const summary = useMemo(() => {
    let totalRevenue = 0;
    let totalParkingFee = 0;
    let bikeCount = 0;
    let carCount = 0;
    let dineInCount = 0;
    let dineInRevenue = 0;
    let takeawayCount = 0;
    let takeawayRevenue = 0;
    let qrisCount = 0;
    let qrisRevenue = 0;
    let cashCount = 0;
    let cashRevenue = 0;

    for (const o of paidOrders) {
      totalRevenue += o.totalAmount;
      const pFee = o.parkingFee ?? 0;
      totalParkingFee += pFee;
      if (o.parkingType === 'bike') bikeCount += 1;
      if (o.parkingType === 'car') carCount += 1;

      if (o.orderType === 'dine_in') {
        dineInCount += 1;
        dineInRevenue += o.totalAmount;
      } else {
        takeawayCount += 1;
        takeawayRevenue += o.totalAmount;
      }
      if (o.paymentMethod === 'qris') {
        qrisCount += 1;
        qrisRevenue += o.totalAmount;
      } else {
        cashCount += 1;
        cashRevenue += o.totalAmount;
      }
    }

    return {
      totalCount: paidOrders.length,
      totalRevenue,
      totalParkingFee,
      bikeCount,
      carCount,
      dineInCount,
      dineInRevenue,
      takeawayCount,
      takeawayRevenue,
      qrisCount,
      qrisRevenue,
      cashCount,
      cashRevenue,
    };
  }, [paidOrders]);

  const chartData = useMemo(() => {
    if (period === 'yearly') {
      const buckets = MONTH_NAMES_ID.map((label) => ({
        label,
        dineIn: 0,
        takeaway: 0,
      }));
      for (const o of paidOrders) {
        const monthIdx = Number(o.createdMonthKey.slice(5, 7)) - 1;
        if (monthIdx >= 0 && monthIdx < 12) {
          if (o.orderType === 'dine_in') buckets[monthIdx].dineIn += o.totalAmount;
          else buckets[monthIdx].takeaway += o.totalAmount;
        }
      }
      return buckets;
    }

    if (period === 'monthly') {
      const map = new Map<string, { label: string; dineIn: number; takeaway: number }>();
      for (const o of paidOrders) {
        const day = o.createdDayKey.slice(8, 10);
        const existing = map.get(day) ?? { label: day, dineIn: 0, takeaway: 0 };
        if (o.orderType === 'dine_in') existing.dineIn += o.totalAmount;
        else existing.takeaway += o.totalAmount;
        map.set(day, existing);
      }
      return Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, v]) => v);
    }

    // Daily: 4-hour blocks in WIB
    const blocks = [
      { label: '00–04', start: 0, end: 4, dineIn: 0, takeaway: 0 },
      { label: '04–08', start: 4, end: 8, dineIn: 0, takeaway: 0 },
      { label: '08–12', start: 8, end: 12, dineIn: 0, takeaway: 0 },
      { label: '12–16', start: 12, end: 16, dineIn: 0, takeaway: 0 },
      { label: '16–20', start: 16, end: 20, dineIn: 0, takeaway: 0 },
      { label: '20–24', start: 20, end: 24, dineIn: 0, takeaway: 0 },
    ];
    for (const o of paidOrders) {
      const dt = timestampToDate(o.createdAt);
      const hourStr = dt
        ? new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            hour12: false,
          }).format(dt)
        : '12';
      const hr = Number(hourStr) % 24;
      const idx = Math.min(5, Math.floor(hr / 4));
      if (o.orderType === 'dine_in') blocks[idx].dineIn += o.totalAmount;
      else blocks[idx].takeaway += o.totalAmount;
    }
    return blocks;
  }, [paidOrders, period]);

  const filteredTableOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (typeFilter !== 'all' && o.orderType !== typeFilter) return false;
      if (paymentFilter !== 'all' && o.paymentMethod !== paymentFilter) return false;
      if (
        q &&
        !o.orderCode.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, typeFilter, paymentFilter, search]);

  const handleExportCsv = () => {
    const header = [
      'Kode Pesanan',
      'Waktu Pesan',
      'Waktu Selesai',
      'Nama Pelanggan',
      'Layanan',
      'No Meja',
      'Kendaraan',
      'Biaya Parkir (IDR)',
      'Metode Bayar',
      'Status Bayar',
      'Status Pesanan',
      'Jumlah Item',
      'Total (IDR)',
    ];
    const lines = [header.join(',')];
    for (const o of filteredTableOrders) {
      const row = [
        o.orderCode,
        `"${formatDateTimeWib(o.createdAt)}"`,
        `"${o.completedAt ? formatDateTimeWib(o.completedAt) : '-'}"`,
        `"${o.customerName.replace(/"/g, '""')}"`,
        getOrderTypeLabel(o.orderType),
        `"${o.tableNumber}"`,
        `"${getParkingLabel(o.parkingType)}"`,
        o.parkingFee ?? 0,
        getPaymentMethodLabel(o.paymentMethod),
        o.paymentStatus === 'paid' ? 'Lunas' : 'Belum Bayar',
        getOrderStatusLabel(o.status),
        o.itemCount,
        o.totalAmount,
      ];
      lines.push(row.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const suffix =
      period === 'daily' ? dayValue : period === 'monthly' ? monthValue : yearValue;
    a.href = url;
    a.download = `rekap-warkop-antheng-${period}-${suffix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dineInShare =
    summary.totalRevenue > 0
      ? Math.round((summary.dineInRevenue / summary.totalRevenue) * 100)
      : 0;
  const takeawayShare = summary.totalRevenue > 0 ? 100 - dineInShare : 0;

  return (
    <div className="space-y-6">
      {autoCompletedNotice && (
        <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-[#166534] font-medium">{autoCompletedNotice}</div>
          {onBackToQueue && (
            <button
              onClick={onBackToQueue}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#86EFAC] text-[#166534] rounded-lg hover:bg-white/70 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Antrean
            </button>
          )}
        </div>
      )}

      {/* Period Selector & Full Date Display */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E5E5E0] rounded-xl p-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F5F5F0] rounded-lg w-fit">
            {(
              [
                { key: 'daily', label: 'Harian' },
                { key: 'monthly', label: 'Bulanan' },
                { key: 'yearly', label: 'Tahunan' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                onClick={() => setPeriod(item.key)}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  period === item.key
                    ? 'bg-white text-[#171717] shadow-xs'
                    : 'text-[#57534E] hover:text-[#171717]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {period === 'daily' && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#57534E]">
              <Calendar className="w-3.5 h-3.5 text-[#A16207]" />
              <span>Rekap tanggal:</span>
              <strong className="text-[#171717]">{formatFullDateId(dayValue)}</strong>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {period === 'daily' && (
            <>
              <button
                onClick={() => setDayValue(getWibDateKeys(new Date()).dayKey)}
                className="px-3 py-2 text-xs font-semibold bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg hover:bg-[#EFEFEA] whitespace-nowrap"
              >
                Hari Ini
              </button>
              <input
                type="date"
                value={dayValue}
                onChange={(e) => setDayValue(e.target.value)}
                className="px-3 py-2 text-xs font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg tabular-nums"
              />
            </>
          )}
          {period === 'monthly' && (
            <input
              type="month"
              value={monthValue}
              onChange={(e) => setMonthValue(e.target.value)}
              className="px-3 py-2 text-xs font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg tabular-nums"
            />
          )}
          {period === 'yearly' && (
            <select
              value={yearValue}
              onChange={(e) => setYearValue(e.target.value)}
              className="px-3 py-2 text-xs font-mono bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg tabular-nums"
            >
              {['2025', '2026', '2027', '2028'].map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={handleExportCsv}
            disabled={filteredTableOrders.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#171717] text-white rounded-lg hover:bg-[#292524] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh CSV
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
          {errorMsg}
        </div>
      )}

      {/* Separated Recap KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#171717] text-white rounded-xl p-5">
          <div className="text-xs text-white/70">Total Omzet Lunas</div>
          <div className="font-mono text-2xl font-bold text-[#EAB308] tabular-nums mt-1.5">
            {formatRupiah(summary.totalRevenue)}
          </div>
          <div className="text-xs text-white/70 mt-2 tabular-nums">
            {summary.totalCount} transaksi terbayar
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
            <UtensilsCrossed className="w-3.5 h-3.5 text-[#A16207]" />
            Makan di Sini
          </div>
          <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums mt-1.5">
            {formatRupiah(summary.dineInRevenue)}
          </div>
          <div className="text-xs text-[#57534E] mt-2 tabular-nums">
            {summary.dineInCount} pesanan · {dineInShare}%
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
            <ShoppingBag className="w-3.5 h-3.5 text-[#171717]" />
            Bawa Pulang
          </div>
          <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums mt-1.5">
            {formatRupiah(summary.takeawayRevenue)}
          </div>
          <div className="text-xs text-[#57534E] mt-2 tabular-nums">
            {summary.takeawayCount} pesanan · {takeawayShare}%
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs text-[#57534E]">Total Parkir</div>
          <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums mt-1.5">
            {formatRupiah(summary.totalParkingFee)}
          </div>
          <div className="text-xs text-[#57534E] mt-2 tabular-nums">
            {summary.bikeCount} motor · {summary.carCount} mobil
          </div>
        </div>

        <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
          <div className="text-xs text-[#57534E]">QRIS vs Cash</div>
          <div className="mt-2 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="text-[#57534E]">QRIS ({summary.qrisCount})</span>
              <span className="font-mono font-bold text-[#171717]">
                {formatRupiah(summary.qrisRevenue)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#57534E]">Cash ({summary.cashCount})</span>
              <span className="font-mono font-bold text-[#171717]">
                {formatRupiah(summary.cashRevenue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Chart */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display font-bold text-base text-[#171717]">
            Perbandingan Omzet Makan di Sini vs Bawa Pulang
          </h3>
          <span className="text-xs text-[#78716C]">
            {period === 'daily'
              ? formatFullDateId(dayValue)
              : period === 'monthly'
                ? `Bulan ${monthValue}`
                : `Tahun ${yearValue}`}
          </span>
        </div>
        {loading ? (
          <div className="h-64 flex items-center justify-center text-sm text-[#78716C]">
            Memuat grafik rekap...
          </div>
        ) : paidOrders.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-[#78716C]">
            Belum ada transaksi lunas pada periode ini.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECECE6" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#57534E' }}
                  axisLine={{ stroke: '#E5E5E0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#57534E' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E5E5E0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="dineIn"
                  name="Makan di Sini"
                  fill="#EAB308"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="takeaway"
                  name="Bawa Pulang"
                  fill="#171717"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Transaction Ledger Table */}
      <div className="bg-white border border-[#E5E5E0] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E5E5E0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-[#171717]">
            Daftar Transaksi ({filteredTableOrders.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / kode..."
              className="px-3 py-1.5 text-xs bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className="px-2.5 py-1.5 text-xs bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg"
            >
              <option value="all">Semua Layanan</option>
              <option value="dine_in">Makan di Sini</option>
              <option value="takeaway">Bawa Pulang</option>
            </select>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
              className="px-2.5 py-1.5 text-xs bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg"
            >
              <option value="all">Semua Pembayaran</option>
              <option value="qris">QRIS</option>
              <option value="cash">Cash (Tunai)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F5] text-[#57534E] border-b border-[#E5E5E0]">
              <tr>
                <th className="py-3 px-4 font-semibold">Kode &amp; Tanggal</th>
                <th className="py-3 px-4 font-semibold">Pelanggan</th>
                <th className="py-3 px-4 font-semibold">Layanan</th>
                <th className="py-3 px-4 font-semibold">Parkir</th>
                <th className="py-3 px-4 font-semibold">Bayar</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold text-right">Struk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0EC]">
              {!loading && filteredTableOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#78716C]">
                    Belum ada pesanan sesuai filter pada periode ini.
                  </td>
                </tr>
              ) : (
                filteredTableOrders.map((o) => (
                  <tr key={o.orderCode} className="hover:bg-[#FAF9F5] transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[#171717] tabular-nums whitespace-nowrap">
                      {o.orderCode}
                      <div className="text-[10px] text-[#78716C] font-sans">
                        {formatDateTimeWib(o.completedAt ?? o.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#171717]">
                      {o.customerName}
                      <div className="text-[11px] text-[#78716C]">{o.itemCount} item</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#57534E]">
                      {getOrderTypeLabel(o.orderType)}
                      {o.orderType === 'dine_in' && o.tableNumber
                        ? ` · M.${o.tableNumber}`
                        : ''}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#57534E] font-mono tabular-nums">
                      {(o.parkingFee ?? 0) > 0
                        ? `${o.parkingType === 'car' ? 'Mobil' : 'Motor'} (${formatRupiah(o.parkingFee ?? 0)})`
                        : '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#57534E]">
                      {getPaymentMethodLabel(o.paymentMethod)} ·{' '}
                      <span
                        className={
                          o.paymentStatus === 'paid'
                            ? 'text-[#15803D] font-semibold'
                            : 'text-[#B45309] font-medium'
                        }
                      >
                        {o.paymentStatus === 'paid' ? 'Lunas' : 'Belum'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#57534E]">
                      {getOrderStatusLabel(o.status)}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[#171717] text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(o.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => onOpenReceipt(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#171717] border border-[#E5E5E0] rounded-md hover:bg-[#F5F5F0] transition-colors"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
