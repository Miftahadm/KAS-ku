import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { getAccentClasses } from '../lib/themeTokens';
import type { AccentColorToken } from '../types/finance';
import { KaskuLogo } from './KaskuLogo';

interface PWAInstallButtonProps {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  accentColor: AccentColorToken;
  onNativeInstall: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  onConfirmManualInstall: () => Promise<void>;
}

export function PWAInstallButton({
  isInstallable,
  isInstalled,
  isIOS,
  accentColor,
  onNativeInstall,
  onConfirmManualInstall,
}: PWAInstallButtonProps) {
  const [showGuideModal, setShowGuideModal] = useState(false);
  const accent = getAccentClasses(accentColor);

  // If already running as installed PWA / confirmed on device, hide the install button
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await onNativeInstall();
      if (outcome !== 'manual') return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${accent.primaryBtn}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Instal Aplikasi di Perangkat</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <KaskuLogo size={26} accentColor={accentColor} />
                <h3 id="pwa-install-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Instal KAS-ku di Perangkat
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup panduan instalasi"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Menginstal aplikasi ke perangkat Anda mengaktifkan Mode Online, sinkronisasi Google Drive pribadi, serta pembuatan PIN Admin khusus perangkat ini.
              </p>

              {isIOS ? (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <Share className="h-4 w-4" />
                    <span>Panduan Safari iOS / iPadOS</span>
                  </div>
                  <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.</p>
                  <p>2. Gulir ke bawah dan pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</p>
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <Smartphone className="h-4 w-4" />
                    <span>Panduan Browser Desktop / Android</span>
                  </div>
                  <p>1. Buka menu browser (ikon ⋮ atau ikon instal di bilah alamat).</p>
                  <p>2. Pilih <strong>Instal Aplikasi / Tambahkan ke Layar Utama</strong>.</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  Nanti Saja (Tetap Offline)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onConfirmManualInstall();
                    setShowGuideModal(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${accent.primaryBtn}`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Aktifkan Perangkat Terpasang</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
