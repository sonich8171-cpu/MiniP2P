import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, PackageMinus, Search } from 'lucide-react';
import { MiniP2PState } from '../types/p2p';
import { formatNumber, todayISO } from '../utils/p2pEngine';
import { StatusLabel } from './StatusLabel';

interface GoodsIssueModuleProps {
  state: MiniP2PState;
  onRecordGoodsIssue: (input: {
    materialId: string;
    quantity: number;
    issueDate: string;
    productionOrder: string;
    costCenter: string;
    issuedTo: string;
    notes?: string;
  }) => boolean;
}

const COST_CENTERS = [
  'CC-110 Stamping',
  'CC-210 CNC Assembly',
  'CC-220 Hydraulics',
  'CC-230 Electrical',
  'CC-310 Final Packing',
];

export function GoodsIssueModule({
  state,
  onRecordGoodsIssue,
}: GoodsIssueModuleProps) {
  const [materialId, setMaterialId] = useState<string>(state.materials[0]?.id || '');
  const [quantity, setQuantity] = useState<number>(10);
  const [issueDate, setIssueDate] = useState<string>(todayISO());
  const [productionOrder, setProductionOrder] = useState<string>('WO-2026-425');
  const [costCenter, setCostCenter] = useState<string>(COST_CENTERS[0]);
  const [issuedTo, setIssuedTo] = useState<string>('Line A — CNC Cell 1');
  const [notes, setNotes] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState('');
  const [costCenterFilter, setCostCenterFilter] = useState('ALL');

  const selectedMaterial = useMemo(
    () => state.materials.find((m) => m.id === materialId) || state.materials[0] || null,
    [state.materials, materialId]
  );

  useEffect(() => {
    if (selectedMaterial && selectedMaterial.id !== materialId) {
      setMaterialId(selectedMaterial.id);
    }
  }, [selectedMaterial, materialId]);

  const remainingAfterIssue = selectedMaterial
    ? selectedMaterial.stockQty - (Number(quantity) || 0)
    : 0;
  const willTriggerLowStock = selectedMaterial
    ? remainingAfterIssue <= selectedMaterial.reorderPoint
    : false;
  const exceedsStock = selectedMaterial
    ? (Number(quantity) || 0) > selectedMaterial.stockQty
    : true;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMaterial) return;
    const ok = onRecordGoodsIssue({
      materialId: selectedMaterial.id,
      quantity: Number(quantity),
      issueDate,
      productionOrder,
      costCenter,
      issuedTo,
      notes,
    });
    if (ok) {
      setNotes('');
      setQuantity(10);
    }
  };

  const getMaterial = (id: string) => state.materials.find((m) => m.id === id);

  const filteredGIs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.goodsIssues.filter((gi) => {
      if (costCenterFilter !== 'ALL' && gi.costCenter !== costCenterFilter) return false;
      if (!q) return true;
      const mat = getMaterial(gi.materialId)?.name.toLowerCase() || '';
      return (
        gi.giNumber.toLowerCase().includes(q) ||
        gi.productionOrder.toLowerCase().includes(q) ||
        gi.issuedTo.toLowerCase().includes(q) ||
        mat.includes(q)
      );
    });
  }, [state.goodsIssues, searchQuery, costCenterFilter, state.materials]);

  return (
    <div className="space-y-6">
      {/* Post Goods Issue Form */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Post Goods Issue to Production (MIGO 261)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Consume raw materials or components against manufacturing work orders and reduce warehouse inventory
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="gi-material" className="block text-xs font-medium text-slate-700 mb-1">
                Material to Issue
              </label>
              <select
                id="gi-material"
                value={selectedMaterial?.id || ''}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              >
                {state.materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} — {m.name} | Available: {formatNumber(m.stockQty)} {m.unit} (Reorder:{' '}
                    {formatNumber(m.reorderPoint)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gi-date" className="block text-xs font-medium text-slate-700 mb-1">
                Issue Date
              </label>
              <input
                id="gi-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div>
              <label htmlFor="gi-qty" className="block text-xs font-medium text-slate-700 mb-1">
                Issue Quantity ({selectedMaterial?.unit}) — Available:{' '}
                {selectedMaterial ? formatNumber(selectedMaterial.stockQty) : 0}
              </label>
              <input
                id="gi-qty"
                type="number"
                min={1}
                max={selectedMaterial?.stockQty || 1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div>
              <label htmlFor="gi-wo" className="block text-xs font-medium text-slate-700 mb-1">
                Production Work Order
              </label>
              <input
                id="gi-wo"
                type="text"
                value={productionOrder}
                onChange={(e) => setProductionOrder(e.target.value)}
                required
                placeholder="WO-2026-425"
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div>
              <label htmlFor="gi-cc" className="block text-xs font-medium text-slate-700 mb-1">
                Cost Center
              </label>
              <select
                id="gi-cc"
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              >
                {COST_CENTERS.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gi-line" className="block text-xs font-medium text-slate-700 mb-1">
                Production Line / Bay
              </label>
              <input
                id="gi-line"
                type="text"
                value={issuedTo}
                onChange={(e) => setIssuedTo(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="gi-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Issue Remarks
              </label>
              <input
                id="gi-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Shop floor batch or assembly reference"
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>
          </div>

          {selectedMaterial && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  Post-issue stock balance:{' '}
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      exceedsStock
                        ? 'text-red-700'
                        : willTriggerLowStock
                        ? 'text-amber-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {formatNumber(remainingAfterIssue)} {selectedMaterial.unit}
                  </span>{' '}
                  (Reorder point: {formatNumber(selectedMaterial.reorderPoint)}{' '}
                  {selectedMaterial.unit})
                </div>
                {exceedsStock ? (
                  <StatusLabel
                    label="Requested quantity exceeds available warehouse stock"
                    tone="danger"
                    icon="x"
                  />
                ) : willTriggerLowStock ? (
                  <StatusLabel
                    label="Low Stock Alert will trigger after this issue"
                    tone="warning"
                    icon="alert"
                  />
                ) : (
                  <StatusLabel
                    label="Sufficient inventory available"
                    tone="success"
                    icon="check"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={exceedsStock || quantity <= 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <PackageMinus className="w-3.5 h-3.5" aria-hidden="true" />
                Post Goods Issue
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Live Inventory Snapshot Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Current Warehouse Stock Levels
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {state.materials.map((m) => {
            const isLow = m.stockQty <= m.reorderPoint;
            return (
              <div
                key={m.id}
                className="p-3 border border-slate-200 rounded-md flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate" title={m.name}>
                    {m.name}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {m.code} · {m.storageLocation}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono text-sm font-bold tabular-nums ${
                      isLow ? 'text-amber-700' : 'text-slate-900'
                    }`}
                  >
                    {formatNumber(m.stockQty)} {m.unit}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isLow ? 'Low Stock' : 'Nominal'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Goods Issue Ledger */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Production Consumption Log ({filteredGIs.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Historical material issues to manufacturing work orders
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
                placeholder="Search GI #, work order, material..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <select
              aria-label="Filter goods issues by cost center"
              value={costCenterFilter}
              onChange={(e) => setCostCenterFilter(e.target.value)}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#0A6ED1]"
            >
              <option value="ALL">All Cost Centers</option>
              {COST_CENTERS.map((cc) => (
                <option key={cc} value={cc}>
                  {cc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-3">GI #</th>
                <th className="py-2.5 pr-3">Material</th>
                <th className="py-2.5 pr-3 text-right">Qty Issued</th>
                <th className="py-2.5 pr-3">Work Order</th>
                <th className="py-2.5 pr-3">Cost Center &amp; Line</th>
                <th className="py-2.5">Issue Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredGIs.map((gi) => {
                const mat = getMaterial(gi.materialId);
                return (
                  <tr key={gi.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {gi.giNumber}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-medium text-slate-900">
                        {mat?.name}
                      </div>
                      {gi.notes && (
                        <div className="text-xs text-slate-500">{gi.notes}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-0.5 text-amber-700">
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />-
                        {formatNumber(gi.quantity)} {mat?.unit}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#0A6ED1] font-medium whitespace-nowrap">
                      {gi.productionOrder}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-700">
                      <div>{gi.costCenter}</div>
                      <div className="text-slate-500">{gi.issuedTo}</div>
                    </td>
                    <td className="py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {gi.issueDate}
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
