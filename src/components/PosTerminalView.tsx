import {
  Clock,
  Minus,
  PauseCircle,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatCurrency } from '../lib/format';
import { calculatePosCartTotals } from '../lib/posEngine';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  PosCustomer,
  PosOrder,
  PosOrderItem,
  PosProduct,
  PosShift,
  Wallet,
} from '../types/finance';

interface PosTerminalViewProps {
  products: PosProduct[];
  wallets: Wallet[];
  customers: PosCustomer[];
  heldOrders: PosOrder[];
  activeShift: PosShift | null;
  settings: AppSettings;
  resumedOrder: PosOrder | null;
  onClearResumedOrder: () => void;
  onCompleteOrder: (payload: {
    orderIdToReplace?: string;
    items: PosOrderItem[];
    discountAmount: number;
    taxRatePct: number;
    walletId: string;
    paidAmount: number;
    customerId?: string;
    customerName: string;
    note?: string;
  }) => Promise<PosOrder>;
  onHoldOrder: (payload: {
    items: PosOrderItem[];
    discountAmount: number;
    taxRatePct: number;
    customerId?: string;
    customerName: string;
    note?: string;
  }) => Promise<void>;
  onQuickAddCustomer: (input: { name: string; phone: string }) => Promise<PosCustomer>;
  onOpenShift: (input: { cashierName: string; walletId: string; openingCash: number }) => Promise<void>;
  onCloseShift: (input: { shiftId: string; actualCash: number; notes?: string }) => Promise<void>;
  onInspectReceipt: (order: PosOrder) => void;
  onNavigateInventory: () => void;
}

export function PosTerminalView({
  products,
  wallets,
  customers,
  heldOrders,
  activeShift,
  settings,
  resumedOrder,
  onClearResumedOrder,
  onCompleteOrder,
  onHoldOrder,
  onQuickAddCustomer,
  onOpenShift,
  onCloseShift,
  onInspectReceipt,
  onNavigateInventory,
}: PosTerminalViewProps) {
  const accent = getAccentClasses(settings.accentColor);
  const activeWallets = useMemo(() => wallets.filter((w) => !w.isArchived), [wallets]);
  const activeProducts = useMemo(
    () => products.filter((p) => !p.deletedAt && p.isActive),
    [products]
  );

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<PosOrderItem[]>([]);
  const [editingHeldOrderId, setEditingHeldOrderId] = useState<string | undefined>(undefined);
  const [discountInput, setDiscountInput] = useState('0');
  const [applyTax, setApplyTax] = useState((settings.posTaxRatePct ?? 0) > 0);
  const [customTaxRate, setCustomTaxRate] = useState(
    String(settings.posTaxRatePct && settings.posTaxRatePct > 0 ? settings.posTaxRatePct : 11)
  );
  const [selectedWalletId, setSelectedWalletId] = useState(activeWallets[0]?.id ?? '');
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id ?? '');
  const [paidInput, setPaidInput] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Quick Customer Modal / Drawer
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  // Hold Orders Drawer
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);

  // Shift Modal
  const [shiftModalMode, setShiftModalMode] = useState<'open' | 'close' | null>(null);
  const [cashierNameInput, setCashierNameInput] = useState(activeShift?.cashierName ?? 'Kasir Utama');
  const [openingCashInput, setOpeningCashInput] = useState('1000000');
  const [actualCashInput, setActualCashInput] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');

  useEffect(() => {
    if (!selectedWalletId && activeWallets[0]) {
      setSelectedWalletId(activeWallets[0].id);
    }
  }, [activeWallets, selectedWalletId]);

  useEffect(() => {
    if (resumedOrder) {
      setCart(resumedOrder.items);
      setDiscountInput(String(resumedOrder.discountAmount));
      setApplyTax(resumedOrder.taxRatePct > 0);
      if (resumedOrder.taxRatePct > 0) setCustomTaxRate(String(resumedOrder.taxRatePct));
      setSelectedCustomerId(resumedOrder.customerId ?? customers[0]?.id ?? '');
      setOrderNote(resumedOrder.note ?? '');
      setEditingHeldOrderId(resumedOrder.id);
      onClearResumedOrder();
    }
  }, [resumedOrder, customers, onClearResumedOrder]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeProducts) {
      if (p.categoryName) set.add(p.categoryName);
    }
    return ['ALL', ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryName !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, selectedCategory, search]);

  const productStockMap = useMemo(
    () => new Map(activeProducts.map((p) => [p.id, p.stock])),
    [activeProducts]
  );

  const effectiveTaxRate = applyTax ? Math.max(0, Number(customTaxRate) || 0) : 0;
  const discountNum = Math.max(0, Number(discountInput) || 0);

  const totals = useMemo(
    () => calculatePosCartTotals(cart, discountNum, effectiveTaxRate),
    [cart, discountNum, effectiveTaxRate]
  );

  const selectedWallet = activeWallets.find((w) => w.id === selectedWalletId) ?? activeWallets[0];
  const isCashWallet = selectedWallet?.type === 'CASH';
  const paidNum = isCashWallet
    ? Math.max(0, Number(paidInput) || 0)
    : totals.total;
  const changeAmount = isCashWallet ? Math.max(0, paidNum - totals.total) : 0;

  const addProductToCart = (product: PosProduct) => {
    setError('');
    if (product.stock <= 0) {
      setError(`Stok "${product.name}" sedang habis.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stock) {
          setError(`Stok "${product.name}" tersisa ${product.stock} ${product.unit}.`);
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                qty: item.qty + 1,
                subtotal: (item.qty + 1) * item.unitPrice,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          qty: 1,
          unitPrice: product.sellPrice,
          costPrice: product.costPrice,
          subtotal: product.sellPrice,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setError('');
    const maxStock = productStockMap.get(productId) ?? 9999;
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          if (nextQty > maxStock) {
            setError(`Maksimal stok tersedia: ${maxStock} ${item.unit}.`);
            return item;
          }
          return {
            ...item,
            qty: nextQty,
            subtotal: nextQty * item.unitPrice,
          };
        })
        .filter((x): x is PosOrderItem => x !== null)
    );
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      const exactSku = activeProducts.find(
        (p) => p.sku.toLowerCase() === search.trim().toLowerCase()
      );
      if (exactSku) {
        addProductToCart(exactSku);
        setSearch('');
      } else if (filteredProducts.length === 1) {
        addProductToCart(filteredProducts[0]);
        setSearch('');
      }
    }
  };

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);
  const customerName = selectedCustomer?.name ?? 'Pelanggan Umum (Walk-in)';

  const resetCart = () => {
    setCart([]);
    setDiscountInput('0');
    setPaidInput('');
    setOrderNote('');
    setEditingHeldOrderId(undefined);
    setError('');
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (cart.length === 0) {
      setError('Tambahkan minimal 1 produk ke keranjang kasir.');
      return;
    }
    if (!selectedWallet) {
      setError('Pilih dompet penerima pembayaran.');
      return;
    }
    if (isCashWallet && paidNum < totals.total) {
      setError('Nominal pembayaran tunai masih kurang dari total tagihan.');
      return;
    }

    setSubmitting(true);
    try {
      const completed = await onCompleteOrder({
        orderIdToReplace: editingHeldOrderId,
        items: cart,
        discountAmount: totals.discountApplied,
        taxRatePct: effectiveTaxRate,
        walletId: selectedWallet.id,
        paidAmount: paidNum,
        customerId: selectedCustomer?.id,
        customerName,
        note: orderNote.trim() || undefined,
      });
      resetCart();
      onInspectReceipt(completed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses pembayaran POS.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHoldCurrent = async () => {
    setError('');
    if (cart.length === 0) {
      setError('Keranjang kosong tidak dapat ditahan.');
      return;
    }
    await onHoldOrder({
      items: cart,
      discountAmount: totals.discountApplied,
      taxRatePct: effectiveTaxRate,
      customerId: selectedCustomer?.id,
      customerName,
      note: orderNote.trim() || undefined,
    });
    resetCart();
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const created = await onQuickAddCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim() || '-',
    });
    setSelectedCustomerId(created.id);
    setNewCustName('');
    setNewCustPhone('');
    setShowNewCustomer(false);
  };

  const handleShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (shiftModalMode === 'open') {
      const cashWallet = activeWallets.find((w) => w.type === 'CASH') ?? activeWallets[0];
      await onOpenShift({
        cashierName: cashierNameInput.trim() || 'Kasir Utama',
        walletId: cashWallet?.id ?? 'w-cash',
        openingCash: Math.max(0, Number(openingCashInput) || 0),
      });
      setShiftModalMode(null);
    } else if (shiftModalMode === 'close' && activeShift) {
      await onCloseShift({
        shiftId: activeShift.id,
        actualCash: Math.max(0, Number(actualCashInput) || 0),
        notes: shiftNotes.trim() || undefined,
      });
      setShiftModalMode(null);
      setActualCashInput('');
      setShiftNotes('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Shift & Held Orders Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
          {activeShift ? (
            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-white">
                Shift Aktif: {activeShift.cashierName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Kas Diharapkan: {formatCurrency(activeShift.expectedCash, settings.currencySymbol)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{activeShift.orderCount} struk</span>
            </div>
          ) : (
            <span className="text-amber-700 dark:text-amber-400 font-medium">
              Belum ada shift kasir terbuka · Penjualan tetap tersinkron ke dompet terpilih.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {heldOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHeldDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Antrian Tahan ({heldOrders.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (activeShift) {
                setActualCashInput(String(activeShift.expectedCash));
                setShiftModalMode('close');
              } else {
                setShiftModalMode('open');
              }
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {activeShift ? 'Tutup Shift & Rekap' : 'Buka Shift Kasir'}
          </button>
        </div>
      </div>

      {/* Held Orders Quick Recall Drawer */}
      {showHeldDrawer && heldOrders.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Pesanan Ditahan (Hold)
            </h3>
            <button
              type="button"
              onClick={() => setShowHeldDrawer(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {heldOrders.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {h.customerName}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-slate-500">
                    {h.items.length} produk · {formatCurrency(h.total, settings.currencySymbol)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCart(h.items);
                    setDiscountInput(String(h.discountAmount));
                    setApplyTax(h.taxRatePct > 0);
                    setSelectedCustomerId(h.customerId ?? customers[0]?.id ?? '');
                    setOrderNote(h.note ?? '');
                    setEditingHeldOrderId(h.id);
                    setShowHeldDrawer(false);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 ${accent.primaryBtn}`}
                >
                  Lanjutkan
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Left Product Catalog (7 cols) + Right Cart & Payment (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog Section */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Cari nama produk atau scan SKU/barcode lalu Enter..."
                aria-label="Cari produk POS"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={onNavigateInventory}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Kelola Produk & Stok
            </button>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'ALL' ? 'Semua Menu' : cat}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <ShoppingBag className="h-8 w-8 mx-auto text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Tidak ada produk POS yang cocok dengan pencarian Anda.
              </p>
              <button
                type="button"
                onClick={onNavigateInventory}
                className={`px-4 py-2 rounded-lg text-xs font-medium ${accent.primaryBtn}`}
              >
                Tambah Produk POS
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredProducts.map((product) => {
                const outOfStock = product.stock <= 0;
                const lowStock = product.stock > 0 && product.stock <= product.minStock;
                const inCartQty =
                  cart.find((c) => c.productId === product.id)?.qty ?? 0;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addProductToCart(product)}
                    className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                      outOfStock
                        ? 'bg-slate-100/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60 cursor-not-allowed'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 cursor-pointer'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        <span>{product.sku} · {product.categoryName}</span>
                        {inCartQty > 0 && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {inCartQty} di keranjang
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {product.name}
                      </h4>
                    </div>

                    <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                        {formatCurrency(product.sellPrice, settings.currencySymbol)}
                      </span>
                      <span
                        className={`text-[11px] font-mono-tabular font-medium ${
                          outOfStock
                            ? 'text-rose-600 dark:text-rose-400'
                            : lowStock
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {outOfStock
                          ? 'Stok Habis'
                          : `Stok ${product.stock} ${product.unit}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Checkout & Cart Panel */}
        <aside className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Keranjang Kasir {editingHeldOrderId ? '(Lanjutan Hold)' : ''}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                {totals.itemCount} item · Tersinkron dengan Dompet & Buku Kas
              </p>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={resetCart}
                className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          <form onSubmit={handleCheckout} className="p-5 space-y-4">
            {/* Customer selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="pos-customer"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Pelanggan
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCustomer((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{showNewCustomer ? 'Batal' : 'Pelanggan Baru'}</span>
                </button>
              </div>

              {showNewCustomer ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <input
                    type="text"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    placeholder="No. HP / WA"
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomer}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold ${accent.primaryBtn}`}
                  >
                    Simpan
                  </button>
                </div>
              ) : (
                <select
                  id="pos-customer"
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone !== '-' ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Cart Items */}
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Klik produk di sebelah kiri untuk mulai transaksi kasir.
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.productId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        {formatCurrency(item.unitPrice, settings.currencySymbol)} / {item.unit}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, -1)}
                        aria-label={`Kurangi ${item.name}`}
                        className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center font-mono-tabular text-xs font-semibold">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, 1)}
                        aria-label={`Tambah ${item.name}`}
                        className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="text-right shrink-0 min-w-[76px]">
                      <p className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(item.subtotal, settings.currencySymbol)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -item.qty)}
                      aria-label={`Hapus ${item.name}`}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Discount, Tax & Note */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Diskon ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Pajak / PPN (%)
                  </label>
                  <input
                    type="checkbox"
                    checked={applyTax}
                    onChange={(e) => setApplyTax(e.target.checked)}
                    aria-label="Aktifkan pajak PPN"
                    className="rounded border-slate-300"
                  />
                </div>
                <input
                  type="number"
                  min={0}
                  max={50}
                  disabled={!applyTax}
                  value={applyTax ? customTaxRate : '0'}
                  onChange={(e) => setCustomTaxRate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-xs disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <input
                type="text"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                placeholder="Catatan pesanan (opsional, mis. less sugar / nomor meja)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>

            {/* Totals Breakdown */}
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-mono-tabular">
                  {formatCurrency(totals.subtotal, settings.currencySymbol)}
                </span>
              </div>
              {totals.discountApplied > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>Diskon</span>
                  <span className="font-mono-tabular">
                    -{formatCurrency(totals.discountApplied, settings.currencySymbol)}
                  </span>
                </div>
              )}
              {totals.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Pajak ({effectiveTaxRate}%)</span>
                  <span className="font-mono-tabular">
                    +{formatCurrency(totals.taxAmount, settings.currencySymbol)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <span>Total Tagihan</span>
                <span className="font-mono-tabular">
                  {formatCurrency(totals.total, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {/* Payment Wallet Selection (Synced directly with Multi-Dompet) */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <WalletIcon className="h-3.5 w-3.5" />
                <span>Metode Pembayaran (Masuk ke Dompet)</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {activeWallets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setSelectedWalletId(w.id);
                      if (w.type === 'CASH' && !paidInput && totals.total > 0) {
                        setPaidInput(String(totals.total));
                      }
                    }}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                      selectedWallet?.id === w.id
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{w.name}</p>
                    <p className="text-[10px] text-slate-500">{w.type}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Cash Calculator when CASH wallet is selected */}
            {isCashWallet && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="pos-paid-cash"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Uang Diterima ({settings.currencySymbol})
                  </label>
                  <span className="text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                    Kembali: {formatCurrency(changeAmount, settings.currencySymbol)}
                  </span>
                </div>
                <input
                  id="pos-paid-cash"
                  type="number"
                  min={0}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  placeholder={String(totals.total || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaidInput(String(totals.total))}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Uang Pas
                  </button>
                  {[50000, 100000, 200000, 500000].map((denom) => (
                    <button
                      key={denom}
                      type="button"
                      onClick={() => setPaidInput(String(denom))}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-mono-tabular hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {denom / 1000}rb
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                {error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                disabled={cart.length === 0 || submitting}
                onClick={handleHoldCurrent}
                className="col-span-1 py-2.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Tahan
              </button>
              <button
                type="submit"
                disabled={cart.length === 0 || submitting}
                className={`col-span-2 py-2.5 px-4 rounded-lg text-xs font-semibold disabled:opacity-50 ${accent.primaryBtn}`}
              >
                {submitting ? 'Memproses...' : 'Bayar & Cetak Struk'}
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Open / Close Shift Modal */}
      {shiftModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {shiftModalMode === 'open' ? 'Buka Shift Kasir POS' : 'Tutup Shift & Rekap Laci Kas'}
              </h3>
              <button
                type="button"
                onClick={() => setShiftModalMode(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleShiftSubmit} className="p-5 space-y-4 text-xs">
              {shiftModalMode === 'open' ? (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nama Kasir Bertugas
                    </label>
                    <input
                      type="text"
                      required
                      value={cashierNameInput}
                      onChange={(e) => setCashierNameInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Modal Awal Kas Tunai ({settings.currencySymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={openingCashInput}
                      onChange={(e) => setOpeningCashInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                    />
                  </div>
                </>
              ) : (
                activeShift && (
                  <>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono-tabular">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Kasir</span>
                        <span className="font-semibold">{activeShift.cashierName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Modal Awal</span>
                        <span>{formatCurrency(activeShift.openingCash, settings.currencySymbol)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Omzet Shift</span>
                        <span>{formatCurrency(activeShift.totalSales, settings.currencySymbol)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-800">
                        <span>Kas Tunai Diharapkan</span>
                        <span>{formatCurrency(activeShift.expectedCash, settings.currencySymbol)}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Kas Fisik Aktual di Laci ({settings.currencySymbol})
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={actualCashInput}
                        onChange={(e) => setActualCashInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Catatan Penutupan Shift (Opsional)
                      </label>
                      <input
                        type="text"
                        value={shiftNotes}
                        onChange={(e) => setShiftNotes(e.target.value)}
                        placeholder="Contoh: Selisih pembulatan atau serah terima shift"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                      />
                    </div>
                  </>
                )
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShiftModalMode(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-lg font-semibold ${accent.primaryBtn}`}
                >
                  {shiftModalMode === 'open' ? 'Buka Shift' : 'Simpan & Tutup Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
