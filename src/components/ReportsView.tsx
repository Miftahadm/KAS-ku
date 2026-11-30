import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useMemo } from 'react';
import { formatCurrency, formatShortDate } from '../lib/format';
import {
  exportOfficialPdfStatement,
  exportTransactionsToExcel,
} from '../lib/reportExport';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  BudgetEvaluation,
  CashflowSummary,
  Category,
  PosOrder,
  PosProduct,
  Transaction,
  Wallet,
} from '../types/finance';

interface ReportsViewProps {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  budgetEvaluations: BudgetEvaluation[];
  summary: CashflowSummary;
  settings: AppSettings;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  posOrders?: PosOrder[];
  posProducts?: PosProduct[];
}

export function ReportsView({
  transactions,
  wallets,
  categories,
  budgetEvaluations,
  summary,
  settings,
  selectedMonth,
  onSelectMonth,
  posOrders = [],
  posProducts = [],
}: ReportsViewProps) {
  const accent = getAccentClasses(settings.accentColor);

  const periodTransactions = useMemo(
    () =>
      transactions.filter(
        (t) => !t.deletedAt && t.occurredAt.slice(0, 7) === selectedMonth
      ),
    [transactions, selectedMonth]
  );

  const periodPosOrders = useMemo(
    () => posOrders.filter((o) => o.occurredAt.slice(0, 7) === selectedMonth),
    [posOrders, selectedMonth]
  );

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const handleExportPdf = () => {
    exportOfficialPdfStatement({
      transactions: periodTransactions,
      wallets,
      categories,
      summary,
      settings,
      periodLabel: selectedMonth,
      posOrders: periodPosOrders,
    });
  };

  const handleExportExcel = () => {
    exportTransactionsToExcel({
      transactions: periodTransactions,
      wallets,
      categories,
      budgets: budgetEvaluations,
      summary,
      settings,
      periodLabel: selectedMonth,
      posOrders: periodPosOrders,
      posProducts,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Laporan Keuangan Resmi (PDF & Excel)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ekspor langsung dari database lokal offline maupun snapshot tersinkronisasi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            aria-label="Pilih bulan laporan"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-tabular"
          />

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${accent.primaryBtn}`}
          >
            <FileDown className="h-4 w-4" />
            <span>Ekspor PDF Resmi</span>
          </button>
        </div>
      </div>

      {/* Official Statement Document Preview */}
      <article className="p-6 sm:p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pratinjau Dokumen Resmi
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              {settings.entityName}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Laporan Arus Kas & Buku Besar · Periode {selectedMonth}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            <div>Sistem: {settings.brandName}</div>
            <div>Jumlah Entri: {periodTransactions.length}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-2">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Pemasukan</p>
            <p className="mt-1 text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {formatCurrency(summary.periodIncome, settings.currencySymbol)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Pengeluaran</p>
            <p className="mt-1 text-lg font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
              {formatCurrency(summary.periodExpense, settings.currencySymbol)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Arus Kas Bersih</p>
            <p className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
              {formatCurrency(summary.netCashflow, settings.currencySymbol)}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800 pt-4">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Tanggal</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3">Dompet</th>
                <th className="py-2.5 px-3">Keterangan</th>
                <th className="py-2.5 pl-4 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {periodTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 pr-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                    {formatShortDate(tx.occurredAt)}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {catMap.get(tx.categoryId) ?? '-'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {walletMap.get(tx.walletId) ?? '-'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                    {tx.description}
                  </td>
                  <td className="py-2.5 pl-4 text-right font-mono-tabular font-semibold whitespace-nowrap">
                    {formatCurrency(
                      tx.type === 'EXPENSE' ? -tx.amount : tx.amount,
                      settings.currencySymbol
                    )}
                  </td>
                </tr>
              ))}
              {periodTransactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Belum ada transaksi pada periode {selectedMonth}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
