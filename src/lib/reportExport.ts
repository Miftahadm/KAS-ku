import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  AppSettings,
  BudgetEvaluation,
  CashflowSummary,
  Category,
  Transaction,
  Wallet,
} from '../types/finance';
import { formatCurrency, formatShortDate } from './format';

export function exportTransactionsToExcel(params: {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  budgets: BudgetEvaluation[];
  summary: CashflowSummary;
  settings: AppSettings;
  periodLabel: string;
}): void {
  const { transactions, wallets, categories, budgets, summary, settings, periodLabel } = params;
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan Eksekutif
  const summaryRows = [
    ['LAPORAN RESMI ARUS KAS & NERACA OPERASIONAL'],
    ['Entitas', settings.entityName],
    ['Aplikasi', settings.brandName],
    ['Periode Laporan', periodLabel],
    ['Tanggal Cetak', new Date().toLocaleString('id-ID')],
    [],
    ['Metrik Keuangan', 'Nilai (IDR)'],
    ['Total Saldo Seluruh Dompet', summary.totalBalance],
    ['Total Pemasukan Periode', summary.periodIncome],
    ['Total Pengeluaran Periode', summary.periodExpense],
    ['Arus Kas Bersih (Net Cashflow)', summary.netCashflow],
    ['Jumlah Transaksi', summary.transactionCount],
    ['Cakupan Bukti Struk (%)', summary.receiptCoveragePct],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Buku Kas Transaksi
  const txRows = transactions
    .filter((t) => !t.deletedAt)
    .map((tx) => ({
      Tanggal: formatShortDate(tx.occurredAt),
      Jenis: tx.type === 'INCOME' ? 'Pemasukan' : tx.type === 'EXPENSE' ? 'Pengeluaran' : 'Mutasi',
      Kategori: catMap.get(tx.categoryId) ?? '-',
      Dompet: walletMap.get(tx.walletId) ?? '-',
      Keterangan: tx.description,
      Mitra: tx.merchant ?? '-',
      Nominal: tx.amount,
      Lampiran_Struk: tx.receiptName ?? 'Tidak ada',
      Status_Sync: tx.syncStatus,
    }));
  const wsTx = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  // Sheet 3: Multi-Dompet
  const walletRows = wallets.map((w) => ({
    Kode_Akun: w.accountCode ?? '-',
    Nama_Dompet: w.name,
    Tipe: w.type,
    Mata_Uang: w.currency,
    Saldo_Akhir: w.balance,
  }));
  const wsWallets = XLSX.utils.json_to_sheet(walletRows);
  XLSX.utils.book_append_sheet(wb, wsWallets, 'Dompet');

  // Sheet 4: Evaluasi Anggaran
  const budgetRows = budgets.map((b) => ({
    Kategori: b.categoryName,
    Periode: b.budget.periodMonth,
    Batas_Anggaran: b.budget.limitAmount,
    Terpakai: b.spentAmount,
    Sisa: b.remainingAmount,
    Utilisasi_Persen: b.utilizationPct,
    Status: b.status.toUpperCase(),
  }));
  const wsBudgets = XLSX.utils.json_to_sheet(budgetRows);
  XLSX.utils.book_append_sheet(wb, wsBudgets, 'Anggaran');

  const filename = `Laporan_Arus_Kas_${settings.brandName.replace(/\s+/g, '_')}_${periodLabel}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportOfficialPdfStatement(params: {
  transactions: Transaction[];
  wallets: Wallet[];
  categories: Category[];
  summary: CashflowSummary;
  settings: AppSettings;
  periodLabel: string;
}): void {
  const { transactions, wallets, categories, summary, settings, periodLabel } = params;
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Official Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${settings.entityName}`, 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(80, 90, 105);
  doc.text(
    `Laporan Resmi Arus Kas & Buku Besar (${settings.brandName}) · Periode: ${periodLabel}`,
    14,
    24
  );
  doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 29);

  doc.setDrawColor(210, 215, 222);
  doc.line(14, 33, 196, 33);

  // Summary Table
  autoTable(doc, {
    startY: 37,
    head: [['Ringkasan Posisi Keuangan', 'Nominal']],
    body: [
      ['Total Saldo Seluruh Dompet', formatCurrency(summary.totalBalance, settings.currencySymbol)],
      ['Total Pemasukan Periode', formatCurrency(summary.periodIncome, settings.currencySymbol)],
      ['Total Pengeluaran Periode', formatCurrency(summary.periodExpense, settings.currencySymbol)],
      ['Arus Kas Bersih (Net Cashflow)', formatCurrency(summary.netCashflow, settings.currencySymbol)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 78;

  // Transactions Ledger Table
  const activeTx = transactions.filter((t) => !t.deletedAt);
  autoTable(doc, {
    startY: afterSummaryY + 8,
    head: [['Tanggal', 'Jenis', 'Kategori', 'Dompet', 'Keterangan', 'Nominal']],
    body: activeTx.map((tx) => [
      formatShortDate(tx.occurredAt),
      tx.type === 'INCOME' ? 'Masuk' : tx.type === 'EXPENSE' ? 'Keluar' : 'Mutasi',
      catMap.get(tx.categoryId) ?? '-',
      walletMap.get(tx.walletId) ?? '-',
      tx.description.slice(0, 42),
      formatCurrency(tx.type === 'EXPENSE' ? -tx.amount : tx.amount, settings.currencySymbol),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 5: { halign: 'right' } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  if (finalY < 265) {
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dokumen ini dihasilkan otomatis oleh sistem ${settings.brandName} Offline-First Ledger.`,
      14,
      finalY + 12
    );
  }

  const filename = `Laporan_Resmi_${settings.brandName.replace(/\s+/g, '_')}_${periodLabel}.pdf`;
  doc.save(filename);
}
