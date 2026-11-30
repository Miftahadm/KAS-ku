import { Printer, Receipt, X } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type { AppSettings, PosOrder } from '../types/finance';

interface PosReceiptModalProps {
  order: PosOrder | null;
  settings: AppSettings;
  onClose: () => void;
}

export function PosReceiptModal({
  order,
  settings,
  onClose,
}: PosReceiptModalProps) {
  if (!order) return null;

  const accent = getAccentClasses(settings.accentColor);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 print:bg-white print:p-0">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-receipt-title"
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden print:shadow-none print:border-0"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 print:hidden">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-emerald-600" />
            <h3
              id="pos-receipt-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Struk Transaksi POS
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk POS"
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto print:max-h-none">
          <div className="p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 font-mono-tabular text-xs text-slate-800 dark:text-slate-200 space-y-3">
            <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-slate-300 dark:border-slate-700">
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {settings.entityName}
              </p>
              <p className="text-[11px] text-slate-500">
                KAS-plus POS · {order.invoiceNumber}
              </p>
              <p className="text-[11px] text-slate-500">
                {formatDateTime(order.occurredAt)}
              </p>
            </div>

            <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Kasir</span>
                <span className="text-slate-900 dark:text-slate-200">{order.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span className="text-slate-900 dark:text-slate-200">{order.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span>Pembayaran</span>
                <span className="text-slate-900 dark:text-slate-200">{order.paymentMethodLabel}</span>
              </div>
              {order.status !== 'COMPLETED' && (
                <div className="flex justify-between font-semibold text-rose-600 dark:text-rose-400">
                  <span>Status Struk</span>
                  <span>{order.status === 'VOIDED' ? 'DIBATALKAN (VOID)' : 'DITAHAN'}</span>
                </div>
              )}
            </div>

            <div className="border-t border-b border-dashed border-slate-300 dark:border-slate-700 py-2.5 space-y-2">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="space-y-0.5">
                  <div className="flex justify-between font-medium text-slate-900 dark:text-slate-100">
                    <span className="truncate pr-2">{item.name}</span>
                    <span className="shrink-0">
                      {formatCurrency(item.subtotal, settings.currencySymbol)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {item.qty} {item.unit} × {formatCurrency(item.unitPrice, settings.currencySymbol)}
                    {item.note ? ` · ${item.note}` : ''}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal, settings.currencySymbol)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>Diskon</span>
                  <span>-{formatCurrency(order.discountAmount, settings.currencySymbol)}</span>
                </div>
              )}
              {order.taxAmount > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Pajak ({order.taxRatePct}%)</span>
                  <span>{formatCurrency(order.taxAmount, settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <span>TOTAL</span>
                <span>{formatCurrency(order.total, settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Dibayar</span>
                <span>{formatCurrency(order.paidAmount, settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Kembalian</span>
                <span>{formatCurrency(order.changeAmount, settings.currencySymbol)}</span>
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
              {settings.posReceiptFooter || 'Terima kasih telah berbelanja!'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-slate-200 dark:border-slate-800 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold ${accent.primaryBtn}`}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );
}
