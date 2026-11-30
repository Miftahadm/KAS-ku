import type {
  AppSettings,
  Budget,
  Category,
  FinanceDataset,
  SyncQueueItem,
  Transaction,
  Wallet,
} from '../types/finance';

const DB_NAME = 'kasku_offline_db';
const DB_VERSION = 1;

const STORES = [
  'wallets',
  'categories',
  'transactions',
  'budgets',
  'app_settings',
  'sync_queue',
] as const;

type StoreName = (typeof STORES)[number];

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
    // Graceful degradation if IndexedDB is blocked in restricted iframe
  }
}

export async function loadOfflineDataset(): Promise<FinanceDataset | null> {
  const [wallets, categories, transactions, budgets, settingsList] = await Promise.all([
    readAllFromStore<Wallet>('wallets'),
    readAllFromStore<Category>('categories'),
    readAllFromStore<Transaction>('transactions'),
    readAllFromStore<Budget>('budgets'),
    readAllFromStore<AppSettings>('app_settings'),
  ]);

  if (wallets.length === 0 && transactions.length === 0 && settingsList.length === 0) {
    return null;
  }

  return {
    wallets,
    categories,
    transactions: transactions.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    budgets,
    appSettings: settingsList[0],
  };
}

export async function saveOfflineDataset(dataset: FinanceDataset): Promise<void> {
  await Promise.all([
    replaceStoreItems('wallets', dataset.wallets),
    replaceStoreItems('categories', dataset.categories),
    replaceStoreItems('transactions', dataset.transactions),
    replaceStoreItems('budgets', dataset.budgets),
    replaceStoreItems('app_settings', dataset.appSettings ? [dataset.appSettings] : []),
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
    // No-op fallback
  }
}

export async function clearSyncQueue(): Promise<void> {
  await replaceStoreItems('sync_queue', []);
}
