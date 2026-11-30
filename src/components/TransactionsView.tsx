import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency, formatShortDate } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  Category,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';

interface TransactionsViewProps {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  settings: AppSettings;
  onDeleteTransaction: (txId: string) => void;
  onInspectReceipt: (tx: Transaction) => void;
  onOpenNewTx: () => void;
}

const PAGE_SIZE = 20;

export function TransactionsView({
  transactions,
  wallets,
  categories,
  settings,
  onDeleteTransaction,
  onInspectReceipt,
  onOpenNewTx,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [walletFilter, setWalletFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const accent = getAccentClasses(settings.accentColor);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tx.deletedAt) return false;
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (walletFilter !== 'ALL' && tx.walletId !== walletFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.merchant ?? ''} ${catMap.get(tx.categoryId) ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, walletFilter, search, catMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const rowPy = settings.tableDensity === 'compact' ? 'py-2' : 'py-3.5';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Buku Kas & Lampiran Struk
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {filtered.length} entri ditemukan · Tersimpan lokal untuk akses offline instan
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewTx}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 ${accent.primaryBtn}`}
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Transaksi</span>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari keterangan, mitra, atau kategori..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'INCOME', label: 'Pemasukan' },
                { id: 'EXPENSE', label: 'Pengeluaran' },
                { id: 'TRANSFER', label: 'Mutasi' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTypeFilter(opt.id);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter dompet"
            value={walletFilter}
            onChange={(e) => {
              setWalletFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {pageItems.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Tidak ada transaksi yang cocok dengan filter saat ini.
            </p>
            <button
              type="button"
              onClick={onOpenNewTx}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
            >
              <Plus className="h-4 w-4" />
              <span>Catat Transaksi Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan & Mitra</th>
                  <th className="px-4 py-3">Kategori · Dompet</th>
                  <th className="px-4 py-3">Status Sync</th>
                  <th className="px-4 py-3">Struk</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {pageItems.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className={`px-5 ${rowPy} font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                      {formatShortDate(tx.occurredAt)}
                    </td>
                    <td className={`px-4 ${rowPy}`}>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {tx.description}
                      </p>
                      {tx.merchant && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {tx.merchant}
                        </p>
                      )}
                    </td>
                    <td className={`px-4 ${rowPy} text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap`}>
                      {catMap.get(tx.categoryId) ?? '-'} · {walletMap.get(tx.walletId) ?? '-'}
                    </td>
                    <td className={`px-4 ${rowPy} text-xs whitespace-nowrap`}>
                      <span
                        className={
                          tx.syncStatus === 'PENDING'
                            ? 'text-amber-700 dark:text-amber-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {tx.syncStatus === 'PENDING' ? 'Menunggu Sync' : 'Tersinkron'}
                      </span>
                    </td>
                    <td className={`px-4 ${rowPy} text-xs whitespace-nowrap`}>
                      {tx.receiptName || tx.receiptDataUrl ? (
                        <button
                          type="button"
                          onClick={() => onInspectReceipt(tx)}
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span className="max-w-[110px] truncate">{tx.receiptName || 'Struk'}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td
                      className={`px-4 ${rowPy} text-right font-mono-tabular font-semibold whitespace-nowrap ${
                        tx.type === 'INCOME'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : tx.type === 'EXPENSE'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {tx.type === 'INCOME' ? '+' : tx.type === 'EXPENSE' ? '-' : ''}
                      {formatCurrency(tx.amount, settings.currencySymbol)}
                    </td>
                    <td className={`px-5 ${rowPy} text-right whitespace-nowrap`}>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx.id)}
                        aria-label={`Hapus transaksi ${tx.description}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <span className="tabular-nums">
              Halaman {safePage} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
