import fs from 'fs';
import path from 'path';
import { mergeEntitiesLWW } from '../src/lib/financeEngine.ts';
import type {
  AppSettings,
  Budget,
  Category,
  FinanceDataset,
  Transaction,
  Wallet,
} from '../src/types/finance.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'kasku-cloud-store.json');

function createSeedDataset(): FinanceDataset {
  const now = new Date('2026-11-30T08:00:00.000Z').toISOString();

  const wallets: Wallet[] = [
    {
      id: 'w-cash',
      name: 'Kas Tunai Toko',
      type: 'CASH',
      currency: 'IDR',
      balance: 6450000,
      accountCode: '101-KAS',
      isArchived: false,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'w-bca',
      name: 'BCA Bisnis UMKM',
      type: 'BANK',
      currency: 'IDR',
      balance: 38750000,
      accountCode: '102-BCA',
      isArchived: false,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'w-qris',
      name: 'QRIS & GoPay Merchant',
      type: 'EWALLET',
      currency: 'IDR',
      balance: 9240000,
      accountCode: '103-QRIS',
      isArchived: false,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const categories: Category[] = [
    { id: 'c-sales', name: 'Penjualan Produk', type: 'INCOME', colorToken: 'emerald', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-service', name: 'Jasa & Katering', type: 'INCOME', colorToken: 'teal', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-stock', name: 'Belanja Bahan Baku', type: 'EXPENSE', colorToken: 'amber', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-ops', name: 'Listrik, Air & Internet', type: 'EXPENSE', colorToken: 'slate', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-salary', name: 'Gaji & Upah Harian', type: 'EXPENSE', colorToken: 'indigo', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-mkt', name: 'Promosi & Kemasan', type: 'EXPENSE', colorToken: 'rose', syncVersion: 1, createdAt: now, updatedAt: now },
    { id: 'c-transfer', name: 'Mutasi Antar Dompet', type: 'TRANSFER', colorToken: 'slate', syncVersion: 1, createdAt: now, updatedAt: now },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-1001',
      walletId: 'w-qris',
      categoryId: 'c-sales',
      type: 'INCOME',
      amount: 4250000,
      description: 'Settlement QRIS penjualan harian gerai utama',
      merchant: 'Pelanggan Gerai',
      occurredAt: '2026-11-30T06:15:00.000Z',
      receiptName: 'settlement-qris-30nov.pdf',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1002',
      walletId: 'w-cash',
      categoryId: 'c-stock',
      type: 'EXPENSE',
      amount: 1680000,
      description: 'Pembelian bahan baku kopi arabika & susu segar 40L',
      merchant: 'Distributor Agro Jaya',
      occurredAt: '2026-11-29T04:30:00.000Z',
      receiptName: 'struk-agro-jaya.jpg',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1003',
      walletId: 'w-bca',
      categoryId: 'c-service',
      type: 'INCOME',
      amount: 8500000,
      description: 'Pelunasan invoice paket snack & kopi rapat PT Sinar Karya',
      merchant: 'PT Sinar Karya',
      occurredAt: '2026-11-28T07:45:00.000Z',
      receiptName: 'inv-sinarkarya-1128.pdf',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1004',
      walletId: 'w-bca',
      categoryId: 'c-salary',
      type: 'EXPENSE',
      amount: 6400000,
      description: 'Pembayaran gaji mingguan & lembur 4 staf operasional',
      merchant: 'Payroll Internal',
      occurredAt: '2026-11-27T09:00:00.000Z',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1005',
      walletId: 'w-cash',
      categoryId: 'c-sales',
      type: 'INCOME',
      amount: 3150000,
      description: 'Penjualan tunai akhir pekan & paket bundling',
      merchant: 'Penjualan Tunai',
      occurredAt: '2026-11-26T12:20:00.000Z',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1006',
      walletId: 'w-bca',
      categoryId: 'c-ops',
      type: 'EXPENSE',
      amount: 1420000,
      description: 'Tagihan listrik PLN & internet fiber bisnis November',
      merchant: 'PLN & Telkom Indibiz',
      occurredAt: '2026-11-25T05:10:00.000Z',
      receiptName: 'pln-indibiz-nov.pdf',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1007',
      walletId: 'w-qris',
      categoryId: 'c-mkt',
      type: 'EXPENSE',
      amount: 2150000,
      description: 'Cetak 2.000 cup kemasan custom & stiker segel',
      merchant: 'Percetakan Prima Kemas',
      occurredAt: '2026-11-23T08:00:00.000Z',
      receiptName: 'nota-prima-kemas.jpg',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1008',
      walletId: 'w-bca',
      categoryId: 'c-stock',
      type: 'EXPENSE',
      amount: 5450000,
      description: 'Restok sirup, gula aren cair, dan kemasan take-away',
      merchant: 'CV Sumber Pangan',
      occurredAt: '2026-11-21T03:45:00.000Z',
      receiptName: 'faktur-sumber-pangan.pdf',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1009',
      walletId: 'w-qris',
      categoryId: 'c-sales',
      type: 'INCOME',
      amount: 5900000,
      description: 'Pendapatan QRIS & pesan antar mitra kuliner',
      merchant: 'Mitra Kuliner',
      occurredAt: '2026-11-19T11:30:00.000Z',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tx-1010',
      walletId: 'w-qris',
      targetWalletId: 'w-bca',
      categoryId: 'c-transfer',
      type: 'TRANSFER',
      amount: 3500000,
      description: 'Pencairan saldo QRIS ke rekening utama BCA Bisnis',
      merchant: 'Internal Transfer',
      occurredAt: '2026-11-18T10:00:00.000Z',
      syncStatus: 'SYNCED',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const budgets: Budget[] = [
    {
      id: 'b-stock',
      categoryId: 'c-stock',
      periodMonth: '2026-11',
      limitAmount: 8000000,
      alertThreshold: 80,
      notifyTelegram: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'b-ops',
      categoryId: 'c-ops',
      periodMonth: '2026-11',
      limitAmount: 2500000,
      alertThreshold: 80,
      notifyTelegram: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'b-salary',
      categoryId: 'c-salary',
      periodMonth: '2026-11',
      limitAmount: 7500000,
      alertThreshold: 80,
      notifyTelegram: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'b-mkt',
      categoryId: 'c-mkt',
      periodMonth: '2026-11',
      limitAmount: 2000000,
      alertThreshold: 80,
      notifyTelegram: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const appSettings: AppSettings = {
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
    apkDownloadUrl: process.env.S3_APK_DOWNLOAD_URL?.trim() || '',
    enableReceiptOcr: true,
    enableBudgetAlerts: true,
    autoSyncOnOnline: true,
    updatedAt: now,
  };

  return {
    wallets,
    categories,
    transactions,
    budgets,
    appSettings,
    lastSyncedAt: now,
  };
}

export function readServerDataset(): FinanceDataset {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      const seed = createSeedDataset();
      writeServerDataset(seed);
      return seed;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as FinanceDataset;
    return parsed;
  } catch {
    const seed = createSeedDataset();
    writeServerDataset(seed);
    return seed;
  }
}

export function writeServerDataset(dataset: FinanceDataset): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(dataset, null, 2));
}

export function updateAppSettings(partial: Partial<AppSettings>): AppSettings {
  const current = readServerDataset();
  const nextSettings: AppSettings = {
    ...current.appSettings,
    ...partial,
    id: 'global',
    updatedAt: new Date().toISOString(),
  };
  writeServerDataset({
    ...current,
    appSettings: nextSettings,
  });
  return nextSettings;
}

export function reconcileClientSync(clientSnapshot: {
  wallets?: Wallet[];
  categories?: Category[];
  transactions?: Transaction[];
  budgets?: Budget[];
}): { dataset: FinanceDataset; resolvedConflicts: number } {
  const server = readServerDataset();

  const walletsMerge = mergeEntitiesLWW(server.wallets, clientSnapshot.wallets ?? []);
  const categoriesMerge = mergeEntitiesLWW(server.categories, clientSnapshot.categories ?? []);
  const transactionsMerge = mergeEntitiesLWW(
    server.transactions,
    (clientSnapshot.transactions ?? []).map((tx) => ({
      ...tx,
      syncStatus: 'SYNCED' as const,
    }))
  );
  const budgetsMerge = mergeEntitiesLWW(server.budgets, clientSnapshot.budgets ?? []);

  const nowIso = new Date().toISOString();
  const mergedDataset: FinanceDataset = {
    wallets: walletsMerge.merged,
    categories: categoriesMerge.merged,
    transactions: transactionsMerge.merged.sort((a, b) =>
      b.occurredAt.localeCompare(a.occurredAt)
    ),
    budgets: budgetsMerge.merged,
    appSettings: server.appSettings,
    lastSyncedAt: nowIso,
  };

  writeServerDataset(mergedDataset);

  return {
    dataset: mergedDataset,
    resolvedConflicts:
      walletsMerge.conflictCount +
      categoriesMerge.conflictCount +
      transactionsMerge.conflictCount +
      budgetsMerge.conflictCount,
  };
}
