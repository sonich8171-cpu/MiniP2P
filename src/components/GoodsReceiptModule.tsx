import { FormEvent, useEffect, useMemo, useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import { MiniP2PState } from '../types/p2p';
import { formatNumber, getPOReceivedQty, todayISO } from '../utils/p2pEngine';
import { StatusLabel } from './StatusLabel';

interface GoodsReceiptModuleProps {
  state: MiniP2PState;
  onRecordGoodsReceipt: (input: {
    poId: string;
    receivedQty: number;
    receiptDate: string;
    storageLocation: string;
    deliveryNote: string;
    inspectionStatus: 'Accepted' | 'Accepted with Minor Note';
    receivedBy: string;
  }) => boolean;
}

export function GoodsReceiptModule({
  state,
  onRecordGoodsReceipt,
}: GoodsReceiptModuleProps) {
  const eligiblePOs = useMemo(
    () =>
      state.purchaseOrders.filter(
        (po) => po.status === 'Approved' || po.status === 'Partially Received'
      ),
    [state.purchaseOrders]
  );

  const [poId, setPoId] = useState<string>(eligiblePOs[0]?.id || '');
  const [receivedQty, setReceivedQty] = useState<number>(0);
  const [receiptDate, setReceiptDate] = useState<string>(todayISO());
  const [storageLocation, setStorageLocation] = useState<string>('SLOC-RM01');
  const [deliveryNote, setDeliveryNote] = useState<string>('');
  const [inspectionStatus, setInspectionStatus] = useState<
    'Accepted' | 'Accepted with Minor Note'
  >('Accepted');
  const [receivedBy, setReceivedBy] = useState<string>('M. Joshi (Stores)');

  const [searchQuery, setSearchQuery] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('ALL');

  const selectedPO = useMemo(
    () => eligiblePOs.find((p) => p.id === poId) || eligiblePOs[0] || null,
    [eligiblePOs, poId]
  );

  useEffect(() => {
    if (selectedPO) {
      if (poId !== selectedPO.id) {
        setPoId(selectedPO.id);
      }
      const already = getPOReceivedQty(selectedPO.id, state.goodsReceipts);
      const remaining = Math.max(0, selectedPO.quantity - already);
      setReceivedQty(remaining);
      const mat = state.materials.find((m) => m.id === selectedPO.materialId);
      if (mat) {
        setStorageLocation(mat.storageLocation);
      }
    } else {
      setPoId('');
      setReceivedQty(0);
    }
  }, [selectedPO, poId, state.goodsReceipts, state.materials]);

  const getSupplier = (id: string) => state.suppliers.find((s) => s.id === id);
  const getMaterial = (id: string) => state.materials.find((m) => m.id === id);

  const selectedMaterial = selectedPO ? getMaterial(selectedPO.materialId) : null;
  const alreadyReceived = selectedPO
    ? getPOReceivedQty(selectedPO.id, state.goodsReceipts)
    : 0;
  const remainingQty = selectedPO ? Math.max(0, selectedPO.quantity - alreadyReceived) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPO) return;
    const ok = onRecordGoodsReceipt({
      poId: selectedPO.id,
      receivedQty: Number(receivedQty),
      receiptDate,
      storageLocation,
      deliveryNote,
      inspectionStatus,
      receivedBy,
    });
    if (ok) {
      setDeliveryNote('');
    }
  };

  const filteredGRs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.goodsReceipts.filter((gr) => {
      if (supplierFilter !== 'ALL' && gr.supplierId !== supplierFilter) return false;
      if (!q) return true;
      const sup = getSupplier(gr.supplierId)?.name.toLowerCase() || '';
      const mat = getMaterial(gr.materialId)?.name.toLowerCase() || '';
      return (
        gr.grNumber.toLowerCase().includes(q) ||
        gr.poNumber.toLowerCase().includes(q) ||
        gr.deliveryNote.toLowerCase().includes(q) ||
        sup.includes(q) ||
        mat.includes(q)
      );
    });
  }, [state.goodsReceipts, searchQuery, supplierFilter, state.suppliers, state.materials]);

  return (
    <div className="space-y-6">
      {/* Post Goods Receipt Panel */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Post Goods Receipt (MIGO)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Record inbound deliveries against approved Purchase Orders to automatically update warehouse stock
          </p>
        </div>

        {eligiblePOs.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No Approved or Partially Received Purchase Orders are awaiting delivery.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label htmlFor="gr-po" className="block text-xs font-medium text-slate-700 mb-1">
                  Eligible Purchase Order
                </label>
                <select
                  id="gr-po"
                  value={selectedPO?.id || ''}
                  onChange={(e) => setPoId(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                >
                  {eligiblePOs.map((po) => {
                    const mat = getMaterial(po.materialId);
                    const sup = getSupplier(po.supplierId);
                    const rec = getPOReceivedQty(po.id, state.goodsReceipts);
                    const rem = po.quantity - rec;
                    return (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} — {mat?.name} ({sup?.name}) | Open: {rem} of {po.quantity}{' '}
                        {mat?.unit}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label htmlFor="gr-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt Date
                </label>
                <input
                  id="gr-date"
                  type="date"
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="gr-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity Received ({selectedMaterial?.unit}) — Max {remainingQty}
                </label>
                <input
                  id="gr-qty"
                  type="number"
                  min={1}
                  max={remainingQty}
                  step={1}
                  value={receivedQty}
                  onChange={(e) => setReceivedQty(Number(e.target.value))}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="gr-sloc" className="block text-xs font-medium text-slate-700 mb-1">
                  Storage Location
                </label>
                <input
                  id="gr-sloc"
                  type="text"
                  value={storageLocation}
                  onChange={(e) => setStorageLocation(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="gr-dn" className="block text-xs font-medium text-slate-700 mb-1">
                  Vendor Delivery Note / Challan #
                </label>
                <input
                  id="gr-dn"
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="e.g. DC-BAF-9104"
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="gr-inspect" className="block text-xs font-medium text-slate-700 mb-1">
                  Incoming Quality Inspection
                </label>
                <select
                  id="gr-inspect"
                  value={inspectionStatus}
                  onChange={(e) =>
                    setInspectionStatus(
                      e.target.value as 'Accepted' | 'Accepted with Minor Note'
                    )
                  }
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                >
                  <option value="Accepted">Accepted — Unrestricted Use</option>
                  <option value="Accepted with Minor Note">
                    Accepted with Minor Note
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="gr-by" className="block text-xs font-medium text-slate-700 mb-1">
                  Received By
                </label>
                <input
                  id="gr-by"
                  type="text"
                  value={receivedBy}
                  onChange={(e) => setReceivedBy(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            </div>

            {selectedPO && selectedMaterial && (
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-600 space-y-0.5">
                  <div>
                    <span className="font-medium text-slate-800">Inventory Impact:</span>{' '}
                    {selectedMaterial.name} stock will increase from{' '}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumber(selectedMaterial.stockQty)}
                    </span>{' '}
                    to{' '}
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatNumber(selectedMaterial.stockQty + (Number(receivedQty) || 0))}{' '}
                      {selectedMaterial.unit}
                    </span>
                    .
                  </div>
                  <div>
                    PO Status after posting:{' '}
                    <span className="font-semibold text-slate-800">
                      {alreadyReceived + (Number(receivedQty) || 0) >= selectedPO.quantity
                        ? 'Fully Received'
                        : 'Partially Received'}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap"
                >
                  <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Post Goods Receipt
                </button>
              </div>
            )}
          </form>
        )}
      </section>

      {/* Goods Receipt Ledger */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Goods Receipt Ledger ({filteredGRs.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Warehouse material movement log linked to Purchase Orders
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
                placeholder="Search GR #, PO #, challan..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <select
              aria-label="Filter goods receipts by supplier"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#0A6ED1]"
            >
              <option value="ALL">All Suppliers</option>
              {state.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-3">GR #</th>
                <th className="py-2.5 pr-3">PO Reference</th>
                <th className="py-2.5 pr-3">Material &amp; Supplier</th>
                <th className="py-2.5 pr-3 text-right">Qty Received</th>
                <th className="py-2.5 pr-3">Storage Loc</th>
                <th className="py-2.5 pr-3">Delivery Note</th>
                <th className="py-2.5 pr-3">Receipt Date</th>
                <th className="py-2.5">Inspection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredGRs.map((gr) => {
                const mat = getMaterial(gr.materialId);
                const sup = getSupplier(gr.supplierId);
                return (
                  <tr key={gr.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {gr.grNumber}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#0A6ED1] font-medium whitespace-nowrap">
                      {gr.poNumber}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-medium text-slate-900">
                        {mat?.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {sup?.name} · {gr.receivedBy}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      +{formatNumber(gr.receivedQty)} {mat?.unit}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {gr.storageLocation}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {gr.deliveryNote}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {gr.receiptDate}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <StatusLabel
                        label={gr.inspectionStatus}
                        tone={gr.inspectionStatus === 'Accepted' ? 'success' : 'warning'}
                        icon={gr.inspectionStatus === 'Accepted' ? 'check' : 'alert'}
                      />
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
