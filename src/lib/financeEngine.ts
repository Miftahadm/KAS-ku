import type {
  Budget,
  BudgetEvaluation,
  CashflowSummary,
  Category,
  DailyCashflowPoint,
  Transaction,
  Wallet,
} from '../types/finance';

/**
 * Menghitung ringkasan arus kas untuk periode bulan tertentu (YYYY-MM)
 * atau keseluruhan transaksi aktif jika periodMonth tidak diisi.
 */
export function calculateCashflowSummary(
  wallets: Wallet[],
  transactions: Transaction[],
  periodMonth?: string
): CashflowSummary {
  const activeWallets = wallets.filter((w) => !w.isArchived);
  const totalBalance = activeWallets.reduce((sum, w) => sum + Math.round(w.balance), 0);

  const activeTx = transactions.filter((tx) => {
    if (tx.deletedAt) return false;
    if (!periodMonth) return true;
    return tx.occurredAt.slice(0, 7) === periodMonth;
  });

  let periodIncome = 0;
  let periodExpense = 0;
  let withReceipt = 0;

  for (const tx of activeTx) {
    const amount = Math.round(tx.amount);
    if (tx.type === 'INCOME') {
      periodIncome += amount;
    } else if (tx.type === 'EXPENSE') {
      periodExpense += amount;
    }
    if (tx.receiptDataUrl || tx.receiptName) {
      withReceipt += 1;
    }
  }

  const netCashflow = periodIncome - periodExpense;
  const receiptCoveragePct =
    activeTx.length > 0 ? Math.round((withReceipt / activeTx.length) * 100) : 0;

  return {
    totalBalance,
    periodIncome,
    periodExpense,
    netCashflow,
    transactionCount: activeTx.length,
    receiptCoveragePct,
  };
}

/**
 * Mengevaluasi seluruh anggaran bulanan terhadap pengeluaran aktual.
 */
export function evaluateBudgets(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  periodMonth: string
): BudgetEvaluation[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const spentByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.deletedAt || tx.type !== 'EXPENSE') continue;
    if (tx.occurredAt.slice(0, 7) !== periodMonth) continue;
    const prev = spentByCategory.get(tx.categoryId) ?? 0;
    spentByCategory.set(tx.categoryId, prev + Math.round(tx.amount));
  }

  return budgets
    .filter((b) => b.periodMonth === periodMonth)
    .map((budget) => {
      const spentAmount = spentByCategory.get(budget.categoryId) ?? 0;
      const limit = Math.max(1, Math.round(budget.limitAmount));
      const utilizationPct = Math.round((spentAmount / limit) * 100);
      const remainingAmount = limit - spentAmount;

      let status: 'nominal' | 'warning' | 'exceeded' = 'nominal';
      if (utilizationPct >= 100) {
        status = 'exceeded';
      } else if (utilizationPct >= budget.alertThreshold) {
        status = 'warning';
      }

      return {
        budget,
        categoryName: categoryMap.get(budget.categoryId) ?? 'Kategori',
        spentAmount,
        utilizationPct,
        remainingAmount,
        status,
      };
    })
    .sort((a, b) => b.utilizationPct - a.utilizationPct);
}

/**
 * Menerapkan mutasi transaksi baru ke daftar dompet secara deterministik
 * (mendukung Pemasukan, Pengeluaran, dan Mutasi Antar-Dompet).
 */
export function applyTransactionToWallets(
  wallets: Wallet[],
  tx: Transaction,
  direction: 'apply' | 'revert' = 'apply'
): Wallet[] {
  const sign = direction === 'apply' ? 1 : -1;
  const amount = Math.round(tx.amount);
  const nowIso = new Date().toISOString();

  return wallets.map((wallet) => {
    if (tx.type === 'INCOME' && wallet.id === tx.walletId) {
      return {
        ...wallet,
        balance: wallet.balance + sign * amount,
        syncVersion: wallet.syncVersion + 1,
        updatedAt: nowIso,
      };
    }

    if (tx.type === 'EXPENSE' && wallet.id === tx.walletId) {
      return {
        ...wallet,
        balance: wallet.balance - sign * amount,
        syncVersion: wallet.syncVersion + 1,
        updatedAt: nowIso,
      };
    }

    if (tx.type === 'TRANSFER') {
      if (wallet.id === tx.walletId) {
        return {
          ...wallet,
          balance: wallet.balance - sign * amount,
          syncVersion: wallet.syncVersion + 1,
          updatedAt: nowIso,
        };
      }
      if (tx.targetWalletId && wallet.id === tx.targetWalletId) {
        return {
          ...wallet,
          balance: wallet.balance + sign * amount,
          syncVersion: wallet.syncVersion + 1,
          updatedAt: nowIso,
        };
      }
    }

    return wallet;
  });
}

/**
 * Menghasilkan deret waktu harian untuk grafik arus kas (N hari terakhir dari anchor date).
 */
export function buildDailyCashflowSeries(
  transactions: Transaction[],
  daysCount: number = 14,
  anchorDateIso?: string
): DailyCashflowPoint[] {
  const anchor = anchorDateIso ? new Date(anchorDateIso) : new Date();
  const points: DailyCashflowPoint[] = [];
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    if (tx.deletedAt) continue;
    const key = tx.occurredAt.slice(0, 10);
    const current = map.get(key) ?? { income: 0, expense: 0 };
    if (tx.type === 'INCOME') current.income += Math.round(tx.amount);
    if (tx.type === 'EXPENSE') current.expense += Math.round(tx.amount);
    map.set(key, current);
  }

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const dayLabel = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
    const entry = map.get(dateKey) ?? { income: 0, expense: 0 };
    points.push({
      dateKey,
      label: dayLabel,
      income: entry.income,
      expense: entry.expense,
      net: entry.income - entry.expense,
    });
  }

  return points;
}

/**
 * Rekonsiliasi dua array entitas berversi menggunakan Last-Write-Wins (LWW)
 * berbasis timestamp updatedAt dan syncVersion agar bebas konflik saat sinkronisasi offline-online.
 */
export function mergeEntitiesLWW<
  T extends { id: string; updatedAt: string; syncVersion: number }
>(
  serverItems: T[],
  clientItems: T[]
): { merged: T[]; conflictCount: number } {
  const byId = new Map<string, T>();
  let conflictCount = 0;

  for (const item of serverItems) {
    byId.set(item.id, item);
  }

  for (const clientItem of clientItems) {
    const existing = byId.get(clientItem.id);
    if (!existing) {
      byId.set(clientItem.id, clientItem);
      continue;
    }

    const clientTs = Date.parse(clientItem.updatedAt) || 0;
    const serverTs = Date.parse(existing.updatedAt) || 0;

    if (clientTs > serverTs) {
      if (existing.syncVersion >= clientItem.syncVersion && clientTs !== serverTs) {
        conflictCount += 1;
      }
      byId.set(clientItem.id, {
        ...clientItem,
        syncVersion: Math.max(clientItem.syncVersion, existing.syncVersion) + 1,
      });
    } else if (clientTs === serverTs && clientItem.syncVersion > existing.syncVersion) {
      byId.set(clientItem.id, clientItem);
    }
  }

  return {
    merged: Array.from(byId.values()),
    conflictCount,
  };
}
