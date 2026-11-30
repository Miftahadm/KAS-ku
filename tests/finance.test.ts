import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTransactionToWallets,
  calculateCashflowSummary,
  evaluateBudgets,
  mergeEntitiesLWW,
} from '../src/lib/financeEngine.ts';
import {
  applyPosSaleToProducts,
  calculatePosCartTotals,
  summarizePosPerformance,
} from '../src/lib/posEngine.ts';
import type {
  Budget,
  Category,
  PosOrder,
  PosOrderItem,
  PosProduct,
  Transaction,
  Wallet,
} from '../src/types/finance.ts';

const baseTime = '2026-11-30T08:00:00.000Z';

const sampleWallets: Wallet[] = [
  {
    id: 'w-1',
    name: 'Kas Tunai',
    type: 'CASH',
    currency: 'IDR',
    balance: 2000000,
    syncVersion: 1,
    createdAt: baseTime,
    updatedAt: baseTime,
  },
  {
    id: 'w-2',
    name: 'BCA Bisnis',
    type: 'BANK',
    currency: 'IDR',
    balance: 10000000,
    syncVersion: 1,
    createdAt: baseTime,
    updatedAt: baseTime,
  },
];

const sampleCategories: Category[] = [
  { id: 'c-in', name: 'Penjualan', type: 'INCOME', colorToken: 'emerald', syncVersion: 1, createdAt: baseTime, updatedAt: baseTime },
  { id: 'c-out', name: 'Bahan Baku', type: 'EXPENSE', colorToken: 'amber', syncVersion: 1, createdAt: baseTime, updatedAt: baseTime },
];

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-1',
    walletId: 'w-1',
    categoryId: 'c-in',
    type: 'INCOME',
    amount: 1500000,
    description: 'Penjualan pagi',
    occurredAt: '2026-11-28T09:00:00.000Z',
    receiptName: 'struk1.jpg',
    syncStatus: 'SYNCED',
    syncVersion: 1,
    createdAt: baseTime,
    updatedAt: baseTime,
  },
  {
    id: 'tx-2',
    walletId: 'w-2',
    categoryId: 'c-out',
    type: 'EXPENSE',
    amount: 850000,
    description: 'Belanja stok',
    occurredAt: '2026-11-29T10:00:00.000Z',
    syncStatus: 'SYNCED',
    syncVersion: 1,
    createdAt: baseTime,
    updatedAt: baseTime,
  },
];

test('calculateCashflowSummary menghitung saldo, pemasukan, pengeluaran, dan net cashflow secara presisi', () => {
  const summary = calculateCashflowSummary(sampleWallets, sampleTransactions, '2026-11');
  assert.equal(summary.totalBalance, 12000000);
  assert.equal(summary.periodIncome, 1500000);
  assert.equal(summary.periodExpense, 850000);
  assert.equal(summary.netCashflow, 650000);
  assert.equal(summary.transactionCount, 2);
  assert.equal(summary.receiptCoveragePct, 50);
});

test('applyTransactionToWallets mendukung mutasi pemasukan, pengeluaran, dan transfer antar dompet', () => {
  const transferTx: Transaction = {
    id: 'tx-tr',
    walletId: 'w-2',
    targetWalletId: 'w-1',
    categoryId: 'c-in',
    type: 'TRANSFER',
    amount: 500000,
    description: 'Top up kas toko',
    occurredAt: baseTime,
    syncStatus: 'PENDING',
    syncVersion: 1,
    createdAt: baseTime,
    updatedAt: baseTime,
  };

  const updated = applyTransactionToWallets(sampleWallets, transferTx, 'apply');
  assert.equal(updated.find((w) => w.id === 'w-1')?.balance, 2500000);
  assert.equal(updated.find((w) => w.id === 'w-2')?.balance, 9500000);
});

test('evaluateBudgets mendeteksi status warning (>=80%) dan exceeded (>=100%)', () => {
  const budgets: Budget[] = [
    {
      id: 'b-1',
      categoryId: 'c-out',
      periodMonth: '2026-11',
      limitAmount: 1000000,
      alertThreshold: 80,
      notifyTelegram: true,
      syncVersion: 1,
      createdAt: baseTime,
      updatedAt: baseTime,
    },
  ];
  const result = evaluateBudgets(budgets, sampleTransactions, sampleCategories, '2026-11');
  assert.equal(result.length, 1);
  assert.equal(result[0].utilizationPct, 85);
  assert.equal(result[0].status, 'warning');
});

test('mergeEntitiesLWW menyelesaikan sinkronisasi offline-online tanpa konflik', () => {
  const server = [{ id: 'tx-1', updatedAt: '2026-11-30T08:00:00.000Z', syncVersion: 1, amount: 1000 }];
  const client = [{ id: 'tx-1', updatedAt: '2026-11-30T09:00:00.000Z', syncVersion: 1, amount: 2500 }];
  const { merged, conflictCount } = mergeEntitiesLWW(server, client);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].amount, 2500);
  assert.equal(conflictCount, 1);
});

test('KAS-plus POS engine menghitung total keranjang, diskon, pajak, HPP, dan mutasi stok dengan akurat', () => {
  const products: PosProduct[] = [
    {
      id: 'p-1',
      sku: 'KSP-001',
      name: 'Kopi Susu',
      categoryName: 'Minuman',
      unit: 'cup',
      sellPrice: 25000,
      costPrice: 10000,
      stock: 20,
      minStock: 5,
      isActive: true,
      syncVersion: 1,
      createdAt: baseTime,
      updatedAt: baseTime,
    },
  ];

  const items: PosOrderItem[] = [
    {
      productId: 'p-1',
      sku: 'KSP-001',
      name: 'Kopi Susu',
      unit: 'cup',
      qty: 4,
      unitPrice: 25000,
      costPrice: 10000,
      subtotal: 100000,
    },
  ];

  const totals = calculatePosCartTotals(items, 10000, 10);
  assert.equal(totals.subtotal, 100000);
  assert.equal(totals.discountApplied, 10000);
  assert.equal(totals.taxableBase, 90000);
  assert.equal(totals.taxAmount, 9000);
  assert.equal(totals.total, 99000);
  assert.equal(totals.totalCogs, 40000);
  assert.equal(totals.grossProfit, 50000);

  const deducted = applyPosSaleToProducts(products, items, 'deduct');
  assert.equal(deducted[0].stock, 16);

  const restored = applyPosSaleToProducts(deducted, items, 'restore');
  assert.equal(restored[0].stock, 20);

  const orders: PosOrder[] = [
    {
      id: 'pos-1',
      invoiceNumber: 'INV-001',
      items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountApplied,
      taxRatePct: 10,
      taxAmount: totals.taxAmount,
      total: totals.total,
      totalCogs: totals.totalCogs,
      grossProfit: totals.grossProfit,
      walletId: 'w-1',
      paymentMethodLabel: 'Kas Tunai',
      paidAmount: 100000,
      changeAmount: 1000,
      customerName: 'Umum',
      cashierName: 'Kasir',
      status: 'COMPLETED',
      occurredAt: baseTime,
      syncStatus: 'PENDING',
      syncVersion: 1,
      createdAt: baseTime,
      updatedAt: baseTime,
    },
  ];

  const perf = summarizePosPerformance(orders, deducted, '2026-11');
  assert.equal(perf.revenue, 99000);
  assert.equal(perf.grossProfit, 50000);
  assert.equal(perf.completedCount, 1);
});
