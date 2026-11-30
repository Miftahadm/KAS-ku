import type {
  AppSettings,
  Budget,
  Category,
  FinanceDataset,
  PosCustomer,
  PosOrder,
  PosProduct,
  PosShift,
  SyncQueueItem,
  Transaction,
  Wallet,
} from '../types/finance';

const DB_NAME = 'kasku_offline_db';
const DB_VERSION = 3;

const STORES = [
  'wallets',
  'categories',
  'transactions',
  'budgets',
  'app_settings',
  'sync_queue',
  'device_meta',
  'pos_products',
  'pos_orders',
  'pos_customers',
  'pos_shifts',
] as const;

type StoreName = (typeof STORES)[number];

export function createDefaultPosSeed(): {
  posProducts: PosProduct[];
  posCustomers: PosCustomer[];
  posOrders: PosOrder[];
  posShifts: PosShift[];
} {
  const now = new Date('2026-11-30T08:00:00.000Z').toISOString();

  const posProducts: PosProduct[] = [
    {
      id: 'prod-1',
      sku: 'KSP-001',
      name: 'Kopi Susu Gula Aren',
      categoryName: 'Minuman',
      unit: 'cup',
      sellPrice: 22000,
      costPrice: 9500,
      stock: 48,
      minStock: 10,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-2',
      sku: 'KSP-002',
      name: 'Americano Iced Arabika',
      categoryName: 'Minuman',
      unit: 'cup',
      sellPrice: 18000,
      costPrice: 7000,
      stock: 36,
      minStock: 10,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-3',
      sku: 'KSP-003',
      name: 'Matcha Oat Latte',
      categoryName: 'Minuman',
      unit: 'cup',
      sellPrice: 28000,
      costPrice: 13000,
      stock: 8,
      minStock: 10,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-4',
      sku: 'RTI-001',
      name: 'Croissant Butter Klasik',
      categoryName: 'Makanan',
      unit: 'pcs',
      sellPrice: 25000,
      costPrice: 11000,
      stock: 24,
      minStock: 8,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-5',
      sku: 'RTI-002',
      name: 'Roti Bakar Cokelat Keju',
      categoryName: 'Makanan',
      unit: 'porsi',
      sellPrice: 24000,
      costPrice: 10500,
      stock: 19,
      minStock: 6,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-6',
      sku: 'PKT-001',
      name: 'Paket Bundling Kopi + Roti',
      categoryName: 'Paket',
      unit: 'paket',
      sellPrice: 42000,
      costPrice: 19000,
      stock: 20,
      minStock: 5,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-7',
      sku: 'PKT-002',
      name: 'Kopi Literan Rapat (10 Cup)',
      categoryName: 'Paket',
      unit: 'botol',
      sellPrice: 175000,
      costPrice: 82000,
      stock: 6,
      minStock: 4,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-8',
      sku: 'RTL-001',
      name: 'Biji Kopi Arabika Gayo 250g',
      categoryName: 'Produk Ritel',
      unit: 'pack',
      sellPrice: 95000,
      costPrice: 54000,
      stock: 14,
      minStock: 5,
      isActive: true,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const posCustomers: PosCustomer[] = [
    {
      id: 'cust-1',
      name: 'Pelanggan Umum (Walk-in)',
      phone: '-',
      notes: 'Pelanggan reguler kasir harian',
      totalSpent: 3150000,
      visitCount: 1,
      points: 0,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cust-2',
      name: 'Komunitas Lari Pagi Nusantara',
      phone: '0812-3456-7890',
      email: 'komunitas@nusantara.id',
      notes: 'Member rutin akhir pekan',
      totalSpent: 4250000,
      visitCount: 1,
      points: 425,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cust-3',
      name: 'PT Sinar Karya (Katering)',
      phone: '021-5550192',
      email: 'procurement@sinarkarya.co.id',
      notes: 'Pelanggan korporat bulanan',
      totalSpent: 8500000,
      visitCount: 1,
      points: 850,
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const posOrders: PosOrder[] = [
    {
      id: 'pos-1001',
      invoiceNumber: 'INV-20261130-001',
      items: [
        {
          productId: 'prod-7',
          sku: 'PKT-002',
          name: 'Kopi Literan Rapat (10 Cup)',
          unit: 'botol',
          qty: 20,
          unitPrice: 175000,
          costPrice: 82000,
          subtotal: 3500000,
        },
        {
          productId: 'prod-4',
          sku: 'RTI-001',
          name: 'Croissant Butter Klasik',
          unit: 'pcs',
          qty: 30,
          unitPrice: 25000,
          costPrice: 11000,
          subtotal: 750000,
        },
      ],
      subtotal: 4250000,
      discountAmount: 0,
      taxRatePct: 0,
      taxAmount: 0,
      total: 4250000,
      totalCogs: 1970000,
      grossProfit: 2280000,
      walletId: 'w-qris',
      paymentMethodLabel: 'QRIS & GoPay Merchant',
      paidAmount: 4250000,
      changeAmount: 0,
      customerId: 'cust-2',
      customerName: 'Komunitas Lari Pagi Nusantara',
      cashierName: 'Kasir Utama',
      shiftId: 'shift-1',
      linkedTransactionId: 'tx-1001',
      status: 'COMPLETED',
      occurredAt: '2026-11-30T06:15:00.000Z',
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pos-1002',
      invoiceNumber: 'INV-20261126-002',
      items: [
        {
          productId: 'prod-6',
          sku: 'PKT-001',
          name: 'Paket Bundling Kopi + Roti',
          unit: 'paket',
          qty: 75,
          unitPrice: 42000,
          costPrice: 19000,
          subtotal: 3150000,
        },
      ],
      subtotal: 3150000,
      discountAmount: 0,
      taxRatePct: 0,
      taxAmount: 0,
      total: 3150000,
      totalCogs: 1425000,
      grossProfit: 1725000,
      walletId: 'w-cash',
      paymentMethodLabel: 'Kas Tunai Toko',
      paidAmount: 3150000,
      changeAmount: 0,
      customerId: 'cust-1',
      customerName: 'Pelanggan Umum (Walk-in)',
      cashierName: 'Kasir Utama',
      shiftId: 'shift-1',
      linkedTransactionId: 'tx-1005',
      status: 'COMPLETED',
      occurredAt: '2026-11-26T12:20:00.000Z',
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const posShifts: PosShift[] = [
    {
      id: 'shift-1',
      cashierName: 'Kasir Utama',
      walletId: 'w-cash',
      openedAt: '2026-11-30T01:00:00.000Z',
      openingCash: 1000000,
      expectedCash: 4150000,
      totalSales: 7400000,
      orderCount: 2,
      status: 'OPEN',
      notes: 'Shift pagi operasional gerai utama',
      syncVersion: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { posProducts, posCustomers, posOrders, posShifts };
}

export function createLocalSeedDataset(): FinanceDataset {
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
      merchant: 'Komunitas Lari Pagi Nusantara',
      occurredAt: '2026-11-30T06:15:00.000Z',
      receiptName: 'settlement-qris-30nov.pdf',
      posOrderId: 'pos-1001',
      syncStatus: 'PENDING',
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
      syncStatus: 'PENDING',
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
      syncStatus: 'PENDING',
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
      syncStatus: 'PENDING',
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
      posOrderId: 'pos-1002',
      syncStatus: 'PENDING',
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
      syncStatus: 'PENDING',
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
      limitAmount: 2000000,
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
  ];

  const appSettings: AppSettings = {
    id: 'global',
    appMode: 'kasku',
    brandName: 'KAS-ku',
    entityName: 'Kopi & Roti Nusantara UMKM',
    welcomeHeadline: 'Ringkasan Arus Kas & Operasional',
    tagline: 'Pencatatan kas offline-first dengan sinkronisasi Google Drive.',
    accentColor: 'emerald',
    defaultTheme: 'light',
    tableDensity: 'comfortable',
    currencySymbol: 'Rp',
    apkVersion: '2.4.0',
    apkDownloadUrl: '',
    enableReceiptOcr: true,
    enableBudgetAlerts: true,
    autoSyncOnOnline: true,
    posTaxRatePct: 0,
    posReceiptFooter: 'Terima kasih! Simpan struk ini sebagai bukti pembayaran.',
    updatedAt: now,
  };

  const posSeed = createDefaultPosSeed();

  return {
    wallets,
    categories,
    transactions,
    budgets,
    appSettings,
    ...posSeed,
  };
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di lingkungan ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka database offline.'));
  });
}

async function readAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function replaceStoreItems<T extends { id: string }>(
  storeName: StoreName,
  items: T[]
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful degradation
  }
}

export async function getDeviceMeta(key: string): Promise<unknown> {
  try {
    const db = await openOfflineDb();
    return await new Promise<unknown>((resolve) => {
      const tx = db.transaction('device_meta', 'readonly');
      const req = tx.objectStore('device_meta').get(key);
      req.onsuccess = () => {
        const res = req.result as { id: string; value: unknown } | undefined;
        resolve(res ? res.value : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setDeviceMeta(key: string, value: unknown): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('device_meta', 'readwrite');
      if (value === null || value === undefined) {
        tx.objectStore('device_meta').delete(key);
      } else {
        tx.objectStore('device_meta').put({ id: key, value });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // No-op
  }
}

export async function loadOfflineDataset(): Promise<FinanceDataset | null> {
  const [
    wallets,
    categories,
    transactions,
    budgets,
    settingsList,
    posProducts,
    posOrders,
    posCustomers,
    posShifts,
  ] = await Promise.all([
    readAllFromStore<Wallet>('wallets'),
    readAllFromStore<Category>('categories'),
    readAllFromStore<Transaction>('transactions'),
    readAllFromStore<Budget>('budgets'),
    readAllFromStore<AppSettings>('app_settings'),
    readAllFromStore<PosProduct>('pos_products'),
    readAllFromStore<PosOrder>('pos_orders'),
    readAllFromStore<PosCustomer>('pos_customers'),
    readAllFromStore<PosShift>('pos_shifts'),
  ]);

  if (wallets.length === 0 && transactions.length === 0 && settingsList.length === 0) {
    return null;
  }

  const posSeed = createDefaultPosSeed();
  const storedSettings = settingsList[0];

  return {
    wallets,
    categories,
    transactions: transactions.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    budgets,
    appSettings: {
      ...storedSettings,
      appMode: storedSettings?.appMode ?? 'kasku',
      posTaxRatePct: storedSettings?.posTaxRatePct ?? 0,
      posReceiptFooter:
        storedSettings?.posReceiptFooter ??
        'Terima kasih! Simpan struk ini sebagai bukti pembayaran.',
    },
    posProducts: posProducts.length > 0 ? posProducts : posSeed.posProducts,
    posOrders: (posOrders.length > 0 ? posOrders : posSeed.posOrders).sort((a, b) =>
      b.occurredAt.localeCompare(a.occurredAt)
    ),
    posCustomers: posCustomers.length > 0 ? posCustomers : posSeed.posCustomers,
    posShifts: posShifts.length > 0 ? posShifts : posSeed.posShifts,
  };
}

export async function saveOfflineDataset(dataset: FinanceDataset): Promise<void> {
  await Promise.all([
    replaceStoreItems('wallets', dataset.wallets),
    replaceStoreItems('categories', dataset.categories),
    replaceStoreItems('transactions', dataset.transactions),
    replaceStoreItems('budgets', dataset.budgets),
    replaceStoreItems('app_settings', dataset.appSettings ? [dataset.appSettings] : []),
    replaceStoreItems('pos_products', dataset.posProducts ?? []),
    replaceStoreItems('pos_orders', dataset.posOrders ?? []),
    replaceStoreItems('pos_customers', dataset.posCustomers ?? []),
    replaceStoreItems('pos_shifts', dataset.posShifts ?? []),
  ]);
}

export async function loadSyncQueue(): Promise<SyncQueueItem[]> {
  return readAllFromStore<SyncQueueItem>('sync_queue');
}

export async function enqueueSyncMutation(item: SyncQueueItem): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sync_queue', 'readwrite');
      tx.objectStore('sync_queue').put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // No-op
  }
}

export async function clearSyncQueue(): Promise<void> {
  await replaceStoreItems('sync_queue', []);
}
