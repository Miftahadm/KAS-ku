import {
  AlertTriangle,
  ArrowUpDown,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings, PosProduct, Wallet } from '../types/finance';

interface PosInventoryViewProps {
  products: PosProduct[];
  wallets: Wallet[];
  settings: AppSettings;
  onSaveProduct: (
    input: Omit<PosProduct, 'id' | 'syncVersion' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onAdjustStock: (payload: {
    productId: string;
    delta: number;
    reason: string;
    recordExpense: boolean;
    walletId?: string;
    totalCost?: number;
  }) => Promise<void>;
}

export function PosInventoryView({
  products,
  wallets,
  settings,
  onSaveProduct,
  onDeleteProduct,
  onAdjustStock,
}: PosInventoryViewProps) {
  const accent = getAccentClasses(settings.accentColor);
  const activeProducts = useMemo(() => products.filter((p) => !p.deletedAt), [products]);
  const activeWallets = useMemo(() => wallets.filter((w) => !w.isArchived), [wallets]);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Product Add/Edit Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<PosProduct | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [categoryName, setCategoryName] = useState('Minuman');
  const [unit, setUnit] = useState('cup');
  const [sellPrice, setSellPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('20');
  const [minStock, setMinStock] = useState('5');
  const [isActive, setIsActive] = useState(true);

  // Stock Adjustment Modal
  const [stockModalProduct, setStockModalProduct] = useState<PosProduct | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'sub'>('add');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustReason, setAdjustReason] = useState('Restok supplier');
  const [recordExpense, setRecordExpense] = useState(true);
  const [expenseWalletId, setExpenseWalletId] = useState(activeWallets[0]?.id ?? '');
  const [expenseTotalCost, setExpenseTotalCost] = useState('');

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
      if (categoryFilter !== 'ALL' && p.categoryName !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, categoryFilter, search]);

  const kpis = useMemo(() => {
    let costVal = 0;
    let retailVal = 0;
    let lowCount = 0;
    for (const p of activeProducts) {
      costVal += p.stock * p.costPrice;
      retailVal += p.stock * p.sellPrice;
      if (p.isActive && p.stock <= p.minStock) lowCount += 1;
    }
    return {
      totalSku: activeProducts.length,
      costVal,
      retailVal,
      lowCount,
    };
  }, [activeProducts]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setSku(`SKU-${Math.floor(100 + Math.random() * 900)}`);
    setName('');
    setCategoryName('Minuman');
    setUnit('pcs');
    setSellPrice('');
    setCostPrice('');
    setStock('20');
    setMinStock('5');
    setIsActive(true);
    setProductModalOpen(true);
  };

  const openEditModal = (p: PosProduct) => {
    setEditingProduct(p);
    setSku(p.sku);
    setName(p.name);
    setCategoryName(p.categoryName);
    setUnit(p.unit);
    setSellPrice(String(p.sellPrice));
    setCostPrice(String(p.costPrice));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setIsActive(p.isActive);
    setProductModalOpen(true);
  };

  const openStockModal = (p: PosProduct) => {
    setStockModalProduct(p);
    setAdjustMode('add');
    setAdjustQty('10');
    setAdjustReason('Restok barang masuk');
    setRecordExpense(true);
    setExpenseWalletId(activeWallets[0]?.id ?? '');
    setExpenseTotalCost(String(10 * p.costPrice));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveProduct(
      {
        sku: sku.trim() || `SKU-${Date.now().toString(36).toUpperCase()}`,
        name: name.trim(),
        categoryName: categoryName.trim() || 'Umum',
        unit: unit.trim() || 'pcs',
        sellPrice: Math.max(0, Number(sellPrice) || 0),
        costPrice: Math.max(0, Number(costPrice) || 0),
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        minStock: Math.max(0, Math.round(Number(minStock) || 0)),
        isActive,
      },
      editingProduct?.id
    );
    setProductModalOpen(false);
  };

  const handleStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    const qty = Math.max(1, Math.round(Number(adjustQty) || 0));
    const delta = adjustMode === 'add' ? qty : -qty;
    await onAdjustStock({
      productId: stockModalProduct.id,
      delta,
      reason: adjustReason.trim() || 'Penyesuaian stok',
      recordExpense: adjustMode === 'add' && recordExpense,
      walletId: expenseWalletId,
      totalCost: Math.max(0, Number(expenseTotalCost) || qty * stockModalProduct.costPrice),
    });
    setStockModalProduct(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Katalog Produk, Stok & HPP (KAS-plus)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola SKU, margin laba kotor, dan sinkronkan pembelian restok ke Buku Kas & Anggaran
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 ${accent.primaryBtn}`}
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Produk</span>
        </button>
      </div>

      {/* 4-Column Inventory KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total SKU Terdaftar</p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {kpis.totalSku} Produk
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Nilai Stok (Modal HPP)</p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrency(kpis.costVal, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Potensi Omzet Stok</p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatCurrency(kpis.retailVal, settings.currencySymbol)}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Peringatan Stok Menipis</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono-tabular ${
              kpis.lowCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {kpis.lowCount} SKU
          </p>
        </div>
      </section>

      {/* Search & Category Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari SKU, nama produk, atau kategori..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat === 'ALL' ? 'Semua Kategori' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Table */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">SKU</th>
                <th className="px-4 py-3">Nama Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">HPP (Modal)</th>
                <th className="px-4 py-3 text-right">Harga Jual</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProducts.map((p) => {
                const marginPct =
                  p.sellPrice > 0
                    ? Math.round(((p.sellPrice - p.costPrice) / p.sellPrice) * 100)
                    : 0;
                const isLow = p.stock <= p.minStock;
                return (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                      {p.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      <div>{p.name}</div>
                      {!p.isActive && (
                        <span className="text-[11px] text-slate-400">Nonaktif di Kasir</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {p.categoryName}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatCurrency(p.costPrice, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatCurrency(p.sellPrice, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {marginPct}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          p.stock <= 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : isLow
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isLow && <AlertTriangle className="h-3.5 w-3.5" />}
                        <span>
                          {p.stock} {p.unit}
                        </span>
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openStockModal(p)}
                          title="Restok / Opname"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ArrowUpDown className="h-3 w-3" />
                          <span>Stok</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          aria-label={`Ubah ${p.name}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          aria-label={`Hapus ${p.name}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                    Tidak ada produk POS ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Product Add / Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingProduct ? 'Edit Produk POS' : 'Tambah Produk POS Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kode SKU / Barcode
                  </label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <input
                    type="text"
                    required
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    placeholder="Minuman / Makanan / Produk Ritel"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Produk
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Es Kopi Klepon"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="cup / pcs / kg"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Modal / HPP
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Harga Jual
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Stok Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Stok Min.
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Tampilkan produk di layar Kasir POS</span>
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-lg font-semibold ${accent.primaryBtn}`}
                >
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment / Restock Modal (Synced with Expense Ledger & Budget!) */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-emerald-600" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                  Kelola Stok · {stockModalProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleStockSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjustMode('add')}
                  className={`py-2 rounded-md font-semibold ${
                    adjustMode === 'add'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Restok Masuk (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustMode('sub')}
                  className={`py-2 rounded-md font-semibold ${
                    adjustMode === 'sub'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Kurangi / Opname (-)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah ({stockModalProduct.unit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={adjustQty}
                    onChange={(e) => {
                      setAdjustQty(e.target.value);
                      const q = Math.max(0, Number(e.target.value) || 0);
                      setExpenseTotalCost(String(q * stockModalProduct.costPrice));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Stok Saat Ini
                  </label>
                  <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono-tabular">
                    {stockModalProduct.stock} {stockModalProduct.unit}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan Penyesuaian
                </label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {adjustMode === 'add' && (
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={recordExpense}
                      onChange={(e) => setRecordExpense(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Catat pembelian restok ke Buku Kas & Dompet</span>
                  </label>

                  {recordExpense && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Bayar Dari Dompet
                        </label>
                        <select
                          value={expenseWalletId}
                          onChange={(e) => setExpenseWalletId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          {activeWallets.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Total Biaya Belanja
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={expenseTotalCost}
                          onChange={(e) => setExpenseTotalCost(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-tabular"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-lg font-semibold ${accent.primaryBtn}`}
                >
                  Terapkan Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
