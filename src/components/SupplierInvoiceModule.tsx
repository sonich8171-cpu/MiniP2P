import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Eye,
  FileCheck2,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { InvoiceStatus, MiniP2PState, SupplierInvoice } from '../types/p2p';
import {
  evaluateThreeWayMatch,
  formatINR,
  formatNumber,
  getPOReceivedQty,
  todayISO,
} from '../utils/p2pEngine';
import { getInvoiceStatusTone, StatusLabel } from './StatusLabel';

interface SupplierInvoiceModuleProps {
  state: MiniP2PState;
  canOverride?: boolean;
  onCreateInvoice: (input: {
    poId: string;
    vendorInvoiceRef: string;
    billedQty: number;
    billedUnitPrice: number;
    invoiceDate: string;
  }) => SupplierInvoice | null;
  onRecheckMatch: (invoiceId: string) => void;
  onOverrideBlock: (invoiceId: string, overrideNote: string) => void;
  onPayInvoice: (invoiceId: string, paymentRef?: string) => void;
}

export function SupplierInvoiceModule({
  state,
  canOverride = true,
  onCreateInvoice,
  onRecheckMatch,
  onOverrideBlock,
  onPayInvoice,
}: SupplierInvoiceModuleProps) {
  const billablePOs = useMemo(
    () =>
      state.purchaseOrders.filter(
        (po) => po.status !== 'Pending Approval' && po.status !== 'Rejected'
      ),
    [state.purchaseOrders]
  );

  const [poId, setPoId] = useState<string>(billablePOs[0]?.id || '');
  const [vendorInvoiceRef, setVendorInvoiceRef] = useState<string>('');
  const [billedQty, setBilledQty] = useState<number>(0);
  const [billedUnitPrice, setBilledUnitPrice] = useState<number>(0);
  const [invoiceDate, setInvoiceDate] = useState<string>(todayISO());

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');

  const [inspectInvoice, setInspectInvoice] = useState<SupplierInvoice | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<SupplierInvoice | null>(null);
  const [overrideNote, setOverrideNote] = useState('');

  const selectedPO = useMemo(
    () => billablePOs.find((p) => p.id === poId) || billablePOs[0] || null,
    [billablePOs, poId]
  );

  useEffect(() => {
    if (selectedPO) {
      if (poId !== selectedPO.id) setPoId(selectedPO.id);
      const grQty = getPOReceivedQty(selectedPO.id, state.goodsReceipts);
      setBilledQty(grQty > 0 ? grQty : selectedPO.quantity);
      setBilledUnitPrice(selectedPO.unitPrice);
    }
  }, [selectedPO?.id]);

  const liveMatch = useMemo(() => {
    if (!selectedPO) return null;
    return evaluateThreeWayMatch(
      selectedPO,
      state.goodsReceipts,
      Number(billedQty) || 0,
      Number(billedUnitPrice) || 0
    );
  }, [selectedPO, state.goodsReceipts, billedQty, billedUnitPrice]);

  const getSupplier = (id: string) => state.suppliers.find((s) => s.id === id);
  const getMaterial = (id: string) => state.materials.find((m) => m.id === id);
  const getPO = (id: string) => state.purchaseOrders.find((p) => p.id === id);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPO) return;
    const created = onCreateInvoice({
      poId: selectedPO.id,
      vendorInvoiceRef,
      billedQty: Number(billedQty),
      billedUnitPrice: Number(billedUnitPrice),
      invoiceDate,
    });
    if (created) {
      setVendorInvoiceRef('');
    }
  };

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const sup = getSupplier(inv.supplierId)?.name.toLowerCase() || '';
      const mat = getMaterial(inv.materialId)?.name.toLowerCase() || '';
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.vendorInvoiceRef.toLowerCase().includes(q) ||
        inv.poNumber.toLowerCase().includes(q) ||
        sup.includes(q) ||
        mat.includes(q)
      );
    });
  }, [state.invoices, searchQuery, statusFilter, state.suppliers, state.materials]);

  const counts = useMemo(() => {
    return {
      ALL: state.invoices.length,
      Matched: state.invoices.filter((i) => i.status === 'Matched').length,
      Blocked: state.invoices.filter((i) => i.status === 'Blocked').length,
      Paid: state.invoices.filter((i) => i.status === 'Paid').length,
    };
  }, [state.invoices]);

  return (
    <div className="space-y-6">
      {/* Create Invoice & Three-Way Matching Workbench */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Verify Supplier Invoice — Three-Way Match (MIRO)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically cross-checks Purchase Order, Goods Receipt, and Vendor Invoice quantities and unit pricing before clearing payment
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="inv-po" className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Purchase Order
                </label>
                <select
                  id="inv-po"
                  value={selectedPO?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPoId(nextId);
                    const po = billablePOs.find((p) => p.id === nextId);
                    if (po) {
                      const gr = getPOReceivedQty(po.id, state.goodsReceipts);
                      setBilledQty(gr > 0 ? gr : po.quantity);
                      setBilledUnitPrice(po.unitPrice);
                    }
                  }}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                >
                  {billablePOs.map((po) => {
                    const mat = getMaterial(po.materialId);
                    const sup = getSupplier(po.supplierId);
                    const gr = getPOReceivedQty(po.id, state.goodsReceipts);
                    return (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} — {sup?.name} | {mat?.name} (PO: {po.quantity}, GR: {gr})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="inv-ref" className="block text-xs font-medium text-slate-700 mb-1">
                  Vendor Invoice Ref #
                </label>
                <input
                  id="inv-ref"
                  type="text"
                  value={vendorInvoiceRef}
                  onChange={(e) => setVendorInvoiceRef(e.target.value)}
                  placeholder="e.g. BAF/26-27/1402"
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="inv-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Invoice Date
                </label>
                <input
                  id="inv-date"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="inv-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  Billed Quantity ({selectedPO ? getMaterial(selectedPO.materialId)?.unit : 'units'})
                </label>
                <input
                  id="inv-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={billedQty}
                  onChange={(e) => setBilledQty(Number(e.target.value))}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="inv-price" className="block text-xs font-medium text-slate-700 mb-1">
                  Billed Unit Price (INR ₹)
                </label>
                <input
                  id="inv-price"
                  type="number"
                  min={1}
                  step="0.01"
                  value={billedUnitPrice}
                  onChange={(e) => setBilledUnitPrice(Number(e.target.value))}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                Post &amp; Run Three-Way Match
              </button>
            </div>
          </div>

          {/* Live 3-Way Match Matrix Preview */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-slate-800">
                  Live Three-Way Match Preview
                </h3>
                {liveMatch && (
                  <StatusLabel
                    label={liveMatch.isMatched ? 'Matched' : `Blocked: ${liveMatch.blockReason}`}
                    tone={liveMatch.isMatched ? 'success' : 'danger'}
                    icon={liveMatch.isMatched ? 'check' : 'lock'}
                  />
                )}
              </div>

              {liveMatch && (
                <table className="w-full text-xs mt-3 border-collapse">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-200">
                      <th className="py-1.5 text-left font-medium">Document</th>
                      <th className="py-1.5 text-right font-medium">Quantity</th>
                      <th className="py-1.5 text-right font-medium">Unit Price</th>
                      <th className="py-1.5 text-right font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    <tr>
                      <td className="py-2 font-sans font-medium text-slate-700">1. Purchase Order</td>
                      <td className="py-2 text-right text-slate-900">{formatNumber(liveMatch.poQty)}</td>
                      <td className="py-2 text-right text-slate-900">{formatINR(liveMatch.poUnitPrice)}</td>
                      <td className="py-2 text-right text-slate-900">{formatINR(liveMatch.poTotal)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans font-medium text-slate-700">2. Goods Receipt</td>
                      <td
                        className={`py-2 text-right font-semibold ${
                          liveMatch.hasGoodsReceipt ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatNumber(liveMatch.grQty)}
                      </td>
                      <td className="py-2 text-right text-slate-400">—</td>
                      <td className="py-2 text-right text-slate-600">
                        {formatINR(liveMatch.grQty * liveMatch.poUnitPrice)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 font-sans font-medium text-slate-700">3. Vendor Invoice</td>
                      <td
                        className={`py-2 text-right font-semibold ${
                          liveMatch.qtyMatched ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatNumber(liveMatch.billedQty)}
                      </td>
                      <td
                        className={`py-2 text-right font-semibold ${
                          liveMatch.priceMatched ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatINR(liveMatch.billedUnitPrice)}
                      </td>
                      <td className="py-2 text-right font-bold text-slate-900">
                        {formatINR(liveMatch.invoiceTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            {liveMatch && (
              <div className="mt-4 pt-3 border-t border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Quantity Match (Inv = GR):</span>
                  <span className={liveMatch.qtyMatched ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                    {liveMatch.qtyMatched
                      ? 'Pass'
                      : !liveMatch.hasGoodsReceipt
                      ? 'Fail (No Goods Receipt)'
                      : `Variance (${liveMatch.qtyVariance > 0 ? '+' : ''}${liveMatch.qtyVariance})`}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Price Match (Inv = PO):</span>
                  <span className={liveMatch.priceMatched ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                    {liveMatch.priceMatched
                      ? 'Pass'
                      : `Variance (${liveMatch.priceVariancePerUnit > 0 ? '+' : ''}${formatINR(liveMatch.priceVariancePerUnit)}/unit)`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </form>
      </section>

      {/* Invoice Ledger */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Supplier Invoices &amp; Payments ({filteredInvoices.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Resolve variance blocks via Goods Receipt reconciliation or Manager Override, then release Matched payments
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search invoice #, PO #, vendor..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['ALL', 'Blocked', 'Matched', 'Paid'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st} ({counts[st]})
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-3">Invoice #</th>
                <th className="py-2.5 pr-3">PO # &amp; Supplier</th>
                <th className="py-2.5 pr-3 text-right">Billed Qty</th>
                <th className="py-2.5 pr-3 text-right">Billed Rate</th>
                <th className="py-2.5 pr-3 text-right">Invoice Total</th>
                <th className="py-2.5 pr-3">3-Way Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredInvoices.map((inv) => {
                const sup = getSupplier(inv.supplierId);
                const mat = getMaterial(inv.materialId);
                const tone = getInvoiceStatusTone(inv.status);

                return (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 align-top whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {inv.invoiceNumber}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {inv.vendorInvoiceRef}
                      </div>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <div className="text-xs font-medium text-slate-900">
                        <span className="font-mono text-[#0A6ED1]">{inv.poNumber}</span> ·{' '}
                        {mat?.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {sup?.name} · Due {inv.dueDate}
                      </div>
                    </td>
                    <td className="py-3 pr-3 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                      {formatNumber(inv.billedQty)} {mat?.unit}
                    </td>
                    <td className="py-3 pr-3 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                      {formatINR(inv.billedUnitPrice)}
                    </td>
                    <td className="py-3 pr-3 align-top text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900">
                      {formatINR(inv.totalAmount)}
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <StatusLabel
                        label={
                          inv.status === 'Blocked'
                            ? `Blocked: ${inv.blockReason}`
                            : inv.status
                        }
                        tone={tone.tone}
                        icon={tone.icon}
                      />
                      {inv.paymentRef && (
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {inv.paymentRef} ({inv.paymentDate})
                        </div>
                      )}
                    </td>
                    <td className="py-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectInvoice(inv)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                          title="Inspect 3-Way Match"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          Match
                        </button>

                        {inv.status === 'Blocked' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onRecheckMatch(inv.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0A6ED1] border border-sky-200 bg-sky-50/50 rounded-md hover:bg-sky-50"
                            >
                              <RefreshCw className="w-3 h-3" aria-hidden="true" />
                              Re-Match
                            </button>
                            {canOverride && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOverrideTarget(inv);
                                  setOverrideNote('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200 bg-amber-50/60 rounded-md hover:bg-amber-50"
                              >
                                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                                Release
                              </button>
                            )}
                          </>
                        )}

                        {inv.status === 'Matched' && (
                          <button
                            type="button"
                            onClick={() => onPayInvoice(inv.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                          >
                            <CreditCard className="w-3 h-3" aria-hidden="true" />
                            Pay Invoice
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3-Way Match Detail Modal */}
      {inspectInvoice && (() => {
        const po = getPO(inspectInvoice.poId);
        const match = po
          ? evaluateThreeWayMatch(
              po,
              state.goodsReceipts,
              inspectInvoice.billedQty,
              inspectInvoice.billedUnitPrice
            )
          : null;
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Three-Way Match Details for ${inspectInvoice.invoiceNumber}`}
          >
            <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
              <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold font-mono text-slate-900">
                    {inspectInvoice.invoiceNumber} — Three-Way Verification
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {getSupplier(inspectInvoice.supplierId)?.name} · PO {inspectInvoice.poNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectInvoice(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {match && (
                <div className="mt-4">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200">
                        <th className="py-2 text-left">Source</th>
                        <th className="py-2 text-right">Quantity</th>
                        <th className="py-2 text-right">Unit Price</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      <tr>
                        <td className="py-2.5 font-sans font-medium text-slate-700">Purchase Order</td>
                        <td className="py-2.5 text-right">{formatNumber(match.poQty)}</td>
                        <td className="py-2.5 text-right">{formatINR(match.poUnitPrice)}</td>
                        <td className="py-2.5 text-right">{formatINR(match.poTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 font-sans font-medium text-slate-700">Goods Receipt</td>
                        <td className="py-2.5 text-right">{formatNumber(match.grQty)}</td>
                        <td className="py-2.5 text-right text-slate-400">—</td>
                        <td className="py-2.5 text-right">{formatINR(match.grQty * match.poUnitPrice)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 font-sans font-medium text-slate-700">Supplier Invoice</td>
                        <td className="py-2.5 text-right font-semibold">{formatNumber(match.billedQty)}</td>
                        <td className="py-2.5 text-right font-semibold">{formatINR(match.billedUnitPrice)}</td>
                        <td className="py-2.5 text-right font-bold">{formatINR(match.invoiceTotal)}</td>
                      </tr>
                    </tbody>
                  </table>

                  {inspectInvoice.matchNotes && (
                    <p className="mt-4 p-3 bg-slate-50 rounded-md text-xs text-slate-700">
                      {inspectInvoice.matchNotes}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectInvoice(null)}
                  className="px-4 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Manager Override Modal for Blocked Invoices */}
      {overrideTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Release Block for ${overrideTarget.invoiceNumber}`}
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Release Payment Block — {overrideTarget.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Current block reason: <span className="font-semibold text-red-700">{overrideTarget.blockReason}</span>. Enter an audit justification (e.g., vendor credit note received or approved rate amendment) to clear this invoice for payment.
            </p>
            <textarea
              rows={3}
              value={overrideNote}
              onChange={(e) => setOverrideNote(e.target.value)}
              placeholder="Audit justification for variance release..."
              className="mt-3 w-full border border-slate-200 rounded-md p-2.5 text-xs text-slate-900 focus:outline-none focus:border-[#0A6ED1]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onOverrideBlock(overrideTarget.id, overrideNote);
                  setOverrideTarget(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Approve &amp; Clear Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
