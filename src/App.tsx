import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { AdminCmsView } from './components/AdminCmsView';
import { ApkShareModal } from './components/ApkShareModal';
import { DashboardView } from './components/DashboardView';
import { DevOpsArchitectureView } from './components/DevOpsArchitectureView';
import { DriveConfirmModal } from './components/DriveConfirmModal';
import { PosHistoryShiftView } from './components/PosHistoryShiftView';
import { PosInventoryView } from './components/PosInventoryView';
import { PosReceiptModal } from './components/PosReceiptModal';
import { PosTerminalView } from './components/PosTerminalView';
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
  createDefaultPosSeed,
  createLocalSeedDataset,
  enqueueSyncMutation,
  getDeviceMeta,
  loadOfflineDataset,
  loadSyncQueue,
  saveOfflineDataset,
  setDeviceMeta,
} from './lib/offlineDb';
import {
  applyPosSaleToProducts,
  calculatePosCartTotals,
  generatePosReceiptDataUrl,
} from './lib/posEngine';
import type {
  AppOperationMode,
  AppSettings,
  Budget,
  FinanceDataset,
  PosCustomer,
  PosOrder,
  PosOrderItem,
  PosProduct,
  PosShift,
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
  pos_terminal: 'Kasir POS (KAS-plus)',
  pos_inventory: 'Katalog Produk, Stok & HPP',
  pos_history: 'Riwayat Struk, Pelanggan & Shift',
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
    posProducts: [],
    posOrders: [],
    posCustomers: [],
    posShifts: [],
  });
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [loading, setLoading] = useState(true);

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
  const [previewPosOrder, setPreviewPosOrder] = useState<PosOrder | null>(null);
  const [resumedPosOrder, setResumedPosOrder] = useState<PosOrder | null>(null);

  const isKasPlus = dataset.appSettings.appMode === 'kasplus';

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
    const brand =
      dataset.appSettings?.appMode === 'kasplus' &&
      dataset.appSettings?.brandName === 'KAS-ku'
        ? 'KAS-plus'
        : dataset.appSettings?.brandName || 'KAS-ku';
    document.title =
      dataset.appSettings?.appMode === 'kasplus'
        ? `${brand} — Manajemen Keuangan & POS Terpadu Offline-First`
        : `${brand} — Manajemen Keuangan & Arus Kas Offline-First`;
  }, [dataset.appSettings?.brandName, dataset.appSettings?.appMode]);

  // If user switches to standard KAS-ku mode while on a POS route, route back to dashboard
  useEffect(() => {
    if (
      !isKasPlus &&
      (activeTab === 'pos_terminal' ||
        activeTab === 'pos_inventory' ||
        activeTab === 'pos_history')
    ) {
      setActiveTab('dashboard');
    }
  }, [isKasPlus, activeTab]);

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

  const persistMutations = useCallback(
    async (nextDataset: FinanceDataset, mutations: SyncQueueItem[]) => {
      setDataset(nextDataset);
      setSyncQueue((prev) => [...prev, ...mutations]);
      await saveOfflineDataset(nextDataset);
      for (const m of mutations) {
        await enqueueSyncMutation(m);
      }
    },
    []
  );

  const persistMutation = useCallback(
    async (nextDataset: FinanceDataset, mutation: SyncQueueItem) => {
      await persistMutations(nextDataset, [mutation]);
    },
    [persistMutations]
  );

  const handleChangeAppMode = async (mode: AppOperationMode) => {
    if (dataset.appSettings.appMode === mode) return;
    const nowIso = new Date().toISOString();
    const posFallback = createDefaultPosSeed();
    const nextSettings: AppSettings = {
      ...dataset.appSettings,
      appMode: mode,
      updatedAt: nowIso,
    };
    const nextDataset: FinanceDataset = {
      ...dataset,
      appSettings: nextSettings,
      posProducts: dataset.posProducts?.length ? dataset.posProducts : posFallback.posProducts,
      posOrders: dataset.posOrders?.length ? dataset.posOrders : posFallback.posOrders,
      posCustomers: dataset.posCustomers?.length ? dataset.posCustomers : posFallback.posCustomers,
      posShifts: dataset.posShifts?.length ? dataset.posShifts : posFallback.posShifts,
    };

    await persistMutation(nextDataset, {
      id: `mut-${Date.now()}`,
      entity: 'settings',
      entityId: 'global',
      action: 'UPSERT',
      queuedAt: nowIso,
    });

    if (mode === 'kasplus') {
      setActiveTab('pos_terminal');
      showNotice('Mode KAS-plus aktif! Modul Kasir POS, Produk & Stok, dan Shift tersinkron dengan data kas.');
    } else {
      showNotice('Mode Standar KAS-ku aktif. Fitur POS dinonaktifkan dan data tetap tersimpan aman.');
    }
  };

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

  const activeShift = useMemo(
    () => (dataset.posShifts ?? []).find((s) => s.status === 'OPEN') ?? null,
    [dataset.posShifts]
  );

  const heldOrders = useMemo(
    () => (dataset.posOrders ?? []).filter((o) => o.status === 'HOLD'),
    [dataset.posOrders]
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

  // --- POS Handlers (KAS-plus Synchronized Operations) ---
  const handleCompletePosOrder = async (payload: {
    orderIdToReplace?: string;
    items: PosOrderItem[];
    discountAmount: number;
    taxRatePct: number;
    walletId: string;
    paidAmount: number;
    customerId?: string;
    customerName: string;
    note?: string;
  }): Promise<PosOrder> => {
    const now = new Date();
    const nowIso = now.toISOString();
    const targetWallet = dataset.wallets.find((w) => w.id === payload.walletId);
    if (!targetWallet) throw new Error('Dompet pembayaran tidak ditemukan.');

    const totals = calculatePosCartTotals(
      payload.items,
      payload.discountAmount,
      payload.taxRatePct
    );
    const changeAmount =
      targetWallet.type === 'CASH' ? Math.max(0, payload.paidAmount - totals.total) : 0;

    const existingOrderCount = (dataset.posOrders ?? []).length + 1;
    const dateStamp = nowIso.slice(0, 10).replace(/-/g, '');
    const invoiceNumber = `INV-${dateStamp}-${String(existingOrderCount).padStart(3, '0')}`;
    const orderId = payload.orderIdToReplace ?? `pos-${Date.now().toString(36)}`;
    const txId = `tx-${Date.now().toString(36)}`;

    const order: PosOrder = {
      id: orderId,
      invoiceNumber,
      items: payload.items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountApplied,
      taxRatePct: payload.taxRatePct,
      taxAmount: totals.taxAmount,
      total: totals.total,
      totalCogs: totals.totalCogs,
      grossProfit: totals.grossProfit,
      walletId: targetWallet.id,
      paymentMethodLabel: targetWallet.name,
      paidAmount: targetWallet.type === 'CASH' ? payload.paidAmount : totals.total,
      changeAmount,
      customerId: payload.customerId,
      customerName: payload.customerName,
      cashierName: activeShift?.cashierName ?? 'Kasir Utama',
      shiftId: activeShift?.id,
      linkedTransactionId: txId,
      status: 'COMPLETED',
      note: payload.note,
      occurredAt: nowIso,
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const receiptSvgUrl = generatePosReceiptDataUrl(order, dataset.appSettings);
    const salesCategoryId =
      dataset.categories.find((c) => c.type === 'INCOME')?.id ?? 'c-sales';

    const linkedTx: Transaction = {
      id: txId,
      walletId: targetWallet.id,
      categoryId: salesCategoryId,
      type: 'INCOME',
      amount: order.total,
      description: `POS ${order.invoiceNumber} (${totals.itemCount} item)`,
      merchant: order.customerName,
      occurredAt: nowIso,
      receiptName: `struk-${order.invoiceNumber}.svg`,
      receiptDataUrl: receiptSvgUrl,
      posOrderId: order.id,
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    // 1. Update Wallet Balance
    const nextWallets = applyTransactionToWallets(dataset.wallets, linkedTx, 'apply');
    // 2. Deduct Product Stock
    const nextProducts = applyPosSaleToProducts(
      dataset.posProducts ?? [],
      order.items,
      'deduct'
    );
    // 3. Update Customer Stats
    const nextCustomers = (dataset.posCustomers ?? []).map((c) =>
      c.id === payload.customerId
        ? {
            ...c,
            totalSpent: c.totalSpent + order.total,
            visitCount: c.visitCount + 1,
            points: c.points + Math.floor(order.total / 10000),
            syncVersion: c.syncVersion + 1,
            updatedAt: nowIso,
          }
        : c
    );
    // 4. Update Open Cashier Shift
    const nextShifts = (dataset.posShifts ?? []).map((sh) =>
      activeShift && sh.id === activeShift.id
        ? {
            ...sh,
            totalSales: sh.totalSales + order.total,
            orderCount: sh.orderCount + 1,
            expectedCash:
              targetWallet.type === 'CASH'
                ? sh.expectedCash + order.total
                : sh.expectedCash,
            syncVersion: sh.syncVersion + 1,
            updatedAt: nowIso,
          }
        : sh
    );
    // 5. Save Order & Linked Transaction
    const prevOrders = dataset.posOrders ?? [];
    const nextOrders = payload.orderIdToReplace
      ? [order, ...prevOrders.filter((o) => o.id !== payload.orderIdToReplace)]
      : [order, ...prevOrders];

    const nextTransactions = [linkedTx, ...dataset.transactions];

    await persistMutations(
      {
        ...dataset,
        wallets: nextWallets,
        transactions: nextTransactions,
        posProducts: nextProducts,
        posOrders: nextOrders,
        posCustomers: nextCustomers,
        posShifts: nextShifts,
      },
      [
        { id: `mut-tx-${Date.now()}`, entity: 'transaction', entityId: linkedTx.id, action: 'UPSERT', queuedAt: nowIso },
        { id: `mut-pos-${Date.now() + 1}`, entity: 'pos_order', entityId: order.id, action: 'UPSERT', queuedAt: nowIso },
      ]
    );

    setSelectedMonth(nowIso.slice(0, 7));
    showNotice(
      `Struk ${order.invoiceNumber} selesai! Saldo "${targetWallet.name}", stok produk, dan Buku Kas otomatis tersinkron.`
    );
    return order;
  };

  const handleHoldPosOrder = async (payload: {
    items: PosOrderItem[];
    discountAmount: number;
    taxRatePct: number;
    customerId?: string;
    customerName: string;
    note?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const totals = calculatePosCartTotals(
      payload.items,
      payload.discountAmount,
      payload.taxRatePct
    );
    const holdOrder: PosOrder = {
      id: `pos-hold-${Date.now().toString(36)}`,
      invoiceNumber: `HOLD-${Date.now().toString().slice(-5)}`,
      items: payload.items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountApplied,
      taxRatePct: payload.taxRatePct,
      taxAmount: totals.taxAmount,
      total: totals.total,
      totalCogs: totals.totalCogs,
      grossProfit: totals.grossProfit,
      walletId: dataset.wallets[0]?.id ?? 'w-cash',
      paymentMethodLabel: 'Menunggu Pembayaran',
      paidAmount: 0,
      changeAmount: 0,
      customerId: payload.customerId,
      customerName: payload.customerName,
      cashierName: activeShift?.cashierName ?? 'Kasir Utama',
      shiftId: activeShift?.id,
      status: 'HOLD',
      note: payload.note,
      occurredAt: nowIso,
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await persistMutation(
      {
        ...dataset,
        posOrders: [holdOrder, ...(dataset.posOrders ?? [])],
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_order',
        entityId: holdOrder.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice(`Pesanan atas nama "${holdOrder.customerName}" ditahan sementara.`);
  };

  const handleVoidPosOrder = async (orderId: string) => {
    const target = (dataset.posOrders ?? []).find((o) => o.id === orderId);
    if (!target || target.status !== 'COMPLETED') return;

    const nowIso = new Date().toISOString();
    // 1. Mark Order VOIDED
    const nextOrders = (dataset.posOrders ?? []).map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: 'VOIDED' as const,
            syncStatus: 'PENDING' as const,
            syncVersion: o.syncVersion + 1,
            updatedAt: nowIso,
          }
        : o
    );
    // 2. Restore Product Stock
    const nextProducts = applyPosSaleToProducts(
      dataset.posProducts ?? [],
      target.items,
      'restore'
    );
    // 3. Revert linked Transaction & Wallet balance
    const linkedTx = dataset.transactions.find(
      (t) => t.id === target.linkedTransactionId && !t.deletedAt
    );
    const nextWallets = linkedTx
      ? applyTransactionToWallets(dataset.wallets, linkedTx, 'revert')
      : dataset.wallets;
    const nextTransactions = linkedTx
      ? dataset.transactions.map((t) =>
          t.id === linkedTx.id
            ? {
                ...t,
                deletedAt: nowIso,
                syncStatus: 'PENDING' as const,
                syncVersion: t.syncVersion + 1,
                updatedAt: nowIso,
              }
            : t
        )
      : dataset.transactions;

    await persistMutation(
      {
        ...dataset,
        wallets: nextWallets,
        transactions: nextTransactions,
        posProducts: nextProducts,
        posOrders: nextOrders,
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_order',
        entityId: orderId,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );

    showNotice(`Struk ${target.invoiceNumber} dibatalkan (Void). Stok & saldo dompet telah dikembalikan.`);
  };

  const handleSavePosProduct = async (
    input: Omit<PosProduct, 'id' | 'syncVersion' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const nowIso = new Date().toISOString();
    const prevList = dataset.posProducts ?? [];
    const existing = existingId ? prevList.find((p) => p.id === existingId) : undefined;
    const saved: PosProduct = existing
      ? {
          ...existing,
          ...input,
          syncVersion: existing.syncVersion + 1,
          updatedAt: nowIso,
        }
      : {
          ...input,
          id: `prod-${Date.now().toString(36)}`,
          syncVersion: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    const nextProducts = existing
      ? prevList.map((p) => (p.id === existing.id ? saved : p))
      : [saved, ...prevList];

    await persistMutation(
      { ...dataset, posProducts: nextProducts },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_product',
        entityId: saved.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice(`Produk POS "${saved.name}" disimpan.`);
  };

  const handleDeletePosProduct = async (productId: string) => {
    const nowIso = new Date().toISOString();
    const nextProducts = (dataset.posProducts ?? []).map((p) =>
      p.id === productId
        ? { ...p, deletedAt: nowIso, syncVersion: p.syncVersion + 1, updatedAt: nowIso }
        : p
    );
    await persistMutation(
      { ...dataset, posProducts: nextProducts },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_product',
        entityId: productId,
        action: 'DELETE',
        queuedAt: nowIso,
      }
    );
    showNotice('Produk POS dihapus dari katalog.');
  };

  const handleAdjustPosStock = async (payload: {
    productId: string;
    delta: number;
    reason: string;
    recordExpense: boolean;
    walletId?: string;
    totalCost?: number;
  }) => {
    const target = (dataset.posProducts ?? []).find((p) => p.id === payload.productId);
    if (!target) return;
    const nowIso = new Date().toISOString();

    const nextProducts = (dataset.posProducts ?? []).map((p) =>
      p.id === payload.productId
        ? {
            ...p,
            stock: Math.max(0, p.stock + payload.delta),
            syncVersion: p.syncVersion + 1,
            updatedAt: nowIso,
          }
        : p
    );

    let nextWallets = dataset.wallets;
    let nextTransactions = dataset.transactions;

    if (payload.recordExpense && payload.walletId && (payload.totalCost ?? 0) > 0) {
      const expenseCategoryId =
        dataset.categories.find((c) => c.id === 'c-stock')?.id ??
        dataset.categories.find((c) => c.type === 'EXPENSE')?.id ??
        'c-stock';
      const restockTx: Transaction = {
        id: `tx-restock-${Date.now().toString(36)}`,
        walletId: payload.walletId,
        categoryId: expenseCategoryId,
        type: 'EXPENSE',
        amount: Math.round(payload.totalCost ?? 0),
        description: `Restok POS: ${target.name} (+${payload.delta} ${target.unit}) · ${payload.reason}`,
        merchant: 'Pembelian Stok POS',
        occurredAt: nowIso,
        syncStatus: 'PENDING',
        syncVersion: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      nextWallets = applyTransactionToWallets(dataset.wallets, restockTx, 'apply');
      nextTransactions = [restockTx, ...dataset.transactions];
    }

    await persistMutation(
      {
        ...dataset,
        wallets: nextWallets,
        transactions: nextTransactions,
        posProducts: nextProducts,
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_product',
        entityId: target.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );

    showNotice(
      payload.recordExpense
        ? `Stok "${target.name}" diperbarui dan biaya restok tercatat di Buku Kas & Dompet.`
        : `Stok "${target.name}" diperbarui.`
    );
  };

  const handleAddPosCustomer = async (input: {
    name: string;
    phone: string;
    email?: string;
    notes?: string;
  }): Promise<PosCustomer> => {
    const nowIso = new Date().toISOString();
    const customer: PosCustomer = {
      id: `cust-${Date.now().toString(36)}`,
      name: input.name,
      phone: input.phone,
      email: input.email,
      notes: input.notes,
      totalSpent: 0,
      visitCount: 0,
      points: 0,
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await persistMutation(
      {
        ...dataset,
        posCustomers: [...(dataset.posCustomers ?? []), customer],
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_customer',
        entityId: customer.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice(`Pelanggan "${customer.name}" ditambahkan.`);
    return customer;
  };

  const handleOpenPosShift = async (input: {
    cashierName: string;
    walletId: string;
    openingCash: number;
  }) => {
    const nowIso = new Date().toISOString();
    const shift: PosShift = {
      id: `shift-${Date.now().toString(36)}`,
      cashierName: input.cashierName,
      walletId: input.walletId,
      openedAt: nowIso,
      openingCash: input.openingCash,
      expectedCash: input.openingCash,
      totalSales: 0,
      orderCount: 0,
      status: 'OPEN',
      syncVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await persistMutation(
      {
        ...dataset,
        posShifts: [shift, ...(dataset.posShifts ?? [])],
      },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_shift',
        entityId: shift.id,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice(`Shift kasir "${shift.cashierName}" dibuka.`);
  };

  const handleClosePosShift = async (input: {
    shiftId: string;
    actualCash: number;
    notes?: string;
  }) => {
    const nowIso = new Date().toISOString();
    const nextShifts = (dataset.posShifts ?? []).map((sh) =>
      sh.id === input.shiftId
        ? {
            ...sh,
            status: 'CLOSED' as const,
            closedAt: nowIso,
            actualCash: input.actualCash,
            cashDifference: input.actualCash - sh.expectedCash,
            notes: input.notes,
            syncVersion: sh.syncVersion + 1,
            updatedAt: nowIso,
          }
        : sh
    );
    await persistMutation(
      { ...dataset, posShifts: nextShifts },
      {
        id: `mut-${Date.now()}`,
        entity: 'pos_shift',
        entityId: input.shiftId,
        action: 'UPSERT',
        queuedAt: nowIso,
      }
    );
    showNotice('Shift kasir ditutup & rekap selisih kas tersimpan.');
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
          onChangeAppMode={handleChangeAppMode}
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
                  posOrders={dataset.posOrders}
                  posProducts={dataset.posProducts}
                  activeShift={activeShift}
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
                  posOrders={dataset.posOrders}
                  posProducts={dataset.posProducts}
                />
              )}

              {isKasPlus && activeTab === 'pos_terminal' && (
                <PosTerminalView
                  products={dataset.posProducts ?? []}
                  wallets={dataset.wallets}
                  customers={dataset.posCustomers ?? []}
                  heldOrders={heldOrders}
                  activeShift={activeShift}
                  settings={dataset.appSettings}
                  resumedOrder={resumedPosOrder}
                  onClearResumedOrder={() => setResumedPosOrder(null)}
                  onCompleteOrder={handleCompletePosOrder}
                  onHoldOrder={handleHoldPosOrder}
                  onQuickAddCustomer={(c) => handleAddPosCustomer(c)}
                  onOpenShift={handleOpenPosShift}
                  onCloseShift={handleClosePosShift}
                  onInspectReceipt={setPreviewPosOrder}
                  onNavigateInventory={() => setActiveTab('pos_inventory')}
                />
              )}

              {isKasPlus && activeTab === 'pos_inventory' && (
                <PosInventoryView
                  products={dataset.posProducts ?? []}
                  wallets={dataset.wallets}
                  settings={dataset.appSettings}
                  onSaveProduct={handleSavePosProduct}
                  onDeleteProduct={handleDeletePosProduct}
                  onAdjustStock={handleAdjustPosStock}
                />
              )}

              {isKasPlus && activeTab === 'pos_history' && (
                <PosHistoryShiftView
                  orders={dataset.posOrders ?? []}
                  customers={dataset.posCustomers ?? []}
                  shifts={dataset.posShifts ?? []}
                  settings={dataset.appSettings}
                  onInspectReceipt={setPreviewPosOrder}
                  onResumeHoldOrder={(order) => {
                    setResumedPosOrder(order);
                    setActiveTab('pos_terminal');
                  }}
                  onVoidOrder={handleVoidPosOrder}
                  onAddCustomer={handleAddPosCustomer}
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

      <PosReceiptModal
        order={previewPosOrder}
        settings={dataset.appSettings}
        onClose={() => setPreviewPosOrder(null)}
      />

      <DriveConfirmModal
        open={driveConfirmOpen}
        actionLabel="Sinkronkan ke Google Drive"
        description={`Aplikasi akan membaca dan memperbarui berkas "${driveTarget.folderName ? `${driveTarget.folderName}/` : ''}${driveTarget.fileName}" pada Google Drive akun ${googleUser?.email ?? 'Anda'} dengan ${dataset.transactions.length} transaksi, ${dataset.wallets.length} dompet${isKasPlus ? `, ${(dataset.posOrders ?? []).length} struk POS, dan ${(dataset.posProducts ?? []).length} produk` : ''}.`}
        accentColor={dataset.appSettings.accentColor}
        loading={isSyncing}
        onConfirm={handleExecuteDriveSync}
        onCancel={() => setDriveConfirmOpen(false)}
      />
    </div>
  );
}
