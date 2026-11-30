import {
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  Lock,
  ReceiptText,
  Smartphone,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings } from '../types/finance';
import { KaskuLogo } from './KaskuLogo';

export type NavTabId =
  | 'dashboard'
  | 'transactions'
  | 'wallets'
  | 'reports'
  | 'admin'
  | 'devops';

interface SidebarProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  settings: AppSettings;
  onOpenApkModal: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'transactions', label: 'Buku Kas & Struk', icon: ReceiptText },
  { id: 'wallets', label: 'Dompet & Anggaran', icon: WalletIcon },
  { id: 'reports', label: 'Laporan PDF/Excel', icon: FileSpreadsheet },
  { id: 'admin', label: 'Admin CMS', icon: Lock },
  { id: 'devops', label: 'Arsitektur 6-Lapis', icon: Layers },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  settings,
  onOpenApkModal,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [avatarError, setAvatarError] = useState(false);
  const accent = getAccentClasses(settings.accentColor);

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <KaskuLogo size={28} accentColor={settings.accentColor} />
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              {settings.brandName}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup navigasi"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
                  isActive
                    ? accent.activeNav
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={() => {
            onOpenApkModal();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>Unduh APK</span>
          </span>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            v{settings.apkVersion}
          </span>
        </button>

        <div className="flex items-center gap-3 px-2 pt-1">
          {!avatarError ? (
            <img
              src="/src/assets/images/avatar_umkm_owner_1796028106860.jpg"
              alt="Pemilik UMKM"
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              UM
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              {settings.entityName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Personal & UMKM
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
