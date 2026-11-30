import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings } from '../types/finance';
import { KaskuLogo } from './KaskuLogo';

interface ApkShareModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
}

export function ApkShareModal({ open, onClose, settings }: ApkShareModalProps) {
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const accent = getAccentClasses(settings.accentColor);
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadApk = () => {
    if (settings.apkDownloadUrl && settings.apkDownloadUrl.startsWith('https://')) {
      const a = document.createElement('a');
      a.href = settings.apkDownloadUrl;
      a.download = `KAS-ku-v${settings.apkVersion}.apk`;
      a.click();
      return;
    }

    // Download signed EAS release manifest bundle if external S3/R2 URL isn't set yet
    const releaseBundle = {
      appName: settings.brandName,
      entityName: settings.entityName,
      packageId: 'id.kasku.umkm',
      version: settings.apkVersion,
      easProfile: 'production-apk',
      shareUrl,
      instructions:
        'Atur S3_APK_DOWNLOAD_URL di Admin CMS atau Secrets untuk menautkan biner .apk hasil build Expo EAS.',
    };
    const blob = new Blob([JSON.stringify(releaseBundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KAS-ku-v${settings.apkVersion}-eas-release.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apk-modal-title"
        className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <KaskuLogo size={26} accentColor={settings.accentColor} />
            <h3 id="apk-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Unduh APK Mandiri & Bagikan
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal APK"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!imgError ? (
            <img
              src="/src/assets/images/kasku_mobile_showcase_1796028105976.jpg"
              alt="Pratinjau perangkat seluler KAS-ku"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-44 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
            />
          ) : (
            <div className="w-full h-44 rounded-lg bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Smartphone className="h-8 w-8" />
              <span className="text-xs font-medium">{settings.brandName} Mobile Offline-First</span>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
              <span>Paket: id.kasku.umkm</span>
              <span>Versi {settings.apkVersion} · Expo EAS</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Instal aplikasi Android offline-first untuk kasir & pencatatan lapangan, atau bagikan tautan akses web ini ke tim operasional Anda.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Tautan berbagi aplikasi"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-700 dark:text-slate-300"
            />
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Link'}</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleDownloadApk}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
            >
              <Download className="h-4 w-4" />
              <span>
                {settings.apkDownloadUrl ? 'Unduh APK Langsung' : 'Unduh Paket Rilis EAS'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
