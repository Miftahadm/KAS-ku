import {
  Clock,
  Play,
  Receipt,
  RotateCcw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCurrency, formatDateTime } from '../lib/format';
import { getAccentClasses } from '../lib/themeTokens';
import type {
  AppSettings,
  PosCustomer,
  PosOrder,
  PosOrderStatus,
  PosShift,
} from '../types/finance';

interface PosHistoryShiftViewProps {
  orders: PosOrder[];
  customers: PosCustomer[];
  shifts: PosShift[];
  settings: AppSettings;
  onInspectReceipt: (order: PosOrder) => void;
  onResumeHoldOrder: (order: PosOrder) => void;
  onVoidOrder: (orderId: string) => Promise<void>;
  onAddCustomer: (input: { name: string; phone: string; email?: string; notes?: string }) => Promise<PosCustomer>;
}

type SubTab = 'orders' | 'customers' | 'shifts';

export function PosHistoryShiftView({
  orders,
  customers,
  shifts,
  settings,
  onInspectReceipt,
  onResumeHoldOrder,
  onVoidOrder,
  onAddCustomer,
}: PosHistoryShiftViewProps) {
  const accent = getAccentClasses(settings.accentColor);
  const [subTab, setSubTab] = useState<SubTab>('orders');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PosOrderStatus>('ALL');
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  // New Customer Inline Form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custNotes, setCustNotes] = useState('');

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.invoiceNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.paymentMethodLabel.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, statusFilter]);

  const handleAddCust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) return;
    await onAddCustomer({
      name: custName.trim(),
      phone: custPhone.trim() || '-',
      email: custEmail.trim() || undefined,
      notes: custNotes.trim() || undefined,
    });
    setCustName('');
    setCustPhone('');
    setCustEmail('');
    setCustNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Riwayat Struk POS, Pelanggan & Shift Kasir
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pantau nota penjualan, pembatalan/refund otomatis ke saldo dompet, database pelanggan, dan rekap shift
          </p>
        </div>

        {/* Sub-tab Segmented Bar */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
          {(
            [
              { id: 'orders', label: `Struk (${orders.length})`, icon: Receipt },
              { id: 'customers', label: `Pelanggan (${customers.length})`, icon: Users },
              { id: 'shifts', label: `Shift (${shifts.length})`, icon: Clock },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: POS Order History */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cari nomor struk, nama pelanggan, atau metode bayar..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'COMPLETED', label: 'Selesai' },
                  { id: 'HOLD', label: 'Ditahan' },
                  { id: 'VOIDED', label: 'Void / Batal' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    statusFilter === st.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3">No. Struk · Waktu</th>
                    <th className="px-4 py-3">Pelanggan</th>
                    <th className="px-4 py-3">Item & Dompet</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Laba Kotor</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                          {order.invoiceNumber}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500">
                          {formatDateTime(order.occurredAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-800 dark:text-slate-200">
                        <div>{order.customerName}</div>
                        <div className="text-[11px] text-slate-500">Kasir: {order.cashierName}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        <div>{order.items.reduce((s, i) => s + i.qty, 0)} item</div>
                        <div className="text-[11px]">{order.paymentMethodLabel}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(order.total, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(order.grossProfit, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            order.status === 'COMPLETED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : order.status === 'HOLD'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {order.status === 'COMPLETED'
                            ? 'Selesai'
                            : order.status === 'HOLD'
                            ? 'Ditahan'
                            : 'Void'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectReceipt(order)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>Struk</span>
                          </button>

                          {order.status === 'HOLD' && (
                            <button
                              type="button"
                              onClick={() => onResumeHoldOrder(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Play className="h-3 w-3" />
                              <span>Bayar</span>
                            </button>
                          )}

                          {order.status === 'COMPLETED' && (
                            <>
                              {confirmVoidId === order.id ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onVoidOrder(order.id);
                                    setConfirmVoidId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold"
                                >
                                  Konfirmasi Void
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(order.id)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>Void</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                        Belum ada riwayat transaksi POS pada filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Sub-Tab 2: Customers CRM */}
      {subTab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3">Nama Pelanggan</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3 text-right">Kunjungan</th>
                    <th className="px-4 py-3 text-right">Poin</th>
                    <th className="px-5 py-3 text-right">Total Belanja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">{c.name}</div>
                        {c.notes && (
                          <div className="text-[11px] text-slate-500">{c.notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        <div>{c.phone}</div>
                        {c.email && <div className="text-[11px]">{c.email}</div>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                        {c.visitCount}x
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-emerald-700 dark:text-emerald-400">
                        {c.points} pts
                      </td>
                      <td className="px-5 py-3 text-right font-mono-tabular font-semibold">
                        {formatCurrency(c.totalSpent, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleAddCust}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-emerald-600" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Tambah Pelanggan POS
              </h3>
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap / Perusahaan
              </label>
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Contoh: Ibu Rina - Katering"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                No. HP / WhatsApp
              </label>
              <input
                type="text"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email (Opsional)
              </label>
              <input
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="pelanggan@email.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Catatan Preferensi
              </label>
              <input
                type="text"
                value={custNotes}
                onChange={(e) => setCustNotes(e.target.value)}
                placeholder="Member grosir / langganan"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className={`w-full py-2.5 rounded-lg font-semibold ${accent.primaryBtn}`}
            >
              Simpan Pelanggan
            </button>
          </form>
        </div>
      )}

      {/* Sub-Tab 3: Shift Kasir History */}
      {subTab === 'shifts' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Kasir & Waktu</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Modal Awal</th>
                  <th className="px-4 py-3 text-right">Omzet Shift</th>
                  <th className="px-4 py-3 text-right">Kas Diharapkan</th>
                  <th className="px-4 py-3 text-right">Kas Aktual</th>
                  <th className="px-5 py-3 text-right">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {shifts.map((sh) => (
                  <tr key={sh.id}>
                    <td className="px-5 py-3 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {sh.cashierName} · {sh.orderCount} struk
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-500">
                        Buka: {formatDateTime(sh.openedAt)}
                        {sh.closedAt ? ` · Tutup: ${formatDateTime(sh.closedAt)}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      <span
                        className={
                          sh.status === 'OPEN'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {sh.status === 'OPEN' ? 'Shift Terbuka' : 'Ditutup'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                      {formatCurrency(sh.openingCash, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs font-semibold">
                      {formatCurrency(sh.totalSales, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                      {formatCurrency(sh.expectedCash, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                      {sh.actualCash !== undefined
                        ? formatCurrency(sh.actualCash, settings.currencySymbol)
                        : '-'}
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono-tabular text-xs font-semibold ${
                        (sh.cashDifference ?? 0) < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {sh.cashDifference !== undefined
                        ? formatCurrency(sh.cashDifference, settings.currencySymbol)
                        : '-'}
                    </td>
                  </tr>
                ))}
                {shifts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                      Belum ada riwayat shift kasir POS.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
