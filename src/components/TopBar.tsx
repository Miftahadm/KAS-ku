import {
  CloudOff,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Wifi,
} from 'lucide-react';
import { formatDateTime } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings } from '../types/finance';

interface TopBarProps {
  sectionTitle: string;
  settings: AppSettings;
  isOfflineSimulated: boolean;
  isBrowserOffline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  lastSyncedAt?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onToggleSimulatedOffline: () => void;
  onSyncNow: () => void;
  onOpenNewTx: () => void;
  onOpenMobileNav: () => void;
}

export function TopBar({
  sectionTitle,
  settings,
  isOfflineSimulated,
  isBrowserOffline,
  pendingSyncCount,
  isSyncing,
  lastSyncedAt,
  theme,
  onToggleTheme,
  onToggleSimulatedOffline,
  onSyncNow,
  onOpenNewTx,
  onOpenMobileNav,
}: TopBarProps) {
  const accent = getAccentClasses(settings.accentColor);
  const effectiveOffline = isOfflineSimulated || isBrowserOffline;

  return (
    <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Buka menu"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              {settings.brandName}
            </span>
            <span className="text-slate-400" aria-hidden="true">/</span>
            <h1 className="font-display font-medium text-slate-600 dark:text-slate-300 truncate">
              {sectionTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenNewTx}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${accent.primaryBtn}`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Catat Transaksi</span>
          </button>
        </div>
      </header>

      {/* Workspace Control Strip (Dual-Mode Offline/Online, GitHub Sync, Theme) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/60 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
          <button
            type="button"
            onClick={onToggleSimulatedOffline}
            aria-pressed={isOfflineSimulated}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 ${
              effectiveOffline
                ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {effectiveOffline ? (
              <>
                <CloudOff className="h-3.5 w-3.5 shrink-0" />
                <span>{isBrowserOffline ? 'Mode Offline (Jaringan)' : 'Mode Offline (Simulasi)'}</span>
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Mode Online</span>
              </>
            )}
          </button>

          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>

          <span className="tabular-nums">
            Antrean lokal: <strong className="text-slate-900 dark:text-slate-100">{pendingSyncCount}</strong> mutasi
          </span>

          {lastSyncedAt && (
            <>
              <span className="hidden md:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                Sinkronisasi terakhir: {formatDateTime(lastSyncedAt)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={effectiveOffline || isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan GitHub'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
