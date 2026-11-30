import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { AdminCmsView } from './components/AdminCmsView';
import { ApkShareModal } from './components/ApkShareModal';
import { DashboardView } from './components/DashboardView';
import { DevOpsArchitectureView } from './components/DevOpsArchitectureView';
import { DriveConfirmModal } from './components/DriveConfirmModal';
import { ReceiptPreviewModal } from './components/ReceiptPreviewModal';
import { ReportsView } from './components/ReportsView';
import { Sidebar, type NavTabId } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { WalletsBudgetsView } from './components/WalletsBudgetsView';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  applyTransactionToWallets,
  calculateCashflowSummary,
  evaluateBudgets,
} from './lib/financeEngine';
import {
  DEFAULT_DRIVE_FILENAME,
  DEFAULT_DRIVE_FOLDER,
  getDriveAccessToken,
  initGoogleAuth,
  listAppDriveFiles,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  switchGoogleDriveAccount,
  syncDatasetWithGoogleDrive,
  type DriveStorageTarget,
} from './lib/googleDriveSync';
import {
  clearSyncQueue,
  createLocalSeedDataset,
  enqueueSyncMutation,
  getDeviceMeta,
  loadOfflineDataset,
  loadSyncQueue,
  saveOfflineDataset,
  setDeviceMeta,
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

const DEFAULT_SETTINGS: AppSettings = createLocalSeedDataset().appSettings;

const TAB_TITLES: Record<NavTabId, string> = {
  dashboard: 'Ringkasan Arus Kas',
  transactions: 'Buku Kas & Lampiran Struk',
  wallets: 'Multi-Dompet & Anggaran',
  reports: 'Laporan Resmi PDF & Excel',
  admin: 'Admin CMS & Keamanan Perangkat',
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

  // Offline-first by default; Online Mode + Google Drive unlocks only after device installation
  const {
    isInstallable,
    isInstalled,
    isIOS,
    install: nativeInstall,
    confirmManualInstall,
  } = usePWAInstall();

  const [isOfflineMode, setIsOfflineMode] = useState(true);
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Google Drive Auth & user-defined storage target
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState(false);
  const [driveConfirmOpen, setDriveConfirmOpen] = useState(false);
  const [driveTarget, setDriveTarget] = useState<DriveStorageTarget>({
    folderName: DEFAULT_DRIVE_FOLDER,
    fileName: DEFAULT_DRIVE_FILENAME,
  });

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [previewTx, setPreviewTx] = useState<Transaction | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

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

  // Initialize Firebase Google Auth state listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setHasDriveToken(Boolean(getDriveAccessToken()));
      },
      () => {
        setGoogleUser(null);
        setHasDriveToken(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // When device gets installed, allow switching to Online Mode automatically if network is available
  useEffect(() => {
    if (isInstalled && !isBrowserOffline) {
      setIsOfflineMode(false);
    } else if (!isInstalled) {
      setIsOfflineMode(true);
    }
  }, [isInstalled, isBrowserOffline]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 5000);
  }, []);

  useEffect(() => {
    if (dataset.appSettings?.brandName) {
      document.title = `${dataset.appSettings.brandName} — Manajemen Keuangan & Arus Kas Offline-First`;
    }
  }, [dataset.appSettings?.brandName]);

  // Pure Offline-First Boot: loads from IndexedDB or creates local seed dataset with zero server dependency
  useEffect(() => {
    let active = true;

    async function initOfflineFirst() {
      const [localData, localQueue, savedDriveTarget] = await Promise.all([
        loadOfflineDataset(),
        loadSyncQueue(),
        getDeviceMeta('drive_storage_target'),
      ]);

      if (!active) return;

      if (
        savedDriveTarget &&
        typeof savedDriveTarget === 'object' &&
        typeof (savedDriveTarget as DriveStorageTarget).fileName === 'string'
      ) {
        setDriveTarget(savedDriveTarget as DriveStorageTarget);
      }

      if (localData) {
        setDataset(localData);
        setSyncQueue(localQueue);
        if (localData.appSettings?.defaultTheme) {
          setTheme(localData.appSettings.defaultTheme);
        }
      } else {
        const seed = createLocalSeedDataset();
        await saveOfflineDataset(seed);
        setDataset(seed);
        setSyncQueue([]);
      }
      setLoading(false);
    }

    void initOfflineFirst();
    return () => {
      active = false;
    };
  }, []);

  const persistMutation = useCallback(
    async (nextDataset: FinanceDataset, mutation: SyncQueueItem) => {
      setDataset(nextDataset);
      setSyncQueue((prev) => [...prev, mutation]);
      await saveOfflineDataset(nextDataset);
      await enqueueSyncMutation(mutation);
    },
    []
  );

  const handleGoogleSignIn = async () => {
    if (!isInstalled) {
      showNotice('Instal aplikasi di perangkat terlebih dahulu untuk terhubung ke Google Drive.');
      return;
    }
    try {
      const { user } = await signInWithGoogleDrive();
      setGoogleUser(user);
      setHasDriveToken(true);
      setIsOfflineMode(false);
      showNotice(`Terhubung ke Google Drive (${user.email}).`);
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.'
      );
    }
  };

  const handleSwitchGoogleAccount = async () => {
    if (!isInstalled) {
      showNotice('Instal aplikasi di perangkat terlebih dahulu untuk mengganti Google Drive.');
      return;
    }
    try {
      const { user } = await switchGoogleDriveAccount();
      setGoogleUser(user);
      setHasDriveToken(true);
      setIsOfflineMode(false);
      // Reset fileId so the new Google Drive creates/finds its own file in the configured folder
      const nextTarget: DriveStorageTarget = {
        folderName: driveTarget.folderName,
        fileName: driveTarget.fileName,
      };
      setDriveTarget(nextTarget);
      await setDeviceMeta('drive_storage_target', nextTarget);
      showNotice(`Google Drive diganti ke akun ${user.email}.`);
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'Gagal mengganti akun Google Drive.'
      );
    }
  };

  const handleUpdateDriveTarget = async (next: DriveStorageTarget) => {
    setDriveTarget(next);
    await setDeviceMeta('drive_storage_target', next);
  };

  const handleListDriveFiles = async () => {
    if (!isInstalled) return [];
    const token = getDriveAccessToken();
    if (!token) return [];
    return listAppDriveFiles(token);
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleDrive();
    setGoogleUser(null);
    setHasDriveToken(false);
    showNotice('Koneksi Google Drive diputuskan. Data tetap aman secara offline.');
  };

  const handleExecuteDriveSync = async () => {
    if (!isInstalled) {
      setDriveConfirmOpen(false);
      showNotice('Instal aplikasi di perangkat terlebih dahulu untuk sinkronisasi Google Drive.');
      return;
    }
    const token = getDriveAccessToken();
    if (!token) {
      setDriveConfirmOpen(false);
      showNotice('Silakan Sign in with Google terlebih dahulu.');
      return;
    }
    setIsSyncing(true);
    try {
      const result = await syncDatasetWithGoogleDrive(token, dataset, driveTarget);
      const updatedTarget: DriveStorageTarget = {
        ...driveTarget,
        fileId: result.driveFile.id,
        fileName: result.driveFile.name,
      };
      setDriveTarget(updatedTarget);
      await setDeviceMeta('drive_storage_target', updatedTarget);

      setDataset(result.mergedDataset);
      setSyncQueue([]);
      await saveOfflineDataset(result.mergedDataset);
      await clearSyncQueue();
      if (result.mergedDataset.appSettings?.defaultTheme) {
        setTheme(result.mergedDataset.appSettings.defaultTheme);
      }
      setDriveConfirmOpen(false);
      showNotice(
        `Tersinkronisasi ke Google Drive ${googleUser?.email ?? ''} (${driveTarget.folderName ? `${driveTarget.folderName}/` : ''}${result.driveFile.name}) · ${result.resolvedConflicts} konflik diselesaikan.`
      );
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'Sinkronisasi Google Drive gagal.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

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
        return;
      }
    }

    showNotice('Transaksi tersimpan di database lokal perangkat.');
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
    showNotice(`Dompet "${newWallet.name}" ditambahkan ke penyimpanan lokal.`);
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
    if (!isInstalled || isOfflineMode || isBrowserOffline) {
      showNotice('Aktifkan aplikasi terinstal dan mode online untuk mengirim ringkasan.');
      return;
    }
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
    await enqueueSyncMutation({
      id: `mut-${Date.now()}`,
      entity: 'settings',
      entityId: 'global',
      action: 'UPSERT',
      queuedAt: nextSettings.updatedAt,
    });
    setSyncQueue((prev) => [
      ...prev,
      {
        id: `mut-${Date.now()}`,
        entity: 'settings',
        entityId: 'global',
        action: 'UPSERT',
        queuedAt: nextSettings.updatedAt,
      },
    ]);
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
          isInstalled={isInstalled}
          isInstallable={isInstallable}
          isIOS={isIOS}
          isOfflineMode={isOfflineMode}
          isBrowserOffline={isBrowserOffline}
          googleUser={googleUser}
          hasDriveToken={hasDriveToken}
          pendingSyncCount={syncQueue.length}
          isSyncing={isSyncing}
          lastSyncedAt={dataset.lastSyncedAt}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleOfflineMode={() => {
            if (!isInstalled) return;
            setIsOfflineMode((v) => {
              const next = !v;
              showNotice(
                next
                  ? 'Mode Offline diaktifkan. Transaksi tetap tersimpan lokal di perangkat.'
                  : 'Mode Online diaktifkan. Anda dapat menyinkronkan database ke Google Drive.'
              );
              return next;
            });
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onSwitchGoogleAccount={handleSwitchGoogleAccount}
          onGoogleSignOut={handleGoogleSignOut}
          onRequestDriveSync={() => setDriveConfirmOpen(true)}
          onNativeInstall={nativeInstall}
          onConfirmManualInstall={async () => {
            await confirmManualInstall();
            showNotice('Aplikasi terpasang di perangkat! PIN Admin perangkat & Sinkronisasi Google Drive kini aktif.');
          }}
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
                  isInstalled={isInstalled}
                  isInstallable={isInstallable}
                  isIOS={isIOS}
                  googleUser={googleUser}
                  hasDriveToken={hasDriveToken}
                  driveTarget={driveTarget}
                  onNativeInstall={nativeInstall}
                  onConfirmManualInstall={async () => {
                    await confirmManualInstall();
                    showNotice('Aplikasi terpasang di perangkat! Silakan tentukan PIN Admin Anda dan pilih Google Drive penyimpanan.');
                  }}
                  onGoogleSignIn={handleGoogleSignIn}
                  onSwitchGoogleAccount={handleSwitchGoogleAccount}
                  onUpdateDriveTarget={handleUpdateDriveTarget}
                  onListDriveFiles={handleListDriveFiles}
                  onRequestDriveSync={() => setDriveConfirmOpen(true)}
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

      <DriveConfirmModal
        open={driveConfirmOpen}
        actionLabel="Sinkronkan ke Google Drive"
        description={`Aplikasi akan membaca dan memperbarui berkas "${driveTarget.folderName ? `${driveTarget.folderName}/` : ''}${driveTarget.fileName}" pada Google Drive akun ${googleUser?.email ?? 'Anda'} dengan ${dataset.transactions.length} transaksi, ${dataset.wallets.length} dompet, dan pengaturan aplikasi terbaru.`}
        accentColor={dataset.appSettings.accentColor}
        loading={isSyncing}
        onConfirm={handleExecuteDriveSync}
        onCancel={() => setDriveConfirmOpen(false)}
      />
    </div>
  );
}
