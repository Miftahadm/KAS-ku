import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  ShoppingCart,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildDailyCashflowSeries } from '../lib/financeEngine';
import { formatCurrency, formatShortDate } from '../lib/format';
import { summarizePosPerformance } from '../lib/posEngine';
import type {
  AppSettings,
  BudgetEvaluation,
  CashflowSummary,
  Category,
  PosOrder,
  PosProduct,
  PosShift,
  Transaction,
  Wallet,
} from '../types/finance';

interface DashboardViewProps {
  summary: CashflowSummary;
  wallets: Wallet[];
  transactions: Transaction[];
  categories: Category[];
  budgetEvaluations: BudgetEvaluation[];
  posOrders?: PosOrder[];
  posProducts?: PosProduct[];
  activeShift?: PosShift | null;
  settings: AppSettings;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onNavigateTab: (
    tab: 'transactions' | 'wallets' | 'reports' | 'pos_terminal' | 'pos_inventory'
  ) => void;
  onInspectReceipt: (tx: Transaction) => void;
}

export function DashboardView({
  summary,
  wallets,
  transactions,
  categories,
  budgetEvaluations,
  posOrders = [],
  posProducts = [],
  activeShift = null,
  settings,
  selectedMonth,
  onSelectMonth,
  onNavigateTab,
  onInspectReceipt,
}: DashboardViewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const isKasPlus = settings.appMode === 'kasplus';

  const posSummary = useMemo(
    () =>
      isKasPlus
        ? summarizePosPerformance(posOrders, posProducts, selectedMonth)
        : null,
    [isKasPlus, posOrders, posProducts, selectedMonth]
  );

  const series = useMemo(() => {
    const anchor = `${selectedMonth}-30T23:59:59.000Z`;
    return buildDailyCashflowSeries(transactions, 14, anchor);
  }, [transactions, selectedMonth]);

  const maxBarValue = useMemo(() => {
    const maxVal = Math.max(
      100000,
      ...series.flatMap((p) => [p.income, p.expense])
    );
    return maxVal;
  }, [series]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w.name])), [wallets]);

  const recentTx = useMemo(
    () => transactions.filter((t) => !t.deletedAt).slice(0, 6),
    [transactions]
  );

  const alertBudgets = budgetEvaluations.filter(
    (b) => b.status === 'warning' || b.status === 'exceeded'
  );

  return (
    <div className="space-y-8">
      {/* Header Intro & Period Control */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            {settings.welcomeHeadline}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {settings.tagline}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="dash-month" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Periode
          </label>
          <input
            id="dash-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* 4-Column KPI Strip (Flat Single-Elevation) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Ringkasan metrik keuangan">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Saldo Aktif · {wallets.filter((w) => !w.isArchived).length} Dompet
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
            {formatCurrency(summary.totalBalance, settings.currencySymbol)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pemasukan Periode · {selectedMonth}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatCurrency(summary.periodIncome, settings.currencySymbol)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pengeluaran Periode · {summary.transactionCount} Transaksi
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
            {formatCurrency(summary.periodExpense, settings.currencySymbol)}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Arus Kas Bersih · Struk {summary.receiptCoveragePct}%
          </p>
          <p
            className={`mt-2 text-2xl font-bold font-mono-tabular ${
              summary.netCashflow >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netCashflow, settings.currencySymbol)}
          </p>
        </div>
      </section>

      {/* Conditional KAS-plus POS Summary Strip (only visible when appMode === 'kasplus') */}
      {isKasPlus && posSummary && (
        <section
          aria-label="Ringkasan POS KAS-plus"
          className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-emerald-600" />
                <span>Performa POS Terintegrasi (KAS-plus)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeShift
                  ? `Shift Aktif: ${activeShift.cashierName} · ${activeShift.orderCount} struk`
                  : 'Shift kasir belum dibuka'}{' '}
                · Tersinkron langsung ke Buku Kas & Multi-Dompet
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('pos_inventory')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Stok & Produk ({posSummary.lowStockProducts.length} menipis)
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('pos_terminal')}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold"
              >
                Buka Kasir POS
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400">Omzet POS · {posSummary.completedCount} Struk</p>
              <p className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                {formatCurrency(posSummary.revenue, settings.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Laba Kotor (Margin {posSummary.marginPct}%)</p>
              <p className="mt-1 text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
                {formatCurrency(posSummary.grossProfit, settings.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Rata-rata Nilai Struk</p>
              <p className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                {formatCurrency(posSummary.avgTicket, settings.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400">Nilai Persediaan (HPP)</p>
              <p className="mt-1 text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                {formatCurrency(posSummary.inventoryValuationCost, settings.currencySymbol)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main Split: 14-Day Cashflow Chart + Budget Alerts & Wallets */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Tren Arus Kas 14 Hari Terakhir
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Perbandingan pemasukan dan pengeluaran harian
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-400 dark:bg-slate-600" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="relative h-56 flex items-end gap-2 pt-6 pb-2 border-b border-slate-200 dark:border-slate-800">
            {series.map((pt, idx) => {
              const incH = Math.max(2, Math.round((pt.income / maxBarValue) * 100));
              const expH = Math.max(2, Math.round((pt.expense / maxBarValue) * 100));
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={pt.dateKey}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[11px] font-mono-tabular whitespace-nowrap pointer-events-none shadow-sm">
                      <div>{pt.label}</div>
                      <div>Masuk: {formatCurrency(pt.income, settings.currencySymbol)}</div>
                      <div>Keluar: {formatCurrency(pt.expense, settings.currencySymbol)}</div>
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center gap-1 h-[85%]">
                    <div
                      style={{ height: `${pt.income > 0 ? incH : 2}%` }}
                      className="w-2.5 sm:w-3 rounded-t bg-emerald-600 transition-opacity group-hover:opacity-85"
                    />
                    <div
                      style={{ height: `${pt.expense > 0 ? expH : 2}%` }}
                      className="w-2.5 sm:w-3 rounded-t bg-slate-400 dark:bg-slate-600 transition-opacity group-hover:opacity-85"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between pt-2 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
            <span>{series[0]?.label}</span>
            <span>{series[Math.floor(series.length / 2)]?.label}</span>
            <span>{series[series.length - 1]?.label}</span>
          </div>
        </div>

        {/* Budget Warnings & Wallet Summary */}
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Status Anggaran
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('wallets')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline-offset-4 hover:underline"
              >
                Kelola
              </button>
            </div>

            {settings.enableBudgetAlerts && alertBudgets.length > 0 ? (
              <div className="mt-4 space-y-3">
                {alertBudgets.map((b) => (
                  <div
                    key={b.budget.id}
                    className="py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {b.categoryName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium font-mono-tabular ${
                          b.status === 'exceeded'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {b.status === 'exceeded' ? 'Melebihi Batas' : 'Mendekati Batas'} ({b.utilizationPct}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                        className={`h-full ${
                          b.status === 'exceeded' ? 'bg-rose-600' : 'bg-amber-500'
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Semua anggaran periode {selectedMonth} dalam batas aman.</span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Saldo Multi-Dompet
            </h4>
            <div className="space-y-2.5">
              {wallets
                .filter((w) => !w.isArchived)
                .map((w) => (
                  <div key={w.id} className="flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">
                        {w.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {w.type} {w.accountCode ? `· ${w.accountCode}` : ''}
                      </span>
                    </div>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white shrink-0">
                      {formatCurrency(w.balance, settings.currencySymbol)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* Recent Transactions Table */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Transaksi Terakhir
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('transactions')}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline-offset-4 hover:underline"
          >
            Lihat semua buku kas
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada transaksi tercatat pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-6 py-3">Tanggal</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3">Kategori · Dompet</th>
                  <th className="px-4 py-3">Struk</th>
                  <th className="px-6 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {recentTx.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-3 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(tx.occurredAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        {tx.type === 'INCOME' ? (
                          <ArrowDownLeft className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4 text-rose-600 shrink-0" />
                        )}
                        <span className="truncate max-w-xs">{tx.description}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {catMap.get(tx.categoryId) ?? '-'} · {walletMap.get(tx.walletId) ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {tx.receiptName || tx.receiptDataUrl ? (
                        <button
                          type="button"
                          onClick={() => onInspectReceipt(tx)}
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Lihat</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono-tabular font-semibold whitespace-nowrap ${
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
