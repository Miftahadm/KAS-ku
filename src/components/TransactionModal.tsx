import { Upload, X } from 'lucide-react';
import { useState } from 'react';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  Category,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  wallets: Wallet[];
  categories: Category[];
  settings: AppSettings;
  onSave: (tx: Omit<Transaction, 'id' | 'syncStatus' | 'syncVersion' | 'createdAt' | 'updatedAt'>) => void;
}

export function TransactionModal({
  open,
  onClose,
  wallets,
  categories,
  settings,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? '');
  const [targetWalletId, setTargetWalletId] = useState(wallets[1]?.id ?? '');
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === 'EXPENSE')?.id ?? categories[0]?.id ?? ''
  );
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const accent = getAccentClasses(settings.accentColor);
  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const firstMatch = categories.find((c) => c.type === nextType);
    if (firstMatch) setCategoryId(firstMatch.id);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran lampiran struk maksimal 2 MB agar tetap ringan saat offline.');
      return;
    }
    setError('');
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount.replace(/[^\d]/g, ''));
    if (!numericAmount || numericAmount <= 0) {
      setError('Nominal transaksi harus lebih dari 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet sumber terlebih dahulu.');
      return;
    }
    if (type === 'TRANSFER' && (!targetWalletId || targetWalletId === walletId)) {
      setError('Pilih dompet tujuan yang berbeda untuk mutasi.');
      return;
    }
    if (!description.trim()) {
      setError('Keterangan transaksi wajib diisi.');
      return;
    }

    onSave({
      walletId,
      targetWalletId: type === 'TRANSFER' ? targetWalletId : undefined,
      categoryId: categoryId || categories[0]?.id || 'c-sales',
      type,
      amount: numericAmount,
      description: description.trim(),
      merchant: merchant.trim() || undefined,
      occurredAt: new Date(`${occurredAt}T09:00:00.000Z`).toISOString(),
      receiptName: receiptName || undefined,
      receiptDataUrl: receiptDataUrl || undefined,
    });

    setAmount('');
    setDescription('');
    setMerchant('');
    setReceiptName('');
    setReceiptDataUrl('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
        className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 id="tx-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Catat Transaksi Baru
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Type Switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'EXPENSE', label: 'Pengeluaran' },
                { id: 'INCOME', label: 'Pemasukan' },
                { id: 'TRANSFER', label: 'Mutasi' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTypeChange(opt.id)}
                className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                  type === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nominal ({settings.currencySymbol})
              </label>
              <input
                id="tx-amount"
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250000"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-tabular text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-wallet" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {type === 'TRANSFER' ? 'Dompet Sumber' : 'Dompet'}
              </label>
              <select
                id="tx-wallet"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'TRANSFER' ? (
              <div>
                <label htmlFor="tx-target-wallet" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Dompet Tujuan
                </label>
                <select
                  id="tx-target-wallet"
                  value={targetWalletId}
                  onChange={(e) => setTargetWalletId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  id="tx-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  {filteredCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Keterangan
            </label>
            <input
              id="tx-desc"
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Pembelian bahan baku kopi atau penjualan harian"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="tx-merchant" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Mitra / Pelanggan (Opsional)
            </label>
            <input
              id="tx-merchant"
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Contoh: CV Sumber Pangan"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {settings.enableReceiptOcr && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Lampiran Struk / Nota (Disimpan Offline)
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer text-xs text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {receiptName || 'Pilih foto struk (JPG/PNG/PDF, maks 2 MB)'}
                  </span>
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`px-4 py-2 rounded-lg text-sm font-medium ${accent.primaryBtn}`}
            >
              Simpan Transaksi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
