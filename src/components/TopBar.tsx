import {
  CloudOff,
  CloudUpload,
  LogOut,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Wifi,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatDateTime } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  sectionTitle: string;
  settings: AppSettings;
  isInstalled: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  isOfflineMode: boolean;
  isBrowserOffline: boolean;
  googleUser: User | null;
  hasDriveToken: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  lastSyncedAt?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onChangeAppMode: (mode: 'kasku' | 'kasplus') => void;
  onToggleOfflineMode: () => void;
  onGoogleSignIn: () => void;
  onSwitchGoogleAccount: () => void;
  onGoogleSignOut: () => void;
  onRequestDriveSync: () => void;
  onNativeInstall: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onConfirmManualInstall: () => Promise<void>;
  onOpenNewTx: () => void;
  onOpenMobileNav: () => void;
}

export function TopBar({
  sectionTitle,
  settings,
  isInstalled,
  isInstallable,
  isIOS,
  isOfflineMode,
  isBrowserOffline,
  googleUser,
  hasDriveToken,
  pendingSyncCount,
  isSyncing,
  lastSyncedAt,
  theme,
  onToggleTheme,
  onChangeAppMode,
  onToggleOfflineMode,
  onGoogleSignIn,
  onSwitchGoogleAccount,
  onGoogleSignOut,
  onRequestDriveSync,
  onNativeInstall,
  onConfirmManualInstall,
  onOpenNewTx,
  onOpenMobileNav,
}: TopBarProps) {
  const accent = getAccentClasses(settings.accentColor);
  const effectiveOffline = !isInstalled || isOfflineMode || isBrowserOffline;
  const isKasPlus = settings.appMode === 'kasplus';
  const displayBrand =
    isKasPlus && settings.brandName === 'KAS-ku' ? 'KAS-plus' : settings.brandName;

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
              {displayBrand}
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

      {/* Workspace Control Strip: Mode (KAS-ku / KAS-plus) + Offline-First Gate + Google Drive Sync */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/60 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400">
          {/* Interactive Mode Segmented Control */}
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800"
            role="group"
            aria-label="Mode aplikasi"
          >
            <button
              type="button"
              onClick={() => onChangeAppMode('kasku')}
              aria-pressed={!isKasPlus}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                !isKasPlus
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              KAS-ku
            </button>
            <button
              type="button"
              onClick={() => onChangeAppMode('kasplus')}
              aria-pressed={isKasPlus}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isKasPlus
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              KAS-plus · POS
            </button>
          </div>

          {!isInstalled ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300 font-medium whitespace-nowrap">
              <CloudOff className="h-3.5 w-3.5 shrink-0" />
              <span>Mode Offline (Instal untuk Sinkronisasi Drive)</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onToggleOfflineMode}
              disabled={isBrowserOffline}
              aria-pressed={effectiveOffline}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 ${
                effectiveOffline
                  ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-300'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {effectiveOffline ? (
                <>
                  <CloudOff className="h-3.5 w-3.5 shrink-0" />
                  <span>{isBrowserOffline ? 'Offline (Jaringan Terputus)' : 'Mode Offline'}</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Mode Online (Google Drive)</span>
                </>
              )}
            </button>
          )}

          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>

          <span className="tabular-nums">
            Lokal: <strong className="text-slate-900 dark:text-slate-100">{pendingSyncCount}</strong> belum sinkron
          </span>

          {lastSyncedAt && (
            <>
              <span className="hidden md:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                Drive sync: {formatDateTime(lastSyncedAt)}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            isIOS={isIOS}
            accentColor={settings.accentColor}
            onNativeInstall={onNativeInstall}
            onConfirmManualInstall={onConfirmManualInstall}
          />

          {isInstalled && !effectiveOffline && (
            <>
              {!hasDriveToken ? (
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>Sign in with Google</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-slate-600 dark:text-slate-300 truncate max-w-[150px]">
                    {googleUser?.email || 'Google Drive Terhubung'}
                  </span>
                  <button
                    type="button"
                    onClick={onRequestDriveSync}
                    disabled={isSyncing}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-medium whitespace-nowrap shrink-0 disabled:opacity-50 ${accent.primaryBtn}`}
                  >
                    {isSyncing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
                    ) : (
                      <CloudUpload className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Google Drive'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchGoogleAccount}
                    title="Ganti ke Google Drive lainnya"
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Ganti Drive
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleSignOut}
                    title="Putuskan koneksi Google Drive"
                    aria-label="Keluar Google Drive"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}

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
