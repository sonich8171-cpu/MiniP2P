import {
  BlockReason,
  GoodsReceipt,
  Material,
  MiniP2PState,
  PurchaseOrder,
  Supplier,
  SupplierInvoice,
  ThreeWayMatchResult,
} from '../types/p2p';

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(dateISO + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-IN').format(val);
}

export function getPOReceivedQty(poId: string, goodsReceipts: GoodsReceipt[]): number {
  return goodsReceipts
    .filter((gr) => gr.poId === poId)
    .reduce((sum, gr) => sum + gr.receivedQty, 0);
}

export function isPOOpen(po: PurchaseOrder): boolean {
  return (
    po.status === 'Pending Approval' ||
    po.status === 'Approved' ||
    po.status === 'Partially Received'
  );
}

export function isPOOverdue(po: PurchaseOrder, goodsReceipts: GoodsReceipt[]): boolean {
  if (po.status === 'Rejected' || po.status === 'Paid' || po.status === 'Invoiced' || po.status === 'Fully Received') {
    return false;
  }
  const received = getPOReceivedQty(po.id, goodsReceipts);
  if (received >= po.quantity) return false;
  return po.deliveryDate < todayISO();
}

export function getDaysOverdue(deliveryDate: string): number {
  const today = new Date(todayISO() + 'T00:00:00').getTime();
  const due = new Date(deliveryDate + 'T00:00:00').getTime();
  const diff = Math.floor((today - due) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export function evaluateThreeWayMatch(
  po: PurchaseOrder,
  goodsReceipts: GoodsReceipt[],
  billedQty: number,
  billedUnitPrice: number
): ThreeWayMatchResult {
  const grQty = getPOReceivedQty(po.id, goodsReceipts);
  const hasGoodsReceipt = grQty > 0;
  const qtyMatched = hasGoodsReceipt && billedQty === grQty && billedQty <= po.quantity;
  const priceMatched = Math.abs(billedUnitPrice - po.unitPrice) < 0.01;

  let blockReason: BlockReason = 'None';
  if (!hasGoodsReceipt) {
    blockReason = 'No Goods Receipt';
  } else if (!qtyMatched && !priceMatched) {
    blockReason = 'Quantity & Price Variance';
  } else if (!qtyMatched) {
    blockReason = 'Quantity Variance';
  } else if (!priceMatched) {
    blockReason = 'Price Variance';
  }

  const invoiceTotal = Math.round(billedQty * billedUnitPrice);

  return {
    poQty: po.quantity,
    poUnitPrice: po.unitPrice,
    poTotal: po.totalAmount,
    grQty,
    billedQty,
    billedUnitPrice,
    invoiceTotal,
    qtyMatched,
    priceMatched,
    hasGoodsReceipt,
    isMatched: blockReason === 'None',
    blockReason,
    qtyVariance: billedQty - grQty,
    priceVariancePerUnit: billedUnitPrice - po.unitPrice,
    amountVariance: invoiceTotal - Math.round(grQty * po.unitPrice),
  };
}

export interface SupplierPerformanceRow {
  supplier: Supplier;
  totalPOs: number;
  totalSpend: number;
  deliveredCount: number;
  onTimeCount: number;
  onTimeRate: number | null;
  invoiceCount: number;
  cleanInvoiceCount: number;
  invoiceAccuracyRate: number | null;
  blockedInvoiceCount: number;
  overduePOCount: number;
  reliabilityScore: number;
}

export function computeSupplierPerformance(
  suppliers: Supplier[],
  purchaseOrders: PurchaseOrder[],
  goodsReceipts: GoodsReceipt[],
  invoices: SupplierInvoice[]
): SupplierPerformanceRow[] {
  return suppliers.map((supplier) => {
    const supPOs = purchaseOrders.filter(
      (po) => po.supplierId === supplier.id && po.status !== 'Rejected'
    );
    const totalPOs = supPOs.length;
    const totalSpend = supPOs.reduce((sum, po) => sum + po.totalAmount, 0);

    let deliveredCount = 0;
    let onTimeCount = 0;
    let overduePOCount = 0;

    for (const po of supPOs) {
      const poGRs = goodsReceipts.filter((gr) => gr.poId === po.id);
      const totalRec = poGRs.reduce((sum, g) => sum + g.receivedQty, 0);
      if (totalRec >= po.quantity && poGRs.length > 0) {
        deliveredCount += 1;
        const latestReceiptDate = poGRs
          .map((g) => g.receiptDate)
          .sort()
          .slice(-1)[0];
        if (latestReceiptDate <= po.deliveryDate) {
          onTimeCount += 1;
        }
      } else if (isPOOverdue(po, goodsReceipts)) {
        overduePOCount += 1;
      }
    }

    const supInvoices = invoices.filter((inv) => inv.supplierId === supplier.id);
    const invoiceCount = supInvoices.length;
    const blockedInvoiceCount = supInvoices.filter((inv) => inv.status === 'Blocked').length;
    const cleanInvoiceCount = invoiceCount - blockedInvoiceCount;

    const onTimeRate =
      deliveredCount + overduePOCount > 0
        ? Math.round((onTimeCount / (deliveredCount + overduePOCount)) * 100)
        : null;
    const invoiceAccuracyRate =
      invoiceCount > 0 ? Math.round((cleanInvoiceCount / invoiceCount) * 100) : null;

    const onTimeComponent = onTimeRate !== null ? onTimeRate : 100;
    const accuracyComponent = invoiceAccuracyRate !== null ? invoiceAccuracyRate : 100;
    const reliabilityScore = Math.round(onTimeComponent * 0.55 + accuracyComponent * 0.45);

    return {
      supplier,
      totalPOs,
      totalSpend,
      deliveredCount,
      onTimeCount,
      onTimeRate,
      invoiceCount,
      cleanInvoiceCount,
      invoiceAccuracyRate,
      blockedInvoiceCount,
      overduePOCount,
      reliabilityScore,
    };
  });
}

export interface DashboardMetrics {
  openPOs: PurchaseOrder[];
  overduePOs: PurchaseOrder[];
  pendingApprovals: PurchaseOrder[];
  lowStockMaterials: Material[];
  blockedInvoices: SupplierInvoice[];
  matchedInvoices: SupplierInvoice[];
  paidInvoices: SupplierInvoice[];
  totalCommittedSpend: number;
  totalPaidSpend: number;
}

export function computeDashboardMetrics(state: MiniP2PState): DashboardMetrics {
  const openPOs = state.purchaseOrders.filter(isPOOpen);
  const overduePOs = state.purchaseOrders.filter((po) =>
    isPOOverdue(po, state.goodsReceipts)
  );
  const pendingApprovals = state.purchaseOrders.filter(
    (po) => po.status === 'Pending Approval'
  );
  const lowStockMaterials = state.materials.filter(
    (m) => m.stockQty <= m.reorderPoint
  );
  const blockedInvoices = state.invoices.filter((inv) => inv.status === 'Blocked');
  const matchedInvoices = state.invoices.filter((inv) => inv.status === 'Matched');
  const paidInvoices = state.invoices.filter((inv) => inv.status === 'Paid');

  const totalCommittedSpend = state.purchaseOrders
    .filter((po) => po.status !== 'Rejected')
    .reduce((sum, po) => sum + po.totalAmount, 0);

  const totalPaidSpend = paidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

  return {
    openPOs,
    overduePOs,
    pendingApprovals,
    lowStockMaterials,
    blockedInvoices,
    matchedInvoices,
    paidInvoices,
    totalCommittedSpend,
    totalPaidSpend,
  };
}
