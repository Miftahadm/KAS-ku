import { AlertTriangle, CheckCircle2, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  Budget,
  BudgetEvaluation,
  Category,
  Wallet,
  WalletType,
} from '../types/finance';

interface WalletsBudgetsViewProps {
  wallets: Wallet[];
  categories: Category[];
  budgetEvaluations: BudgetEvaluation[];
  settings: AppSettings;
  selectedMonth: string;
  onAddWallet: (w: { name: string; type: WalletType; balance: number; accountCode?: string }) => void;
  onSaveBudget: (b: { categoryId: string; periodMonth: string; limitAmount: number; alertThreshold: number }) => void;
  onSendTelegramSummary: () => Promise<void>;
}

export function WalletsBudgetsView({
  wallets,
  categories,
  budgetEvaluations,
  settings,
  selectedMonth,
  onAddWallet,
  onSaveBudget,
  onSendTelegramSummary,
}: WalletsBudgetsViewProps) {
  const accent = getAccentClasses(settings.accentColor);

  // Add Wallet form
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<WalletType>('BANK');
  const [wBalance, setWBalance] = useState('');
  const [wCode, setWCode] = useState('');

  // Add/Update Budget form
  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [bCatId, setBCatId] = useState(expenseCategories[0]?.id ?? '');
  const [bLimit, setBLimit] = useState('');
  const [bThreshold, setBThreshold] = useState('80');
  const [sendingTg, setSendingTg] = useState(false);
  const [tgNotice, setTgNotice] = useState('');

  const handleWalletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) return;
    onAddWallet({
      name: wName.trim(),
      type: wType,
      balance: Math.max(0, Number(wBalance) || 0),
      accountCode: wCode.trim() || undefined,
    });
    setWName('');
    setWBalance('');
    setWCode('');
    setShowWalletForm(false);
  };

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const limitNum = Number(bLimit);
    if (!bCatId || !limitNum || limitNum <= 0) return;
    onSaveBudget({
      categoryId: bCatId,
      periodMonth: selectedMonth,
      limitAmount: limitNum,
      alertThreshold: Math.min(99, Math.max(50, Number(bThreshold) || 80)),
    });
    setBLimit('');
    setShowBudgetForm(false);
  };

  const handleTelegramClick = async () => {
    setSendingTg(true);
    setTgNotice('');
    try {
      await onSendTelegramSummary();
      setTgNotice('Ringkasan anggaran & arus kas dikirim ke kanal monitoring.');
    } finally {
      setSendingTg(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Multi-Wallet Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Multi-Dompet (Cash, Bank & E-Wallet)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pantau saldo likuid di seluruh rekening operasional secara real-time
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowWalletForm((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${accent.primaryBtn}`}
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Dompet</span>
          </button>
        </div>

        {showWalletForm && (
          <form
            onSubmit={handleWalletSubmit}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Dompet
              </label>
              <input
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Mandiri Giro"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tipe
              </label>
              <select
                value={wType}
                onChange={(e) => setWType(e.target.value as WalletType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="CASH">Cash (Tunai)</option>
                <option value="BANK">Bank</option>
                <option value="EWALLET">E-Wallet / QRIS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Saldo Awal ({settings.currencySymbol})
              </label>
              <input
                type="number"
                min={0}
                value={wBalance}
                onChange={(e) => setWBalance(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowWalletForm(false)}
                className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {w.type} {w.accountCode ? `· ${w.accountCode}` : ''}
                </span>
                <span>{w.currency}</span>
              </div>
              <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                {w.name}
              </h3>
              <p className="mt-3 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                {formatCurrency(w.balance, settings.currencySymbol)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Budgeting Section */}
      <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Anggaran & Notifikasi Batas ({selectedMonth})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Peringatan otomatis saat pengeluaran mencapai ambang batas kategori
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTelegramClick}
              disabled={sendingTg}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingTg ? 'Mengirim...' : 'Kirim Ringkasan ke Telegram'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBudgetForm((v) => !v)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${accent.primaryBtn}`}
            >
              <Plus className="h-4 w-4" />
              <span>Atur Anggaran</span>
            </button>
          </div>
        </div>

        {tgNotice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {tgNotice}
          </p>
        )}

        {showBudgetForm && (
          <form
            onSubmit={handleBudgetSubmit}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kategori Pengeluaran
              </label>
              <select
                value={bCatId}
                onChange={(e) => setBCatId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Batas Bulanan ({settings.currencySymbol})
              </label>
              <input
                type="number"
                required
                min={1000}
                value={bLimit}
                onChange={(e) => setBLimit(e.target.value)}
                placeholder="3000000"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Ambang Notifikasi (%)
              </label>
              <input
                type="number"
                min={50}
                max={99}
                value={bThreshold}
                onChange={(e) => setBThreshold(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowBudgetForm(false)}
                className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgetEvaluations.map((b) => (
            <div
              key={b.budget.id}
              className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {b.categoryName}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium font-mono-tabular ${
                    b.status === 'exceeded'
                      ? 'text-rose-700 dark:text-rose-400'
                      : b.status === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {b.status === 'nominal' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {b.status === 'exceeded'
                      ? 'Melebihi Batas'
                      : b.status === 'warning'
                      ? 'Mendekati Batas'
                      : 'Aman'}{' '}
                    · {b.utilizationPct}%
                  </span>
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                  className={`h-full ${
                    b.status === 'exceeded'
                      ? 'bg-rose-600'
                      : b.status === 'warning'
                      ? 'bg-amber-500'
                      : accent.barFill
                  }`}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                <span>
                  Terpakai: {formatCurrency(b.spentAmount, settings.currencySymbol)}
                </span>
                <span>
                  Batas: {formatCurrency(b.budget.limitAmount, settings.currencySymbol)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
