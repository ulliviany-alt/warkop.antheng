import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Bike,
  Car,
  Image as ImageIcon,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  ThumbsUp,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS, OUTLET_INFO } from '../data/menu';
import {
  formatRupiah,
  getOrderTypeLabel,
  getParkingLabel,
} from '../lib/format';
import { createCustomerOrder, fetchOrderByCode } from '../lib/orders';
import {
  CartItem,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderType,
  ParkingType,
  PaymentMethod,
} from '../types/order';

interface CustomerViewProps {
  recentOrderCodes: string[];
  onOrderCreated: (order: OrderRecord) => void;
  onTrackExistingOrder: (code: string) => void;
  onOpenMenuPhoto: () => void;
}

type CategoryFilter = 'Semua' | 'Rekomendasi' | MenuCategory;

export function CustomerView({
  recentOrderCodes,
  onOrderCreated,
  onTrackExistingOrder,
  onOpenMenuPhoto,
}: CustomerViewProps) {
  const [stage, setStage] = useState<'welcome' | 'menu' | 'vehicle' | 'checkout'>('welcome');
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Checkout fields
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [parkingType, setParkingType] = useState<ParkingType>('none');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Quick lookup from welcome screen
  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      if (selectedCategory === 'Rekomendasi' && !item.recommended) return false;
      if (
        selectedCategory !== 'Semua' &&
        selectedCategory !== 'Rekomendasi' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [selectedCategory, searchQuery]);

  const cartMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of cart) {
      map.set(entry.item.id, entry.qty);
    }
    return map;
  }, [cart]);

  const totalItems = useMemo(() => cart.reduce((sum, entry) => sum + entry.qty, 0), [cart]);
  const subtotalAmount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.item.price * entry.qty, 0),
    [cart],
  );

  const addItem = (item: MenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx === -1) return [...prev, { item, qty: 1 }];
      const next = [...prev];
      next[idx] = { ...next[idx], qty: Math.min(99, next[idx].qty + 1) };
      return next;
    });
  };

  const decrementItem = (itemId: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === itemId);
      if (idx === -1) return prev;
      if (prev[idx].qty <= 1) return prev.filter((c) => c.item.id !== itemId);
      const next = [...prev];
      next[idx] = { ...next[idx], qty: next[idx].qty - 1 };
      return next;
    });
  };

  const removeItem = (itemId: string) => {
    setCart((prev) => prev.filter((c) => c.item.id !== itemId));
  };

  const handleChooseOrderType = (type: OrderType) => {
    setOrderType(type);
    setStage('menu');
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    const code = lookupCode.trim().toUpperCase();
    if (!code) return;
    const found = await fetchOrderByCode(code);
    if (!found) {
      setLookupError(`Kode ${code} tidak ditemukan.`);
      return;
    }
    setLookupCode('');
    onTrackExistingOrder(found.orderCode);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!customerName.trim()) {
      setFormError('Masukkan nama pesanan terlebih dahulu (misal: Erlang).');
      return;
    }
    if (cart.length === 0) {
      setFormError('Keranjang masih kosong. Pilih minimal satu menu.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createCustomerOrder({
        customerName,
        orderType,
        tableNumber,
        notes,
        parkingType,
        paymentMethod,
        cart,
      });
      setCart([]);
      setCustomerName('');
      setNotes('');
      setTableNumber('');
      setParkingType('none');
      setStage('welcome');
      onOrderCreated(created);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengirim pesanan. Silakan coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- STEP 1 & 2: WELCOME + DINE-IN / TAKEAWAY ----------------
  if (stage === 'welcome') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-4">
              <span>{OUTLET_INFO.branch}</span>
              <span aria-hidden="true">·</span>
              <span>Buka 24 Jam</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#171717] leading-[1.08] text-balance">
              Selamat datang di Warkop Antheng Jombang
            </h1>
            <p className="mt-4 text-base text-[#57534E] max-w-xl leading-relaxed">
              {OUTLET_INFO.tagline} Pilih layanan di samping, tentukan menu favoritmu, lalu tunjukkan barcode pesanan ke kasir untuk pembayaran dan pantau waktu selesai secara langsung.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 text-sm">
              <button
                onClick={onOpenMenuPhoto}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#171717] bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
              >
                <ImageIcon className="w-4 h-4" />
                Lihat Foto Menu Asli
              </button>
              <a
                href={OUTLET_INFO.googleLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#171717] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4" />
                Jl. Mayjend Sungkono No. 59
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4 justify-center">
            <div className="text-sm font-semibold text-[#171717] mb-1">
              Mau pesan untuk apa hari ini?
            </div>
            <button
              onClick={() => handleChooseOrderType('dine_in')}
              className="group w-full text-left bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] rounded-xl p-6 transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-[#171717] text-[#EAB308] flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-tight">
                    Makan di Sini
                  </div>
                  <div className="text-sm text-[#171717]/80 mt-0.5">
                    Pesan dari meja &amp; nikmati santai di outlet
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              onClick={() => handleChooseOrderType('takeaway')}
              className="group w-full text-left bg-white hover:bg-[#F5F5F0] text-[#171717] border border-[#E5E5E0] rounded-xl p-6 transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-[#171717] text-white flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-tight">
                    Bawa Pulang
                  </div>
                  <div className="text-sm text-[#57534E] mt-0.5">
                    Dikemas rapi untuk dinikmati di rumah
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0 transition-transform group-hover:translate-x-1" />
            </button>

            {recentOrderCodes.length > 0 && (
              <div className="pt-4 mt-2 border-t border-[#E5E5E0]">
                <div className="text-xs font-medium text-[#57534E] mb-2">
                  Lacak pesanan terakhir Anda:
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentOrderCodes.slice(0, 3).map((code) => (
                    <button
                      key={code}
                      onClick={() => onTrackExistingOrder(code)}
                      className="px-3 py-1.5 font-mono text-xs bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap tabular-nums"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom quiet strip: info + order lookup */}
        <div className="mt-14 pt-8 border-t border-[#E5E5E0] grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 grid grid-cols-3 gap-6">
            <div>
              <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums">
                {MENU_ITEMS.length}
              </div>
              <div className="text-xs text-[#57534E] mt-0.5">Pilihan menu asli</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums">
                9
              </div>
              <div className="text-xs text-[#57534E] mt-0.5">Kategori sajian</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-[#171717] tabular-nums">
                24 Jam
              </div>
              <div className="text-xs text-[#57534E] mt-0.5">Layanan setiap hari</div>
            </div>
          </div>
          <form onSubmit={handleLookupSubmit} className="md:col-span-5">
            <label className="block text-xs font-medium text-[#57534E] mb-1.5">
              Sudah pesan? Cek status dengan kode pesanan
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => {
                  setLookupCode(e.target.value.toUpperCase());
                  setLookupError('');
                }}
                placeholder="Contoh: ANT-261228-AB12"
                className="flex-1 min-w-0 px-3.5 py-2 text-xs font-mono bg-white border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#171717] text-white rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap"
              >
                Cek Status
              </button>
            </div>
            {lookupError && <p className="text-xs text-[#B91C1C] mt-1.5">{lookupError}</p>}
          </form>
        </div>
      </div>
    );
  }

  // ---------------- STEP 3.5: PILIHAN KENDARAAN (TANPA HARGA) ----------------
  if (stage === 'vehicle') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E5E5E0] rounded-xl p-6 sm:p-8">
          <div className="text-xs font-medium text-[#57534E] mb-1">
            Langkah Selanjutnya · {totalItems} item di keranjang
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#171717]">
            Apakah Anda membawa kendaraan?
          </h2>
          <p className="text-sm text-[#57534E] mt-1.5 leading-relaxed">
            Pilih salah satu di bawah ini, lalu tekan <strong>Lanjut</strong> untuk mengisi nama pesanan dan metode pembayaran.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => setParkingType('none')}
              className={`w-full p-4 sm:p-5 text-left rounded-xl border transition-colors flex items-center justify-between gap-4 ${
                parkingType === 'none'
                  ? 'border-[#171717] bg-[#171717] text-white'
                  : 'border-[#E5E5E0] bg-white text-[#171717] hover:bg-[#F8F8F5]'
              }`}
            >
              <div>
                <div className="font-display text-lg font-bold">
                  Tidak Membawa Kendaraan
                </div>
                <div
                  className={`text-xs mt-0.5 ${
                    parkingType === 'none' ? 'text-white/75' : 'text-[#57534E]'
                  }`}
                >
                  Jalan kaki, diantar, atau naik kendaraan umum
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                  parkingType === 'none' ? 'border-[#EAB308]' : 'border-[#D6D3D1]'
                }`}
              >
                {parkingType === 'none' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308]" />
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setParkingType('bike')}
              className={`w-full p-4 sm:p-5 text-left rounded-xl border transition-colors flex items-center justify-between gap-4 ${
                parkingType === 'bike'
                  ? 'border-[#171717] bg-[#EAB308] text-[#171717]'
                  : 'border-[#E5E5E0] bg-white text-[#171717] hover:bg-[#F8F8F5]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                    parkingType === 'bike'
                      ? 'bg-[#171717] text-[#EAB308]'
                      : 'bg-[#F5F5F0] text-[#171717]'
                  }`}
                >
                  <Bike className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-lg font-bold">
                    Membawa Sepeda / Motor
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      parkingType === 'bike' ? 'text-[#171717]/80' : 'text-[#57534E]'
                    }`}
                  >
                    Parkir kendaraan roda dua di area Warkop Antheng
                  </div>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                  parkingType === 'bike' ? 'border-[#171717]' : 'border-[#D6D3D1]'
                }`}
              >
                {parkingType === 'bike' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#171717]" />
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setParkingType('car')}
              className={`w-full p-4 sm:p-5 text-left rounded-xl border transition-colors flex items-center justify-between gap-4 ${
                parkingType === 'car'
                  ? 'border-[#171717] bg-[#EAB308] text-[#171717]'
                  : 'border-[#E5E5E0] bg-white text-[#171717] hover:bg-[#F8F8F5]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                    parkingType === 'car'
                      ? 'bg-[#171717] text-[#EAB308]'
                      : 'bg-[#F5F5F0] text-[#171717]'
                  }`}
                >
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-lg font-bold">
                    Membawa Mobil
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      parkingType === 'car' ? 'text-[#171717]/80' : 'text-[#57534E]'
                    }`}
                  >
                    Parkir kendaraan roda empat di area Warkop Antheng
                  </div>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                  parkingType === 'car' ? 'border-[#171717]' : 'border-[#D6D3D1]'
                }`}
              >
                {parkingType === 'car' && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#171717]" />
                )}
              </div>
            </button>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E5E5E0] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStage('menu')}
              className="px-5 py-3 text-sm font-semibold text-[#171717] bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] transition-colors whitespace-nowrap"
            >
              ← Kembali
            </button>
            <button
              type="button"
              onClick={() => setStage('checkout')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-semibold text-[#171717] bg-[#EAB308] hover:bg-[#D9A307] rounded-lg transition-colors whitespace-nowrap"
            >
              Lanjut
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- STEP 4 & 5: NAMA PESANAN & METODE PEMBAYARAN ----------------
  if (stage === 'checkout') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <button
          onClick={() => setStage('vehicle')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#171717] mb-6 transition-colors"
        >
          ← Kembali ke Pilihan Kendaraan
        </button>

        <h2 className="font-display text-3xl font-bold tracking-tight text-[#171717]">
          Lengkapi Pesanan
        </h2>
        <p className="text-sm text-[#57534E] mt-1">
          Masukkan nama panggilan pesanan dan pilih metode pembayaran sebelum mendapatkan barcode.
        </p>

        <form onSubmit={handleSubmitOrder} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {/* Order type switcher */}
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
              <div className="text-xs font-semibold text-[#57534E] mb-3">
                Jenis Pesanan
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setOrderType('dine_in')}
                  className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    orderType === 'dine_in'
                      ? 'bg-[#EAB308] text-[#171717] border-[#EAB308]'
                      : 'bg-white text-[#57534E] border-[#E5E5E0] hover:bg-[#F5F5F0]'
                  }`}
                >
                  <UtensilsCrossed className="w-4 h-4" />
                  Makan di Sini
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('takeaway')}
                  className={`flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    orderType === 'takeaway'
                      ? 'bg-[#171717] text-white border-[#171717]'
                      : 'bg-white text-[#57534E] border-[#E5E5E0] hover:bg-[#F5F5F0]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  Bawa Pulang
                </button>
              </div>
            </div>

            {/* Step 4: Nama pesanan */}
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-5 space-y-4">
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-sm font-semibold text-[#171717] mb-1.5"
                >
                  Nama Pesanan <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  required
                  maxLength={60}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Erlang"
                  className="w-full px-4 py-2.5 text-sm bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
                />
                <p className="text-xs text-[#78716C] mt-1">
                  Nama ini akan dipanggil kasir dan ditampilkan pada struk digital.
                </p>
              </div>

              {orderType === 'dine_in' && (
                <div>
                  <label
                    htmlFor="table-number"
                    className="block text-sm font-semibold text-[#171717] mb-1.5"
                  >
                    Nomor Meja (opsional)
                  </label>
                  <input
                    id="table-number"
                    type="text"
                    maxLength={20}
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="Contoh: 05 atau Lesehan 2"
                    className="w-full px-4 py-2.5 text-sm bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="order-notes"
                  className="block text-sm font-semibold text-[#171717] mb-1.5"
                >
                  Catatan Tambahan (opsional)
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  maxLength={200}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Es sedikit, sambal pisah..."
                  className="w-full px-4 py-2.5 text-sm bg-[#F8F8F5] border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308] resize-none"
                />
              </div>
            </div>

            {/* Info pilihan kendaraan (tanpa harga sebelum struk digital) */}
            <div className="bg-white border border-[#E5E5E0] rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="text-xs text-[#78716C]">Pilihan Kendaraan</div>
                <div className="font-semibold text-[#171717] mt-0.5">
                  {getParkingLabel(parkingType)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStage('vehicle')}
                className="text-xs font-semibold text-[#171717] underline hover:text-[#A16207] whitespace-nowrap"
              >
                Ubah
              </button>
            </div>

            {/* Step 5: Metode pembayaran */}
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
              <div className="text-sm font-semibold text-[#171717] mb-3">
                Pilih Metode Pembayaran
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qris')}
                  className={`p-4 text-left rounded-xl border transition-colors ${
                    paymentMethod === 'qris'
                      ? 'border-[#171717] bg-[#EAB308]/15'
                      : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F5]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 font-semibold text-sm text-[#171717]">
                    <QrCode className="w-5 h-5" />
                    QRIS
                  </div>
                  <p className="text-xs text-[#57534E] mt-1.5">
                    Scan kode QRIS melalui e-wallet atau mobile banking lalu verifikasi di kasir.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-4 text-left rounded-xl border transition-colors ${
                    paymentMethod === 'cash'
                      ? 'border-[#171717] bg-[#EAB308]/15'
                      : 'border-[#E5E5E0] bg-white hover:bg-[#F8F8F5]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 font-semibold text-sm text-[#171717]">
                    <Banknote className="w-5 h-5" />
                    Cash (Tunai)
                  </div>
                  <p className="text-xs text-[#57534E] mt-1.5">
                    Bayar tunai langsung di meja kasir dengan menunjukkan barcode pesanan.
                  </p>
                </button>
              </div>

              {paymentMethod === 'qris' && (
                <div className="mt-4 p-4 bg-[#F8F8F5] border border-[#E5E5E0] rounded-xl text-xs text-[#57534E] leading-relaxed">
                  Kode <strong className="text-[#171717]">QRIS</strong> beserta total tagihan akhir (termasuk penambahan biaya kendaraan bila ada) akan langsung tampil pada halaman kode pesanan dan <strong className="text-[#171717]">struk digital</strong> setelah Anda menekan tombol di samping.
                </div>
              )}
            </div>

            {formError && (
              <div className="p-3.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                {formError}
              </div>
            )}
          </div>

          {/* Right column: Total summary */}
          <div className="lg:col-span-5 bg-white border border-[#E5E5E0] rounded-xl p-5 lg:sticky lg:top-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E0]">
              <h3 className="font-display font-bold text-lg text-[#171717]">
                Ringkasan Belanja
              </h3>
              <span className="text-xs text-[#57534E]">{totalItems} item</span>
            </div>

            <div className="divide-y divide-[#F0F0EC] max-h-72 overflow-y-auto my-2">
              {cart.map(({ item, qty }) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm tabular-nums">
                  <div className="min-w-0">
                    <div className="font-medium text-[#171717] truncate">{item.name}</div>
                    <div className="text-xs text-[#78716C]">
                      {qty} x {formatRupiah(item.price)}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-[#171717] shrink-0">
                    {formatRupiah(item.price * qty)}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E5E5E0] space-y-2 text-xs tabular-nums">
              <div className="pt-1 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#171717]">Subtotal Menu</span>
                <span className="font-mono text-2xl font-bold text-[#171717]">
                  {formatRupiah(subtotalAmount)}
                </span>
              </div>
              {parkingType !== 'none' && (
                <p className="text-[11px] text-[#78716C] leading-relaxed">
                  Penambahan biaya {parkingType === 'car' ? 'membawa mobil' : 'membawa sepeda / motor'} akan langsung ditampilkan pada struk digital &amp; total tagihan kasir.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 w-full py-3 px-4 bg-[#EAB308] hover:bg-[#D9A307] disabled:opacity-60 text-[#171717] font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {submitting ? 'Membuat Kode & Barcode...' : 'Buat Kode & Barcode Pesanan'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ---------------- STEP 3: DAFTAR MENU & KERANJANG ----------------
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 lg:pb-12">
      {/* Top toolbar for order type & search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E5E5E0]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#57534E]">
            <span>{getOrderTypeLabel(orderType)}</span>
            <span aria-hidden="true">·</span>
            <button
              onClick={() => setOrderType(orderType === 'dine_in' ? 'takeaway' : 'dine_in')}
              className="underline hover:text-[#171717] transition-colors"
            >
              Ubah ke {orderType === 'dine_in' ? 'Bawa Pulang' : 'Makan di Sini'}
            </button>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#171717] mt-1">
            Daftar Menu Warkop Antheng
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kopi, mie, cemilan..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E5E0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#EAB308]"
            />
          </div>
          <button
            onClick={onOpenMenuPhoto}
            title="Lihat foto menu asli"
            className="p-2.5 bg-white border border-[#E5E5E0] rounded-lg hover:bg-[#F5F5F0] text-[#171717] transition-colors shrink-0"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-4 -mx-4 px-4 sm:mx-0 sm:px-0">
        {(['Semua', 'Rekomendasi', ...MENU_CATEGORIES] as CategoryFilter[]).map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                isActive
                  ? 'bg-[#171717] text-white border-[#171717]'
                  : 'bg-white text-[#57534E] border-[#E5E5E0] hover:text-[#171717] hover:bg-[#F5F5F0]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Main layout: Menu Grid + Sticky Desktop Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mt-2">
        <div className="lg:col-span-8">
          {filteredMenu.length === 0 ? (
            <div className="bg-white border border-[#E5E5E0] rounded-xl p-10 text-center">
              <p className="text-sm text-[#57534E]">
                Tidak ada menu yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Semua');
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-[#171717] text-white rounded-lg"
              >
                Tampilkan Semua Menu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredMenu.map((item) => {
                const qty = cartMap.get(item.id) ?? 0;
                return (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors ${
                      qty > 0 ? 'border-[#EAB308]' : 'border-[#E5E5E0]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#78716C]">
                        <span>{item.category}</span>
                        {item.recommended && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#A16207] font-medium">
                              <ThumbsUp className="w-3 h-3" />
                              Favorit
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display font-semibold text-base text-[#171717] mt-1 leading-snug">
                        {item.name}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#F4F4F0]">
                      <div className="font-mono font-bold text-base text-[#171717] tabular-nums">
                        {formatRupiah(item.price)}
                      </div>
                      {qty === 0 ? (
                        <button
                          onClick={() => addItem(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 bg-[#171717] text-white rounded-lg p-0.5">
                          <button
                            onClick={() => decrementItem(item.id)}
                            aria-label={`Kurangi ${item.name}`}
                            className="p-1.5 hover:bg-white/15 rounded-md transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono text-xs font-bold px-2 tabular-nums">
                            {qty}
                          </span>
                          <button
                            onClick={() => addItem(item)}
                            aria-label={`Tambah ${item.name}`}
                            className="p-1.5 hover:bg-white/15 rounded-md transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Desktop Total Belanjaan Panel */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-6">
          <div className="bg-white border border-[#E5E5E0] rounded-xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E0]">
              <div className="flex items-center gap-2 font-display font-bold text-lg text-[#171717]">
                <ShoppingCart className="w-5 h-5" />
                Total Belanjaan
              </div>
              <span className="font-mono text-xs text-[#57534E] tabular-nums">
                {totalItems} item
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-[#78716C]">
                  Belum ada menu dipilih. Klik <strong>Tambah</strong> pada menu favoritmu.
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#F0F0EC] max-h-[45vh] overflow-y-auto my-2">
                  {cart.map(({ item, qty }) => (
                    <div key={item.id} className="py-3 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#171717] truncate">
                          {item.name}
                        </div>
                        <div className="font-mono text-xs text-[#57534E] tabular-nums mt-0.5">
                          {formatRupiah(item.price)} x {qty} ={' '}
                          <span className="font-semibold text-[#171717]">
                            {formatRupiah(item.price * qty)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => decrementItem(item.id)}
                          aria-label={`Kurangi ${item.name}`}
                          className="p-1 text-[#57534E] hover:text-[#171717] border border-[#E5E5E0] rounded-md"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => addItem(item)}
                          aria-label={`Tambah ${item.name}`}
                          className="p-1 text-[#57534E] hover:text-[#171717] border border-[#E5E5E0] rounded-md"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => removeItem(item.id)}
                          aria-label={`Hapus ${item.name}`}
                          className="p-1 text-[#78716C] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#E5E5E0] flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#171717]">Total</span>
                  <span className="font-mono text-2xl font-bold text-[#171717] tabular-nums">
                    {formatRupiah(subtotalAmount)}
                  </span>
                </div>

                <button
                  onClick={() => setStage('vehicle')}
                  className="mt-4 w-full py-3 px-4 bg-[#EAB308] hover:bg-[#D9A307] text-[#171717] text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  Lanjut
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Compact Bottom Checkout Bar (well under 15% viewport height) */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#171717] text-white px-4 py-3 border-t border-white/10">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <button
              onClick={() => setMobileCartOpen(true)}
              className="text-left min-w-0"
            >
              <div className="text-[11px] text-white/70">
                {totalItems} item · Lihat keranjang
              </div>
              <div className="font-mono text-base font-bold text-[#EAB308] tabular-nums">
                {formatRupiah(subtotalAmount)}
              </div>
            </button>
            <button
              onClick={() => setStage('vehicle')}
              className="px-4 py-2.5 bg-[#EAB308] text-[#171717] text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
            >
              Lanjut →
            </button>
          </div>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 flex items-end"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-2xl p-5 max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E0]">
              <h3 className="font-display font-bold text-lg text-[#171717]">
                Total Belanjaan ({totalItems})
              </h3>
              <button
                onClick={() => setMobileCartOpen(false)}
                className="p-1.5 text-[#57534E]"
                aria-label="Tutup keranjang"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-[#F0F0EC] flex-1 my-2">
              {cart.map(({ item, qty }) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#171717] truncate">{item.name}</div>
                    <div className="font-mono text-xs text-[#57534E] tabular-nums">
                      {formatRupiah(item.price)} x {qty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => decrementItem(item.id)}
                      className="p-1.5 border border-[#E5E5E0] rounded-md"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-xs font-bold w-5 text-center tabular-nums">
                      {qty}
                    </span>
                    <button
                      onClick={() => addItem(item)}
                      className="p-1.5 border border-[#E5E5E0] rounded-md"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#E5E5E0] flex items-center justify-between mb-3">
              <span className="text-sm font-semibold">Total</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatRupiah(subtotalAmount)}
              </span>
            </div>
            <button
              onClick={() => {
                setMobileCartOpen(false);
                setStage('vehicle');
              }}
              className="w-full py-3 bg-[#EAB308] text-[#171717] text-sm font-semibold rounded-lg"
            >
              Lanjut
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
