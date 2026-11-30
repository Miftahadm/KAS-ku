import { CloudUpload, X } from 'lucide-react';
import { getAccentClasses } from '../lib/themeTokens';
import type { AccentColorToken } from '../types/finance';

interface DriveConfirmModalProps {
  open: boolean;
  actionLabel: string;
  description: string;
  accentColor: AccentColorToken;
  loading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DriveConfirmModal({
  open,
  actionLabel,
  description,
  accentColor,
  loading,
  onConfirm,
  onCancel,
}: DriveConfirmModalProps) {
  if (!open) return null;
  const accent = getAccentClasses(accentColor);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-confirm-title"
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <CloudUpload className="h-5 w-5 text-emerald-600" />
            <h3 id="drive-confirm-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              Konfirmasi Perubahan Google Drive
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup konfirmasi"
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {description}
          </p>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${accent.primaryBtn}`}
            >
              {loading ? 'Memproses...' : actionLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
