-- KAS-ku Hybrid Database Schema (Supabase PostgreSQL / SQLite Compatible DDL)
-- Lapisan 3: Persistensi Data Awet (Transactions, Categories, Wallets, Budgets, AppSettings)

CREATE TABLE IF NOT EXISTS wallets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('CASH', 'BANK', 'EWALLET')),
  currency TEXT NOT NULL DEFAULT 'IDR',
  balance BIGINT NOT NULL DEFAULT 0,
  account_code TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
  color_token TEXT NOT NULL DEFAULT 'emerald',
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  wallet_id TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
  target_wallet_id TEXT REFERENCES wallets(id) ON DELETE SET NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
  amount BIGINT NOT NULL CHECK (amount >= 0),
  description TEXT NOT NULL,
  merchant TEXT,
  occurred_at TIMESTAMPTZ NOT NULL,
  receipt_name TEXT,
  receipt_data_url TEXT,
  sync_status TEXT NOT NULL DEFAULT 'SYNCED' CHECK (sync_status IN ('PENDING', 'SYNCED', 'CONFLICT')),
  sync_version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_occurred_at ON transactions (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_wallet_id ON transactions (wallet_id);
CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON transactions (category_id);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  period_month TEXT NOT NULL,
  limit_amount BIGINT NOT NULL CHECK (limit_amount > 0),
  alert_threshold INTEGER NOT NULL DEFAULT 80,
  notify_telegram BOOLEAN NOT NULL DEFAULT TRUE,
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, period_month)
);

CREATE TABLE IF NOT EXISTS app_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  brand_name TEXT NOT NULL DEFAULT 'KAS-ku',
  entity_name TEXT NOT NULL DEFAULT 'UMKM Mandiri Nusantara',
  welcome_headline TEXT NOT NULL DEFAULT 'Ringkasan Arus Kas & Operasional',
  tagline TEXT NOT NULL DEFAULT 'Pencatatan kas offline-first dengan sinkronisasi cloud otomatis.',
  accent_color TEXT NOT NULL DEFAULT 'emerald',
  default_theme TEXT NOT NULL DEFAULT 'light',
  table_density TEXT NOT NULL DEFAULT 'comfortable',
  currency_symbol TEXT NOT NULL DEFAULT 'Rp',
  apk_version TEXT NOT NULL DEFAULT '2.4.0',
  apk_download_url TEXT NOT NULL DEFAULT '',
  enable_receipt_ocr BOOLEAN NOT NULL DEFAULT TRUE,
  enable_budget_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  auto_sync_on_online BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
