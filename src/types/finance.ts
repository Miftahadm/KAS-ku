export type WalletType = 'CASH' | 'BANK' | 'EWALLET';

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export type SyncStatus = 'PENDING' | 'SYNCED' | 'CONFLICT';

export type AccentColorToken = 'emerald' | 'indigo' | 'teal' | 'amber';

export type ThemeMode = 'light' | 'dark';

export type TableDensity = 'comfortable' | 'compact';

export type AppOperationMode = 'kasku' | 'kasplus';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  currency: string;
  balance: number;
  accountCode?: string;
  isArchived?: boolean;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  colorToken: string;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  walletId: string;
  targetWalletId?: string;
  categoryId: string;
  type: TransactionType;
  amount: number;
  description: string;
  merchant?: string;
  occurredAt: string;
  receiptName?: string;
  receiptDataUrl?: string;
  posOrderId?: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  periodMonth: string; // YYYY-MM
  limitAmount: number;
  alertThreshold: number; // percentage e.g. 80
  notifyTelegram: boolean;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PosProduct {
  id: string;
  sku: string;
  name: string;
  categoryName: string;
  unit: string;
  sellPrice: number;
  costPrice: number; // HPP per unit
  stock: number;
  minStock: number;
  isActive: boolean;
  deletedAt?: string | null;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PosOrderItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  costPrice: number;
  subtotal: number;
  note?: string;
}

export type PosOrderStatus = 'COMPLETED' | 'HOLD' | 'VOIDED';

export interface PosOrder {
  id: string;
  invoiceNumber: string;
  items: PosOrderItem[];
  subtotal: number;
  discountAmount: number;
  taxRatePct: number;
  taxAmount: number;
  total: number;
  totalCogs: number;
  grossProfit: number;
  walletId: string;
  paymentMethodLabel: string;
  paidAmount: number;
  changeAmount: number;
  customerId?: string;
  customerName: string;
  cashierName: string;
  shiftId?: string;
  linkedTransactionId?: string;
  status: PosOrderStatus;
  note?: string;
  occurredAt: string;
  syncStatus: SyncStatus;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PosCustomer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  totalSpent: number;
  visitCount: number;
  points: number;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PosShift {
  id: string;
  cashierName: string;
  walletId: string;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  expectedCash: number;
  actualCash?: number;
  cashDifference?: number;
  totalSales: number;
  orderCount: number;
  status: 'OPEN' | 'CLOSED';
  notes?: string;
  syncVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: string;
  appMode: AppOperationMode;
  brandName: string;
  entityName: string;
  welcomeHeadline: string;
  tagline: string;
  accentColor: AccentColorToken;
  defaultTheme: ThemeMode;
  tableDensity: TableDensity;
  currencySymbol: string;
  apkVersion: string;
  apkDownloadUrl: string;
  enableReceiptOcr: boolean;
  enableBudgetAlerts: boolean;
  autoSyncOnOnline: boolean;
  posTaxRatePct?: number;
  posReceiptFooter?: string;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  entity:
    | 'transaction'
    | 'wallet'
    | 'category'
    | 'budget'
    | 'settings'
    | 'pos_product'
    | 'pos_order'
    | 'pos_customer'
    | 'pos_shift';
  entityId: string;
  action: 'UPSERT' | 'DELETE';
  queuedAt: string;
}

export interface MonitoringEvent {
  id: string;
  level: 'info' | 'warning' | 'error';
  source: 'sentry' | 'telegram' | 'webhook' | 'sync';
  title: string;
  message: string;
  deliveredTo: string[];
  createdAt: string;
}

export interface FinanceDataset {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  appSettings: AppSettings;
  posProducts?: PosProduct[];
  posOrders?: PosOrder[];
  posCustomers?: PosCustomer[];
  posShifts?: PosShift[];
  lastSyncedAt?: string;
}

export interface CashflowSummary {
  totalBalance: number;
  periodIncome: number;
  periodExpense: number;
  netCashflow: number;
  transactionCount: number;
  receiptCoveragePct: number;
}

export interface BudgetEvaluation {
  budget: Budget;
  categoryName: string;
  spentAmount: number;
  utilizationPct: number;
  remainingAmount: number;
  status: 'nominal' | 'warning' | 'exceeded';
}

export interface DailyCashflowPoint {
  dateKey: string; // YYYY-MM-DD
  label: string;
  income: number;
  expense: number;
  net: number;
}
