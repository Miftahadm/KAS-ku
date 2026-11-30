import type {
  AppSettings,
  PosOrder,
  PosOrderItem,
  PosProduct,
} from '../types/finance';

export interface PosCartTotals {
  subtotal: number;
  discountApplied: number;
  taxableBase: number;
  taxAmount: number;
  total: number;
  totalCogs: number;
  grossProfit: number;
  itemCount: number;
}

/**
 * Menghitung total keranjang POS (Subtotal, Diskon, Pajak PPN, Grand Total, HPP, dan Laba Kotor).
 */
export function calculatePosCartTotals(
  items: PosOrderItem[],
  discountAmount: number = 0,
  taxRatePct: number = 0
): PosCartTotals {
  let subtotal = 0;
  let totalCogs = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.round(item.qty));
    const unitPrice = Math.max(0, Math.round(item.unitPrice));
    const costPrice = Math.max(0, Math.round(item.costPrice));
    subtotal += qty * unitPrice;
    totalCogs += qty * costPrice;
    itemCount += qty;
  }

  const discountApplied = Math.min(subtotal, Math.max(0, Math.round(discountAmount)));
  const taxableBase = Math.max(0, subtotal - discountApplied);
  const safeTaxRate = Math.max(0, taxRatePct);
  const taxAmount = Math.round((taxableBase * safeTaxRate) / 100);
  const total = taxableBase + taxAmount;
  const grossProfit = taxableBase - totalCogs;

  return {
    subtotal,
    discountApplied,
    taxableBase,
    taxAmount,
    total,
    totalCogs,
    grossProfit,
    itemCount,
  };
}

/**
 * Memperbarui stok produk POS secara deterministik saat checkout ('deduct') atau void/refund ('restore').
 */
export function applyPosSaleToProducts(
  products: PosProduct[],
  items: PosOrderItem[],
  direction: 'deduct' | 'restore' = 'deduct'
): PosProduct[] {
  const qtyByProduct = new Map<string, number>();
  for (const item of items) {
    const prev = qtyByProduct.get(item.productId) ?? 0;
    qtyByProduct.set(item.productId, prev + Math.max(0, Math.round(item.qty)));
  }

  const nowIso = new Date().toISOString();
  const sign = direction === 'deduct' ? -1 : 1;

  return products.map((product) => {
    const delta = qtyByProduct.get(product.id);
    if (!delta) return product;
    const nextStock = Math.max(0, product.stock + sign * delta);
    return {
      ...product,
      stock: nextStock,
      syncVersion: product.syncVersion + 1,
      updatedAt: nowIso,
    };
  });
}

export interface PosPerformanceSummary {
  revenue: number;
  cogs: number;
  grossProfit: number;
  marginPct: number;
  completedCount: number;
  heldCount: number;
  voidedCount: number;
  avgTicket: number;
  lowStockProducts: PosProduct[];
  inventoryValuationCost: number;
  inventoryValuationRetail: number;
  topProducts: Array<{ productId: string; name: string; qtySold: number; revenue: number }>;
}

/**
 * Menghitung ringkasan performa POS (Omzet, HPP, Laba Kotor, Produk Terlaris, & Nilai Stok).
 */
export function summarizePosPerformance(
  orders: PosOrder[],
  products: PosProduct[],
  periodMonth?: string
): PosPerformanceSummary {
  const periodOrders = orders.filter((o) =>
    periodMonth ? o.occurredAt.slice(0, 7) === periodMonth : true
  );

  let revenue = 0;
  let cogs = 0;
  let grossProfit = 0;
  let completedCount = 0;
  let heldCount = 0;
  let voidedCount = 0;

  const productAgg = new Map<string, { name: string; qtySold: number; revenue: number }>();

  for (const order of periodOrders) {
    if (order.status === 'HOLD') {
      heldCount += 1;
      continue;
    }
    if (order.status === 'VOIDED') {
      voidedCount += 1;
      continue;
    }

    completedCount += 1;
    revenue += Math.round(order.total);
    cogs += Math.round(order.totalCogs);
    grossProfit += Math.round(order.grossProfit);

    for (const item of order.items) {
      const curr = productAgg.get(item.productId) ?? {
        name: item.name,
        qtySold: 0,
        revenue: 0,
      };
      curr.qtySold += item.qty;
      curr.revenue += item.subtotal;
      productAgg.set(item.productId, curr);
    }
  }

  const marginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0;
  const avgTicket = completedCount > 0 ? Math.round(revenue / completedCount) : 0;

  const activeProducts = products.filter((p) => !p.deletedAt && p.isActive);
  const lowStockProducts = activeProducts.filter((p) => p.stock <= p.minStock);

  let inventoryValuationCost = 0;
  let inventoryValuationRetail = 0;
  for (const p of activeProducts) {
    inventoryValuationCost += p.stock * p.costPrice;
    inventoryValuationRetail += p.stock * p.sellPrice;
  }

  const topProducts = Array.from(productAgg.entries())
    .map(([productId, val]) => ({ productId, ...val }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return {
    revenue,
    cogs,
    grossProfit,
    marginPct,
    completedCount,
    heldCount,
    voidedCount,
    avgTicket,
    lowStockProducts,
    inventoryValuationCost,
    inventoryValuationRetail,
    topProducts,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Menghasilkan data URL SVG struk digital POS agar langsung tampil di Buku Kas & Struk.
 */
export function generatePosReceiptDataUrl(
  order: PosOrder,
  settings: AppSettings
): string {
  const lineCount = order.items.length;
  const height = 270 + lineCount * 22;
  const curr = settings.currencySymbol || 'Rp';
  const formatNum = (n: number) => `${curr} ${Math.round(n).toLocaleString('id-ID')}`;

  const itemLines = order.items
    .map((item, idx) => {
      const y = 135 + idx * 22;
      const label = escapeXml(`${item.name.slice(0, 22)} x${item.qty}`);
      const price = escapeXml(formatNum(item.subtotal));
      return `<text x="20" y="${y}" font-size="11" fill="#1e293b">${label}</text><text x="300" y="${y}" font-size="11" text-anchor="end" fill="#0f172a">${price}</text>`;
    })
    .join('');

  const summaryY = 148 + lineCount * 22;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="${height}" viewBox="0 0 320 ${height}">
    <rect width="320" height="${height}" fill="#ffffff" rx="8"/>
    <text x="160" y="30" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#0f172a">${escapeXml(settings.entityName)}</text>
    <text x="160" y="48" font-family="monospace" font-size="10" text-anchor="middle" fill="#64748b">KAS-plus POS · ${escapeXml(order.invoiceNumber)}</text>
    <text x="20" y="72" font-family="monospace" font-size="10" fill="#475569">Kasir: ${escapeXml(order.cashierName)}</text>
    <text x="20" y="88" font-family="monospace" font-size="10" fill="#475569">Pelanggan: ${escapeXml(order.customerName)}</text>
    <text x="20" y="104" font-family="monospace" font-size="10" fill="#475569">Metode: ${escapeXml(order.paymentMethodLabel)}</text>
    <line x1="20" y1="116" x2="300" y2="116" stroke="#cbd5e1" stroke-dasharray="3 3"/>
    <g font-family="monospace">${itemLines}</g>
    <line x1="20" y1="${summaryY}" x2="300" y2="${summaryY}" stroke="#cbd5e1" stroke-dasharray="3 3"/>
    <text x="20" y="${summaryY + 20}" font-family="monospace" font-size="11" fill="#475569">Subtotal</text>
    <text x="300" y="${summaryY + 20}" font-family="monospace" font-size="11" text-anchor="end" fill="#0f172a">${escapeXml(formatNum(order.subtotal))}</text>
    <text x="20" y="${summaryY + 38}" font-family="monospace" font-size="11" fill="#475569">Diskon / Pajak</text>
    <text x="300" y="${summaryY + 38}" font-family="monospace" font-size="11" text-anchor="end" fill="#0f172a">-${escapeXml(formatNum(order.discountAmount))} / +${escapeXml(formatNum(order.taxAmount))}</text>
    <text x="20" y="${summaryY + 62}" font-family="sans-serif" font-size="13" font-weight="bold" fill="#0f172a">TOTAL</text>
    <text x="300" y="${summaryY + 62}" font-family="monospace" font-size="13" font-weight="bold" text-anchor="end" fill="#059669">${escapeXml(formatNum(order.total))}</text>
    <text x="20" y="${summaryY + 82}" font-family="monospace" font-size="10" fill="#475569">Bayar: ${escapeXml(formatNum(order.paidAmount))} · Kembali: ${escapeXml(formatNum(order.changeAmount))}</text>
    <text x="160" y="${summaryY + 108}" font-family="sans-serif" font-size="10" text-anchor="middle" fill="#64748b">${escapeXml((settings.posReceiptFooter || 'Terima kasih atas kunjungan Anda').slice(0, 46))}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
