import { FileText, X } from 'lucide-react';
import { formatCurrency, formatShortDate } from '../lib/format';
import type { AppSettings, Transaction } from '../types/finance';

interface ReceiptPreviewModalProps {
  transaction: Transaction | null;
  settings: AppSettings;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  transaction,
  settings,
  onClose,
}: ReceiptPreviewModalProps) {
  if (!transaction) return null;

  const isImage =
    transaction.receiptDataUrl?.startsWith('data:image/') ?? false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
            Lampiran Struk · {transaction.receiptName || 'Dokumen'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau struk"
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {transaction.description}
            </p>
            <p className="font-mono-tabular">
              {formatShortDate(transaction.occurredAt)} ·{' '}
              {formatCurrency(transaction.amount, settings.currencySymbol)}
            </p>
          </div>

          {isImage && transaction.receiptDataUrl ? (
            <img
              src={transaction.receiptDataUrl}
              alt={transaction.receiptName || 'Struk transaksi'}
              className="w-full max-h-80 object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
            />
          ) : (
            <div className="p-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <FileText className="h-8 w-8 mx-auto text-slate-400" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {transaction.receiptName || 'Arsip Struk Tersimpan'}
              </p>
              <p className="text-[11px] text-slate-500">
                Referensi lampiran tercatat di buku kas lokal & cloud ledger.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
