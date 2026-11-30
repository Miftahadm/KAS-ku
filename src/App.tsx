import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminCmsView } from './components/AdminCmsView';
import { ApkShareModal } from './components/ApkShareModal';
import { DashboardView } from './components/DashboardView';
import { DevOpsArchitectureView } from './components/DevOpsArchitectureView';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { ReportsView } from './components/ReportsView';
import { Sidebar, type NavTabId } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { WalletsBudgetsView } from './components/WalletsBudgetsView';
import {
  applyTransactionToWallets,
  calculateCashflowSummary,
  evaluateBudgets,
} from './lib/financeEngine';
import {
  clearSyncQueue,
  enqueueSyncMutation,
  loadOfflineDataset,
  loadSyncQueue,
  saveOfflineDataset,
} from './lib/offlineDb';
import type {
  AppSettings,
  Budget,
  FinanceDataset,
  SyncQueueItem,
  Transaction,
  Wallet,
  WalletType,
} from './types/finance';

const DEFAULT_SETTINGS: AppSettings = {
  id: 'global',
  brandName: 'KAS-ku',
  entityName: 'Kopi & Roti Nusantara UMKM',
  welcomeHeadline: 'Ringkasan Arus Kas & Operasional',
  tagline: 'Pencatatan kas offline-first dengan sinkronisasi GitHub & laporan resmi.',
  accentColor: 'emerald',
  defaultTheme: 'light',
  tableDensity: 'comfortable',
  currencySymbol: 'Rp',
  apkVersion: '2.4.0',
  apkDownloadUrl: '',
  enableReceiptOcr: true,
  enableBudgetAlerts: true,
  autoSyncOnOnline: true,
  updatedAt: new Date().toISOString(),
};

const TAB_TITLES: Record<NavTabId, string> = {
  dashboard: 'Ringkasan Arus Kas',
  transactions: 'Buku Kas & Lampiran Struk',
  wallets: 'Multi-Dompet & Anggaran',
  reports: 'Laporan Resmi PDF & Excel',
  admin: 'Admin CMS Terenkripsi',
  devops: 'Arsitektur 6-Lapis & API',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTabId>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [dataset, setDataset] = useState<FinanceDataset>({
    wallets: [],
    categories: [],
    transactions: [],
    budgets: [],
    appSettings: DEFAULT_SETTINGS,
  });
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [previewTx, setPreviewTx] = useState<Transaction | null>(null);

  // Admin Bearer token kept strictly in React memory (never persisted in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Sync Tailwind dark class with root <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Monitor browser online/offline state
  useEffect(() => {
    const onOnline = () => setIsBrowserOffline(false);
    const onOffline = () => setIsBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  // Sync document title dynamically with Admin CMS brandName
  useEffect(() => {
    if (dataset.appSettings?.brandName) {
      document.title = `${dataset.appSettings.brandName} — Manajemen Keuangan & Arus Kas Offline-First`;
    }
  }, [dataset.appSettings?.brandName]);

  const applyRemoteSettingsIfNewer = useCallback(
    async (remoteSettings: AppSettings, notifyOnRemoteChange: boolean) => {
      if (!remoteSettings || !remoteSettings.updatedAt) return;
      setDataset((prev) => {
        const prevTs = Date.parse(prev.appSettings?.updatedAt || '') || 0;
        const nextTs = Date.parse(remoteSettings.updatedAt) || 0;
        if (nextTs <= prevTs) return prev;

        const nextDataset: FinanceDataset = {
          ...prev,
          appSettings: remoteSettings,
        };
        if (remoteSettings.defaultTheme) {
          setTheme(remoteSettings.defaultTheme);
        }
        void saveOfflineDataset(nextDataset);
        if (notifyOnRemoteChange) {
          showNotice('Konfigurasi aplikasi diperbarui oleh Admin.');
        }
        return nextDataset;
      });
    },
    [showNotice]
  );

  // Offline-first boot sequence: load IndexedDB immediately, then reconcile with /api/bootstrap if online
  useEffect(() => {
    let active = true;

    async function init() {
      const [localData, localQueue] = await Promise.all([
        loadOfflineDataset(),
        loadSyncQueue(),
      ]);

      if (active && localData) {
        setDataset(localData);
        setSyncQueue(localQueue);
        if (localData.appSettings?.defaultTheme) {
          setTheme(localData.appSettings.defaultTheme);
        }
        setLoading(false);
      }

      if (navigator.onLine) {
        try {
          const res = await fetch('/api/bootstrap');
          const json = await res.json();
          if (active && json.ok && json.data) {
            if (!localData || localQueue.length === 0) {
              setDataset(json.data);
              if (json.data.appSettings?.defaultTheme) {
                setTheme(json.data.appSettings.defaultTheme);
              }
              await saveOfflineDataset(json.data);
            } else {
              // Keep local pending mutations, refresh appSettings from cloud
              const updatedLocal: FinanceDataset = {
                ...localData,
                appSettings: json.data.appSettings,
              };
              setDataset(updatedLocal);
              if (json.data.appSettings?.defaultTheme) {
                setTheme(json.data.appSettings.defaultTheme);
              }
              await saveOfflineDataset(updatedLocal);
            }
          }
        } catch {
          // Remain usable completely offline
        }
      }

      if (active) setLoading(false);
    }

    init();
    return () => {
      active = false;
    };
  }, []);

  // Real-time cross-device Admin CMS synchronization (SSE + focus/visibility/online fallback)
  useEffect(() => {
    if (isOfflineSimulated || isBrowserOffline) return;

    const pullLatestSettings = async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        const json = await res.json();
        if (json.ok && json.appSettings) {
          await applyRemoteSettingsIfNewer(json.appSettings, true);
        }
      } catch {
        // Ignore transient offline error
      }
    };

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/settings/stream');
      es.addEventListener('appSettings:updated', (evt) => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as AppSettings;
          void applyRemoteSettingsIfNewer(parsed, true);
        } catch {
          // Ignore malformed event
        }
      });
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullLatestSettings();
      }
    };
    window.addEventListener('focus', pullLatestSettings);
    window.addEventListener('online', pullLatestSettings);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      es?.close();
      window.removeEventListener('focus', pullLatestSettings);
      window.removeEventListener('online', pullLatestSettings);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isOfflineSimulated, isBrowserOffline, applyRemoteSettingsIfNewer]);

  const persistMutation = useCallback(
    async (nextDataset: FinanceDataset, mutation: SyncQueueItem) => {
      setDataset(nextDataset);
      setSyncQueue((prev) => [...prev, mutation]);
      await saveOfflineDataset(nextDataset);
      await enqueueSyncMutation(mutation);
    },
    []
  );

  const handleSyncNow = useCallback(async () => {
    if (isOfflineSimulated || isBrowserOffline || isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync/github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: 'kasku-web-client',
          lastSyncedAt: dataset.lastSyncedAt,
          mutations: syncQueue,
          snapshot: {
            wallets: dataset.wallets,
            categories: dataset.categories,
            transactions: dataset.transactions,
            budgets: dataset.budgets,
          },
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.data) {
        setDataset(json.data);
        setSyncQueue([]);
        await saveOfflineDataset(json.data);
        await clearSyncQueue();
        showNotice(
          `Sinkronisasi selesai (${json.githubSync?.mode === 'github-api' ? 'GitHub API' : 'Cloud Ledger'} · SHA ${json.githubSync?.commitSha ?? '-'}).`
        );
      } else {
        showNotice(json.error || 'Sinkronisasi gagal.');
      }
    } catch {
      showNotice('Koneksi ke server sinkronisasi gagal. Data tetap aman di penyimpanan lokal.');
    } finally {
      setIsSyncing(false);
    }
  }, [dataset, isBrowserOffline, isOfflineSimulated, isSyncing, showNotice, syncQueue]);

  // Auto-sync when switching back online if enabled and queue has items
  useEffect(() => {
    const effectiveOffline = isOfflineSimulated || isBrowserOffline;
    if (
      !effectiveOffline &&
      dataset.appSettings.autoSyncOnOnline &&
      syncQueue.length > 0 &&
      !isSyncing
    ) {
      handleSyncNow();
    }
  }, [
    isOfflineSimulated,
    isBrowserOffline,
    dataset.appSettings.autoSyncOnOnline,
    syncQueue.length,
    isSyncing,
    handleSyncNow,
  ]);

  const summary = useMemo(
    () => calculateCashflowSummary(dataset.wallets, dataset.transactions, selectedMonth),
    [dataset.wallets, dataset.transactions, selectedMonth]
  );

  const budgetEvaluations = useMemo(
    () =>
      evaluateBudgets(
        dataset.budgets,
        dataset.transactions,
        dataset.categories,
        selectedMonth
      ),
    [dataset.budgets, dataset.transactions, dataset.categories, selectedMonth]
  );

  const handleCreateTransaction = async (
    txInput: Omit<Transaction, 'id' | 'syncStatus' | 'syncVersion' | 'createdAt' | 'updatedAt'>
  ) => {
    const nowIso = new Date().toISOString();
    const newTx: Transaction = {
      ...txInput,
      id: `tx-${Date.now().toString(36)}`,
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextWallets = applyTransactionToWallets(dataset.wallets, newTx, 'apply');
    const nextTransactions = [newTx, ...dataset.transactions];
    const nextDataset: FinanceDataset = {
      ...dataset,
      wallets: nextWallets,
      transactions: nextTransactions,
    };

    await persistMutation(nextDataset, {
      id: `mut-${Date.now()}`,
      entity: 'transaction',
      entityId: newTx.id,
      action: 'UPSERT',
      queuedAt: nowIso,
    });

    const txMonth = newTx.occurredAt.slice(0, 7);
    setSelectedMonth(txMonth);

    // Check budget threshold alert
    if (newTx.type === 'EXPENSE' && dataset.appSettings.enableBudgetAlerts) {
      const nextEvals = evaluateBudgets(
        dataset.budgets,
        nextTransactions,
        dataset.categories,
        txMonth
      );
      const hit = nextEvals.find(
        (b) => b.budget.categoryId === newTx.categoryId && b.status !== 'nominal'
      );
      if (hit) {
        showNotice(
          `Peringatan Anggaran ${hit.categoryName}: penggunaan mencapai ${hit.utilizationPct}% dari batas bulanan.`
        );
        if (!isOfflineSimulated && !isBrowserOffline && hit.budget.notifyTelegram) {
          fetch('/api/monitoring/alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              level: hit.status === 'exceeded' ? 'error' : 'warning',
              source: 'telegram',
              title: `Peringatan Anggaran ${hit.categoryName}`,
              message: `Utilisasi ${hit.utilizationPct}% (${hit.spentAmount} / ${hit.budget.limitAmount}).`,
            }),
          }).catch(() => {});
        }
        return;
      }
    }

    showNotice(
      isOfflineSimulated || isBrowserOffline
        ? 'Transaksi disimpan secara offline ke database lokal.'
        : 'Transaksi dicatat ke buku kas.'
    );
  };

  const handleDeleteTransaction = async (txId: string) => {
    const target = dataset.transactions.find((t) => t.id === txId);
    if (!target || target.deletedAt) return;

    const nowIso = new Date().toISOString();
    const nextWallets = applyTransactionToWallets(dataset.wallets, target, 'revert');
    const nextTransactions = dataset.transactions.map((t) =>
      t.id === txId
        ? {
            ...t,
            deletedAt: nowIso,
            syncStatus: 'PENDING' as const,
            syncVersion: t.syncVersion + 1,
            updatedAt: nowIso,
          }
        : t
    );

    await persistMutation(
      {
        ...dataset,
        wallets: nextWallets,
        transactions: nextTransactions,
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'transaction',
        entityId: txId,
        action: 'DELETE',
        queuedAt: nowIso,
      }
    );

    showNotice('Transaksi dihapus dan saldo dompet telah direkonsiliasi.');
  };

  const handleAddWallet = async (input: {
    name: string;
    type: WalletType;
    balance: number;
    accountCode?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const newWallet: Wallet = {
      id: `w-${Date.now().toString(36)}`,
      name: input.name,
      type: input.type,
      currency: 'IDR',
      balance: input.balance,
      accountCode: input.accountCode,
      isArchived: false,
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await persistMutation(
      {
        ...dataset,
        wallets: [...dataset.wallets, newWallet],
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'wallet',
        entityId: newWallet.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice(`Dompet "${newWallet.name}" ditambahkan.`);
  };

  const handleSaveBudget = async (input: {
    categoryId: string;
    periodMonth: string;
    limitAmount: number;
    alertThreshold: number;
  }) => {
    const nowIso = new Date().toISOString();
    const existing = dataset.budgets.find(
      (b) => b.categoryId === input.categoryId && b.periodMonth === input.periodMonth
    );

    const nextBudget: Budget = existing
      ? {
          ...existing,
          limitAmount: input.limitAmount,
          alertThreshold: input.alertThreshold,
          syncVersion: existing.syncVersion + 1,
          updatedAt: nowIso,
        }
      : {
          id: `b-${Date.now().toString(36)}`,
          categoryId: input.categoryId,
          periodMonth: input.periodMonth,
          limitAmount: input.limitAmount,
          alertThreshold: input.alertThreshold,
          notifyTelegram: true,
          syncVersion: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    const nextBudgets = existing
      ? dataset.budgets.map((b) => (b.id === existing.id ? nextBudget : b))
      : [...dataset.budgets, nextBudget];

    await persistMutation(
      {
        ...dataset,
        budgets: nextBudgets,
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'budget',
        entityId: nextBudget.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice('Target anggaran bulanan disimpan.');
  };

  const handleSendTelegramSummary = async () => {
    await fetch('/api/monitoring/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: 'info',
        source: 'telegram',
        title: `Ringkasan Arus Kas ${dataset.appSettings.entityName} (${selectedMonth})`,
        message: `Saldo Total: Rp ${summary.totalBalance.toLocaleString('id-ID')} | Masuk: Rp ${summary.periodIncome.toLocaleString('id-ID')} | Keluar: Rp ${summary.periodExpense.toLocaleString('id-ID')} | Bersih: Rp ${summary.netCashflow.toLocaleString('id-ID')}.`,
      }),
    });
  };

  const handleSettingsUpdated = async (nextSettings: AppSettings) => {
    const nextDataset = { ...dataset, appSettings: nextSettings };
    setDataset(nextDataset);
    setTheme(nextSettings.defaultTheme);
    await saveOfflineDataset(nextDataset);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        settings={dataset.appSettings}
        onOpenApkModal={() => setApkModalOpen(true)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          sectionTitle={TAB_TITLES[activeTab]}
          settings={dataset.appSettings}
          isOfflineSimulated={isOfflineSimulated}
          isBrowserOffline={isBrowserOffline}
          pendingSyncCount={syncQueue.length}
          isSyncing={isSyncing}
          lastSyncedAt={dataset.lastSyncedAt}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleSimulatedOffline={() => {
            setIsOfflineSimulated((v) => {
              const next = !v;
              showNotice(
                next
                  ? 'Mode Offline (Simulasi) aktif. Semua transaksi tetap tersimpan di IndexedDB lokal.'
                  : 'Mode Online aktif kembali.'
              );
              return next;
            });
          }}
          onSyncNow={handleSyncNow}
          onOpenNewTx={() => setTxModalOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1320px] w-full mx-auto space-y-6">
          {statusNotice && (
            <div
              role="status"
              className="px-4 py-2.5 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium flex items-center justify-between gap-4"
            >
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="opacity-75 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  summary={summary}
                  wallets={dataset.wallets}
                  transactions={dataset.transactions}
                  categories={dataset.categories}
                  budgetEvaluations={budgetEvaluations}
                  settings={dataset.appSettings}
                  selectedMonth={selectedMonth}
                  onSelectMonth={setSelectedMonth}
                  onNavigateTab={setActiveTab}
                  onInspectReceipt={setPreviewTx}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  transactions={dataset.transactions}
                  wallets={dataset.wallets}
                  categories={dataset.categories}
                  settings={dataset.appSettings}
                  onDeleteTransaction={handleDeleteTransaction}
                  onInspectReceipt={setPreviewTx}
                  onOpenNewTx={() => setTxModalOpen(true)}
                />
              )}

              {activeTab === 'wallets' && (
                <WalletsBudgetsView
                  wallets={dataset.wallets}
                  categories={dataset.categories}
                  budgetEvaluations={budgetEvaluations}
                  settings={dataset.appSettings}
                  selectedMonth={selectedMonth}
                  onAddWallet={handleAddWallet}
                  onSaveBudget={handleSaveBudget}
                  onSendTelegramSummary={handleSendTelegramSummary}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  transactions={dataset.transactions}
                  wallets={dataset.wallets}
                  categories={dataset.categories}
                  budgetEvaluations={budgetEvaluations}
                  summary={summary}
                  settings={dataset.appSettings}
                  selectedMonth={selectedMonth}
                  onSelectMonth={setSelectedMonth}
                />
              )}

              {activeTab === 'admin' && (
                <AdminCmsView
                  settings={dataset.appSettings}
                  adminToken={adminToken}
                  onSetAdminToken={setAdminToken}
                  onSettingsUpdated={handleSettingsUpdated}
                />
              )}

              {activeTab === 'devops' && <DevOpsArchitectureView />}
            </>
          )}
        </main>
      </div>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        wallets={dataset.wallets}
        categories={dataset.categories}
        settings={dataset.appSettings}
        onSave={handleCreateTransaction}
      />

      <ApkShareModal
        open={apkModalOpen}
        onClose={() => setApkModalOpen(false)}
        settings={dataset.appSettings}
      />

      <ReceiptPreviewModal
        transaction={previewTx}
        settings={dataset.appSettings}
        onClose={() => setPreviewTx(null)}
      />
    </div>
  );
}
