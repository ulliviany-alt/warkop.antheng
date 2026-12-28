import { useEffect, useState } from 'react';
import { CashierView } from './components/CashierView';
import { CustomerOrderTracker } from './components/CustomerOrderTracker';
import { CustomerView } from './components/CustomerView';
import { DigitalReceiptModal } from './components/DigitalReceiptModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MenuPhotoModal } from './components/MenuPhotoModal';
import { OUTLET_INFO } from './data/menu';
import { loadCustomerOrderIds, saveCustomerOrderId } from './lib/orders';
import { OrderRecord } from './types/order';

type AppMode = 'customer' | 'tracker' | 'cashier';

export default function App() {
  const [mode, setMode] = useState<AppMode>('customer');
  const [activeOrderCode, setActiveOrderCode] = useState<string>('');
  const [activeInitialOrder, setActiveInitialOrder] = useState<OrderRecord | null>(null);
  const [pendingCashierScanCode, setPendingCashierScanCode] = useState<string>('');
  const [recentOrderCodes, setRecentOrderCodes] = useState<string[]>(() => loadCustomerOrderIds());

  // Receipt modal state
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [receiptRoleLabel, setReceiptRoleLabel] = useState<'Struk Pelanggan' | 'Struk Kasir'>(
    'Struk Pelanggan',
  );
  const [menuPhotoOpen, setMenuPhotoOpen] = useState(false);

  // Support deep linking via ?kasirScan=ANT-... (from HP kantor native camera) and ?order=ANT-...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kasirScan = params.get('kasirScan')?.trim().toUpperCase();
    const paramCode = params.get('order')?.trim().toUpperCase();
    if (kasirScan) {
      setPendingCashierScanCode(kasirScan);
      setMode('cashier');
    } else if (paramCode) {
      setActiveOrderCode(paramCode);
      setMode('tracker');
    }
  }, []);

  const handleOrderCreated = (order: OrderRecord) => {
    saveCustomerOrderId(order.orderCode);
    setRecentOrderCodes(loadCustomerOrderIds());
    setActiveOrderCode(order.orderCode);
    setActiveInitialOrder(order);
    setMode('tracker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackOrder = (code: string) => {
    saveCustomerOrderId(code);
    setRecentOrderCodes(loadCustomerOrderIds());
    setActiveOrderCode(code);
    setActiveInitialOrder(null);
    setMode('tracker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReceipt = (order: OrderRecord, role: 'Struk Pelanggan' | 'Struk Kasir') => {
    setReceiptRoleLabel(role);
    setReceiptOrder(order);
  };

  const openLatestTracker = () => {
    const latest = activeOrderCode || recentOrderCodes[0];
    if (latest) {
      handleTrackOrder(latest);
    } else {
      setMode('customer');
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8F8F5] text-[#171717]">
        {/* Top Bar Contract: 3 clean single-row zones separated by gap-8 */}
        <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E5E5E0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single text brand wordmark */}
            <button
              onClick={() => setMode('customer')}
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#171717] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Warkop Antheng
            </button>

            {/* Zone 2: Clean concise single-line nav links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]">
              <button
                onClick={() => setMode('customer')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'customer'
                    ? 'border-[#EAB308] text-[#171717] font-semibold'
                    : 'border-transparent hover:text-[#171717]'
                }`}
              >
                Pesan Meja
              </button>
              <button
                onClick={openLatestTracker}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'tracker'
                    ? 'border-[#EAB308] text-[#171717] font-semibold'
                    : 'border-transparent hover:text-[#171717]'
                }`}
              >
                Lacak Pesanan
              </button>
              <button
                onClick={() => setMenuPhotoOpen(true)}
                className="py-1 border-b-2 border-transparent hover:text-[#171717] transition-colors whitespace-nowrap shrink-0"
              >
                Foto Menu
              </button>
              <button
                onClick={() => setMode('cashier')}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'cashier'
                    ? 'border-[#EAB308] text-[#171717] font-semibold'
                    : 'border-transparent hover:text-[#171717]'
                }`}
              >
                Kasir
              </button>
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="flex items-center shrink-0">
              {mode === 'cashier' ? (
                <button
                  onClick={() => setMode('customer')}
                  className="px-4 py-2 text-xs font-semibold text-[#171717] bg-[#EAB308] rounded-lg hover:bg-[#D9A307] transition-colors whitespace-nowrap shrink-0"
                >
                  Mode Pelanggan
                </button>
              ) : (
                <button
                  onClick={() => setMode('cashier')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#171717] rounded-lg hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
                >
                  Buka Kasir
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1">
          {mode === 'customer' && (
            <CustomerView
              recentOrderCodes={recentOrderCodes}
              onOrderCreated={handleOrderCreated}
              onTrackExistingOrder={handleTrackOrder}
              onOpenMenuPhoto={() => setMenuPhotoOpen(true)}
            />
          )}

          {mode === 'tracker' && activeOrderCode && (
            <CustomerOrderTracker
              orderCode={activeOrderCode}
              initialOrder={activeInitialOrder}
              recentOrderCodes={recentOrderCodes}
              onSelectOrderCode={handleTrackOrder}
              onOpenReceipt={(order) => handleOpenReceipt(order, 'Struk Pelanggan')}
              onBackToMenu={() => setMode('customer')}
            />
          )}

          {mode === 'cashier' && (
            <CashierView
              initialScanCode={pendingCashierScanCode}
              onConsumeInitialScan={() => setPendingCashierScanCode('')}
              onOpenReceipt={(order) => handleOpenReceipt(order, 'Struk Kasir')}
            />
          )}
        </main>

        {/* Clean footer */}
        <footer className="no-print border-t border-[#E5E5E0] bg-white mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534E]">
            <div>
              <strong className="text-[#171717]">{OUTLET_INFO.name}</strong> · {OUTLET_INFO.address}
            </div>
            <div className="flex items-center gap-4">
              <span>{OUTLET_INFO.hours}</span>
              <a
                href={OUTLET_INFO.googleLink}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#171717] whitespace-nowrap"
              >
                Lokasi Google
              </a>
            </div>
          </div>
        </footer>

        {/* Digital Receipt Modal */}
        <DigitalReceiptModal
          order={receiptOrder}
          roleLabel={receiptRoleLabel}
          onClose={() => setReceiptOrder(null)}
        />

        {/* Authentic Menu Photo Modal */}
        <MenuPhotoModal open={menuPhotoOpen} onClose={() => setMenuPhotoOpen(false)} />
      </div>
    </ErrorBoundary>
  );
}
