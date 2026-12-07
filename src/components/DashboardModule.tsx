import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Lock,
  PackageOpen,
  ShoppingCart,
} from 'lucide-react';
import { MiniP2PState, ModuleId } from '../types/p2p';
import {
  computeDashboardMetrics,
  computeSupplierPerformance,
  formatINR,
  formatNumber,
  getDaysOverdue,
  getPOReceivedQty,
} from '../utils/p2pEngine';
import { StatusLabel } from './StatusLabel';

interface DashboardModuleProps {
  state: MiniP2PState;
  onNavigate: (module: ModuleId) => void;
  onQuickReorder: (materialId: string, supplierId: string) => void;
}

type AlertTab = 'overdue' | 'low-stock' | 'blocked' | 'approvals';
type PerfSortKey = 'reliability' | 'spend' | 'ontime' | 'accuracy';

export function DashboardModule({
  state,
  onNavigate,
  onQuickReorder,
}: DashboardModuleProps) {
  const [alertTab, setAlertTab] = useState<AlertTab>('overdue');
  const [perfSort, setPerfSort] = useState<PerfSortKey>('reliability');

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);
  const supplierPerf = useMemo(
    () =>
      computeSupplierPerformance(
        state.suppliers,
        state.purchaseOrders,
        state.goodsReceipts,
        state.invoices
      ),
    [state]
  );

  const sortedSupplierPerf = useMemo(() => {
    const copy = [...supplierPerf];
    copy.sort((a, b) => {
      if (perfSort === 'spend') return b.totalSpend - a.totalSpend;
      if (perfSort === 'ontime') return (b.onTimeRate ?? -1) - (a.onTimeRate ?? -1);
      if (perfSort === 'accuracy') {
        return (b.invoiceAccuracyRate ?? -1) - (a.invoiceAccuracyRate ?? -1);
      }
      return b.reliabilityScore - a.reliabilityScore;
    });
    return copy;
  }, [supplierPerf, perfSort]);

  const categorySpend = useMemo(() => {
    const map = new Map<string, number>();
    for (const po of state.purchaseOrders) {
      if (po.status === 'Rejected') continue;
      const mat = state.materials.find((m) => m.id === po.materialId);
      const cat = mat?.category || 'Other';
      map.set(cat, (map.get(cat) || 0) + po.totalAmount);
    }
    const entries = Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    const maxAmount = entries[0]?.amount || 1;
    return entries.map((e) => ({
      ...e,
      pct: Math.round((e.amount / maxAmount) * 100),
    }));
  }, [state.purchaseOrders, state.materials]);

  const poPipelineCounts = useMemo(() => {
    const counts = {
      pendingApproval: 0,
      approvedOpen: 0,
      partiallyReceived: 0,
      fullyReceivedOrInvoiced: 0,
      paid: 0,
    };
    for (const po of state.purchaseOrders) {
      if (po.status === 'Pending Approval') counts.pendingApproval++;
      else if (po.status === 'Approved') counts.approvedOpen++;
      else if (po.status === 'Partially Received') counts.partiallyReceived++;
      else if (po.status === 'Fully Received' || po.status === 'Invoiced')
        counts.fullyReceivedOrInvoiced++;
      else if (po.status === 'Paid') counts.paid++;
    }
    return counts;
  }, [state.purchaseOrders]);

  const getSupplierName = (id: string) =>
    state.suppliers.find((s) => s.id === id)?.name || 'Unknown Supplier';
  const getMaterial = (id: string) =>
    state.materials.find((m) => m.id === id);

  const openPOValue = metrics.openPOs.reduce((s, p) => s + p.totalAmount, 0);
  const blockedValue = metrics.blockedInvoices.reduce((s, i) => s + i.totalAmount, 0);
  const matchedAndPaidCount = metrics.paidInvoices.length + metrics.matchedInvoices.length;
  const matchedAndPaidValue =
    metrics.totalPaidSpend +
    metrics.matchedInvoices.reduce((s, i) => s + i.totalAmount, 0);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section aria-label="Key Procure-to-Pay Indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('purchase-orders')}
            className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-[#0A6ED1]"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Open POs</span>
              <ShoppingCart className="w-4 h-4 text-[#0A6ED1]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.openPOs.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatINR(openPOValue)} active
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setAlertTab('overdue');
            }}
            className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-[#0A6ED1]"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Overdue POs</span>
              <Clock className="w-4 h-4 text-red-600" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.overduePOs.length}
            </div>
            <div className="mt-1 text-xs font-medium text-red-700">
              {metrics.overduePOs.length > 0 ? 'Past delivery date' : 'All deliveries on schedule'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setAlertTab('low-stock')}
            className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-[#0A6ED1]"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Low Stock</span>
              <PackageOpen className="w-4 h-4 text-amber-600" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.lowStockMaterials.length}
            </div>
            <div className="mt-1 text-xs font-medium text-amber-700">
              {metrics.lowStockMaterials.length > 0
                ? 'At or below reorder point'
                : 'Inventory levels healthy'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-[#0A6ED1]"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Blocked Invoices</span>
              <Lock className="w-4 h-4 text-red-600" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.blockedInvoices.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {formatINR(blockedValue)} on hold
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-[#0A6ED1]"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Matched &amp; Paid</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {matchedAndPaidCount}
            </div>
            <div className="mt-1 text-xs text-emerald-700 tabular-nums font-medium">
              {metrics.paidInvoices.length} paid · {formatINR(matchedAndPaidValue)}
            </div>
          </button>
        </div>
      </section>

      {/* Dynamic Reports + Action Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Spend & Pipeline Report */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Procurement Spend &amp; Pipeline
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total committed PO spend {formatINR(metrics.totalCommittedSpend)} across{' '}
                  {state.purchaseOrders.filter((p) => p.status !== 'Rejected').length} active orders
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {categorySpend.map((row) => (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{row.category}</span>
                    <span className="font-mono text-slate-900 tabular-nums font-medium">
                      {formatINR(row.amount)}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-[#0A6ED1] transition-all duration-200"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-700 mb-3">
              Document Lifecycle Distribution
            </h3>
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="bg-slate-50 rounded-md py-2 px-1">
                <div className="text-lg font-bold text-amber-700 tabular-nums">
                  {poPipelineCounts.pendingApproval}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Approval
                </div>
              </div>
              <div className="bg-slate-50 rounded-md py-2 px-1">
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {poPipelineCounts.approvedOpen}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Open
                </div>
              </div>
              <div className="bg-slate-50 rounded-md py-2 px-1">
                <div className="text-lg font-bold text-sky-700 tabular-nums">
                  {poPipelineCounts.partiallyReceived}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Part GR
                </div>
              </div>
              <div className="bg-slate-50 rounded-md py-2 px-1">
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {poPipelineCounts.fullyReceivedOrInvoiced}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Invoiced
                </div>
              </div>
              <div className="bg-slate-50 rounded-md py-2 px-1">
                <div className="text-lg font-bold text-emerald-700 tabular-nums">
                  {poPipelineCounts.paid}
                </div>
                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                  Paid
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Operational Exceptions Queue */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Operational Action Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live exceptions requiring procurement, warehouse, or AP intervention
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setAlertTab('overdue')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap transition-colors ${
                  alertTab === 'overdue'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Overdue ({metrics.overduePOs.length})
              </button>
              <button
                type="button"
                onClick={() => setAlertTab('low-stock')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap transition-colors ${
                  alertTab === 'low-stock'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Low Stock ({metrics.lowStockMaterials.length})
              </button>
              <button
                type="button"
                onClick={() => setAlertTab('blocked')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap transition-colors ${
                  alertTab === 'blocked'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Blocked ({metrics.blockedInvoices.length})
              </button>
              <button
                type="button"
                onClick={() => setAlertTab('approvals')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap transition-colors ${
                  alertTab === 'approvals'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Approvals ({metrics.pendingApprovals.length})
              </button>
            </div>
          </div>

          <div className="mt-4 flex-1 overflow-x-auto">
            {alertTab === 'overdue' && (
              metrics.overduePOs.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  All open Purchase Orders are within their scheduled delivery window.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">PO Number</th>
                      <th className="py-2 pr-3">Supplier &amp; Material</th>
                      <th className="py-2 pr-3 text-right">Open Qty</th>
                      <th className="py-2 pr-3">Due Date</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {metrics.overduePOs.map((po) => {
                      const mat = getMaterial(po.materialId);
                      const rec = getPOReceivedQty(po.id, state.goodsReceipts);
                      const overdueDays = getDaysOverdue(po.deliveryDate);
                      return (
                        <tr key={po.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {po.poNumber}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="text-xs font-medium text-slate-900">
                              {mat?.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {getSupplierName(po.supplierId)}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                            {formatNumber(po.quantity - rec)} {mat?.unit}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <StatusLabel
                              label={`${overdueDays}d overdue (${po.deliveryDate})`}
                              tone="danger"
                              icon="alert"
                            />
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onNavigate('goods-receipt')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A6ED1] hover:underline"
                            >
                              Post GR <ArrowRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            )}

            {alertTab === 'low-stock' && (
              metrics.lowStockMaterials.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  All materials are currently stocked above their reorder thresholds.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">Material</th>
                      <th className="py-2 pr-3 text-right">Current Stock</th>
                      <th className="py-2 pr-3 text-right">Reorder Pt</th>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {metrics.lowStockMaterials.map((mat) => (
                      <tr key={mat.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3">
                          <div className="text-xs font-medium text-slate-900">
                            {mat.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {mat.code} · {getSupplierName(mat.preferredSupplierId)}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                          {formatNumber(mat.stockQty)} {mat.unit}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatNumber(mat.reorderPoint)} {mat.unit}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {mat.storageLocation}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onQuickReorder(mat.id, mat.preferredSupplierId)
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0A6ED1] hover:underline"
                          >
                            Reorder PO <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {alertTab === 'blocked' && (
              metrics.blockedInvoices.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No blocked invoices. All three-way matches are clear.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">Invoice / PO</th>
                      <th className="py-2 pr-3">Block Reason</th>
                      <th className="py-2 pr-3 text-right">Amount</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {metrics.blockedInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3">
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {inv.invoiceNumber} · {inv.poNumber}
                          </div>
                          <div className="text-xs text-slate-500">
                            {getSupplierName(inv.supplierId)}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusLabel
                            label={inv.blockReason}
                            tone="danger"
                            icon="lock"
                          />
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatINR(inv.totalAmount)}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onNavigate('invoices')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0A6ED1] hover:underline"
                          >
                            Resolve <ArrowRight className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            )}

            {alertTab === 'approvals' && (
              metrics.pendingApprovals.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No high-value Purchase Orders (&gt; ₹50,000) pending manager approval.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-3">PO Number</th>
                      <th className="py-2 pr-3">Supplier &amp; Material</th>
                      <th className="py-2 pr-3 text-right">Order Value</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {metrics.pendingApprovals.map((po) => {
                      const mat = getMaterial(po.materialId);
                      return (
                        <tr key={po.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {po.poNumber}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="text-xs font-medium text-slate-900">
                              {mat?.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {getSupplierName(po.supplierId)} · Req: {po.requestedBy}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-amber-700 tabular-nums whitespace-nowrap">
                            {formatINR(po.totalAmount)}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onNavigate('approvals')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A6ED1] hover:underline"
                            >
                              Review <ArrowRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            )}
          </div>
        </div>
      </section>

      {/* Supplier Performance Analysis */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Supplier Performance Analysis
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vendor reliability computed dynamically from Goods Receipt delivery timeliness and 3-way invoice match accuracy
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 inline-flex items-center gap-1">
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" /> Sort by:
            </span>
            <select
              aria-label="Sort supplier performance"
              value={perfSort}
              onChange={(e) => setPerfSort(e.target.value as PerfSortKey)}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#0A6ED1]"
            >
              <option value="reliability">Reliability Score</option>
              <option value="spend">Total PO Spend</option>
              <option value="ontime">On-Time Delivery %</option>
              <option value="accuracy">Invoice Accuracy %</option>
            </select>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Supplier</th>
                <th className="py-2.5 pr-4 text-right">Active POs</th>
                <th className="py-2.5 pr-4 text-right">Committed Spend</th>
                <th className="py-2.5 pr-4 text-right">On-Time Delivery</th>
                <th className="py-2.5 pr-4 text-right">3-Way Accuracy</th>
                <th className="py-2.5 pr-4 text-right">Exceptions</th>
                <th className="py-2.5 text-right">Reliability Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedSupplierPerf.map((row) => {
                const exceptions = row.overduePOCount + row.blockedInvoiceCount;
                const scoreTone =
                  row.reliabilityScore >= 85
                    ? 'text-emerald-700'
                    : row.reliabilityScore >= 65
                    ? 'text-amber-700'
                    : 'text-red-700';

                return (
                  <tr key={row.supplier.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900 text-sm">
                        {row.supplier.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{row.supplier.code}</span> ·{' '}
                        {row.supplier.category} · {row.supplier.city}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-700">
                      {row.totalPOs}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {formatINR(row.totalSpend)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                      {row.onTimeRate !== null ? (
                        <span
                          className={
                            row.onTimeRate >= 80
                              ? 'text-emerald-700 font-semibold'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {row.onTimeRate}% ({row.onTimeCount}/
                          {row.deliveredCount + row.overduePOCount})
                        </span>
                      ) : (
                        <span className="text-slate-400">No deliveries yet</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">
                      {row.invoiceAccuracyRate !== null ? (
                        <span
                          className={
                            row.invoiceAccuracyRate === 100
                              ? 'text-emerald-700 font-semibold'
                              : 'text-red-700 font-semibold'
                          }
                        >
                          {row.invoiceAccuracyRate}% ({row.cleanInvoiceCount}/
                          {row.invoiceCount})
                        </span>
                      ) : (
                        <span className="text-slate-400">No invoices</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right text-xs tabular-nums">
                      {exceptions === 0 ? (
                        <span className="text-slate-500">None</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          {row.overduePOCount > 0 ? `${row.overduePOCount} overdue` : ''}
                          {row.overduePOCount > 0 && row.blockedInvoiceCount > 0 ? ', ' : ''}
                          {row.blockedInvoiceCount > 0 ? `${row.blockedInvoiceCount} blocked` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-xs overflow-hidden">
                          <div
                            className={`h-full ${
                              row.reliabilityScore >= 85
                                ? 'bg-emerald-600'
                                : row.reliabilityScore >= 65
                                ? 'bg-amber-500'
                                : 'bg-red-600'
                            }`}
                            style={{ width: `${row.reliabilityScore}%` }}
                          />
                        </div>
                        <span className={`font-mono text-xs font-bold tabular-nums ${scoreTone}`}>
                          {row.reliabilityScore}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
