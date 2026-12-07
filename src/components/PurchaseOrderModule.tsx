import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FilePlus2,
  Search,
  X,
} from 'lucide-react';
import { APPROVAL_THRESHOLD_INR } from '../data/seedData';
import { MiniP2PState, ModuleId, POStatus, PurchaseOrder } from '../types/p2p';
import {
  addDaysISO,
  formatINR,
  formatNumber,
  getDaysOverdue,
  getPOReceivedQty,
  isPOOverdue,
  todayISO,
} from '../utils/p2pEngine';
import { getInvoiceStatusTone, getPOStatusTone, StatusLabel } from './StatusLabel';

interface PurchaseOrderModuleProps {
  state: MiniP2PState;
  prefillCreate?: { materialId: string; supplierId: string } | null;
  openCreateModalSignal: number;
  onClearPrefill: () => void;
  onCreatePO: (input: {
    supplierId: string;
    materialId: string;
    quantity: number;
    unitPrice: number;
    deliveryDate: string;
    requestedBy: string;
    costCenter: string;
    notes?: string;
  }) => PurchaseOrder | null;
  onNavigate: (module: ModuleId) => void;
}

const COST_CENTERS = [
  'CC-110 Stamping',
  'CC-210 CNC Assembly',
  'CC-220 Hydraulics',
  'CC-230 Electrical',
  'CC-310 Final Packing',
];

export function PurchaseOrderModule({
  state,
  prefillCreate,
  openCreateModalSignal,
  onClearPrefill,
  onCreatePO,
  onNavigate,
}: PurchaseOrderModuleProps) {
  const activeSuppliers = useMemo(
    () => state.suppliers.filter((s) => s.status === 'Active'),
    [state.suppliers]
  );

  const [showForm, setShowForm] = useState(false);
  const [supplierId, setSupplierId] = useState(activeSuppliers[0]?.id || '');
  const [materialId, setMaterialId] = useState(state.materials[0]?.id || '');
  const [quantity, setQuantity] = useState<number>(100);
  const [unitPrice, setUnitPrice] = useState<number>(state.materials[0]?.standardPrice || 100);
  const [deliveryDate, setDeliveryDate] = useState<string>(addDaysISO(todayISO(), 7));
  const [requestedBy, setRequestedBy] = useState<string>('A. Deshmukh');
  const [costCenter, setCostCenter] = useState<string>(COST_CENTERS[0]);
  const [notes, setNotes] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | POStatus>('ALL');
  const [supplierFilter, setSupplierFilter] = useState<string>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);

  // Open form when prefilled from Dashboard Low Stock Reorder or Top Bar CTA
  useEffect(() => {
    if (prefillCreate) {
      const mat = state.materials.find((m) => m.id === prefillCreate.materialId);
      setMaterialId(prefillCreate.materialId);
      setSupplierId(prefillCreate.supplierId || activeSuppliers[0]?.id || '');
      if (mat) {
        setUnitPrice(mat.standardPrice);
        const suggestedQty = Math.max(mat.reorderPoint * 2 - mat.stockQty, 50);
        setQuantity(suggestedQty);
      }
      setShowForm(true);
      onClearPrefill();
    }
  }, [prefillCreate, state.materials, activeSuppliers, onClearPrefill]);

  useEffect(() => {
    if (openCreateModalSignal > 0) {
      setShowForm(true);
    }
  }, [openCreateModalSignal]);

  const handleMaterialChange = (newMatId: string) => {
    setMaterialId(newMatId);
    const mat = state.materials.find((m) => m.id === newMatId);
    if (mat) {
      setUnitPrice(mat.standardPrice);
      const preferredActive = activeSuppliers.find((s) => s.id === mat.preferredSupplierId);
      if (preferredActive) {
        setSupplierId(preferredActive.id);
      }
    }
  };

  const calculatedTotal = Math.round((Number(quantity) || 0) * (Number(unitPrice) || 0));
  const requiresApproval = calculatedTotal > APPROVAL_THRESHOLD_INR;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!supplierId || !materialId) return;
    const created = onCreatePO({
      supplierId,
      materialId,
      quantity: Number(quantity),
      unitPrice: Number(unitPrice),
      deliveryDate,
      requestedBy,
      costCenter,
      notes,
    });
    if (created) {
      setNotes('');
      setShowForm(false);
    }
  };

  const getSupplier = (id: string) => state.suppliers.find((s) => s.id === id);
  const getMaterial = (id: string) => state.materials.find((m) => m.id === id);

  const filteredPOs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.purchaseOrders.filter((po) => {
      if (statusFilter !== 'ALL' && po.status !== statusFilter) return false;
      if (supplierFilter !== 'ALL' && po.supplierId !== supplierFilter) return false;
      if (overdueOnly && !isPOOverdue(po, state.goodsReceipts)) return false;
      if (!q) return true;
      const sup = getSupplier(po.supplierId)?.name.toLowerCase() || '';
      const mat = getMaterial(po.materialId)?.name.toLowerCase() || '';
      return (
        po.poNumber.toLowerCase().includes(q) ||
        sup.includes(q) ||
        mat.includes(q) ||
        po.costCenter.toLowerCase().includes(q) ||
        po.requestedBy.toLowerCase().includes(q)
      );
    });
  }, [state.purchaseOrders, state.goodsReceipts, searchQuery, statusFilter, supplierFilter, overdueOnly, state.suppliers, state.materials]);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: state.purchaseOrders.length };
    for (const po of state.purchaseOrders) {
      map[po.status] = (map[po.status] || 0) + 1;
    }
    return map;
  }, [state.purchaseOrders]);

  const selectedMat = getMaterial(materialId);

  return (
    <div className="space-y-6">
      {/* Create PO Form Panel */}
      {showForm && (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Create Purchase Order (ME21N)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Orders exceeding {formatINR(APPROVAL_THRESHOLD_INR)} automatically route to Manager Approval before Goods Receipt
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Close purchase order form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="po-material" className="block text-xs font-medium text-slate-700 mb-1">
                  Material
                </label>
                <select
                  id="po-material"
                  value={materialId}
                  onChange={(e) => handleMaterialChange(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                >
                  {state.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.name} ({m.stockQty} {m.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="po-supplier" className="block text-xs font-medium text-slate-700 mb-1">
                  Supplier
                </label>
                <select
                  id="po-supplier"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                >
                  {activeSuppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.paymentTerms})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="po-delivery" className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Delivery Date
                </label>
                <input
                  id="po-delivery"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="po-qty" className="block text-xs font-medium text-slate-700 mb-1">
                  Order Quantity ({selectedMat?.unit || 'units'})
                </label>
                <input
                  id="po-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="po-price" className="block text-xs font-medium text-slate-700 mb-1">
                  Unit Price (INR ₹)
                </label>
                <input
                  id="po-price"
                  type="number"
                  min={1}
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Math.max(0.01, Number(e.target.value)))}
                  required
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div>
                <label htmlFor="po-costcenter" className="block text-xs font-medium text-slate-700 mb-1">
                  Cost Center
                </label>
                <select
                  id="po-costcenter"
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
                <label htmlFor="po-requester" className="block text-xs font-medium text-slate-700 mb-1">
                  Requisitioner
                </label>
                <input
                  id="po-requester"
                  type="text"
                  value={requestedBy}
                  onChange={(e) => setRequestedBy(e.target.value)}
                  required
                  placeholder="Buyer name"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="po-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Order Notes / Specification
                </label>
                <input
                  id="po-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Batch specifications, packaging instructions, or work order reference"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-xs text-slate-500">Order Net Value: </span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {formatINR(calculatedTotal)}
                  </span>
                </div>
                {requiresApproval ? (
                  <StatusLabel
                    label="Exceeds ₹50,000 — Manager Approval Required"
                    tone="warning"
                    icon="alert"
                  />
                ) : (
                  <StatusLabel
                    label="Within ₹50,000 — Auto-Approved on Creation"
                    tone="success"
                    icon="check"
                  />
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap"
                >
                  Submit Purchase Order
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* PO Toolbar & List */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Purchase Orders ({filteredPOs.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track vendor orders from creation through manager release, goods receipt, and settlement
            </p>
          </div>

          {!showForm && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              Create Purchase Order
            </button>
          )}
        </div>

        {/* Search & Filters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PO #, supplier, material, buyer..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <select
              aria-label="Filter by supplier"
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

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-2.5 py-1.5 border border-slate-200 rounded-md cursor-pointer select-none hover:bg-slate-50">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="accent-[#0A6ED1]"
              />
              <span>Overdue Only</span>
            </label>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="mt-3 flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {(
            [
              'ALL',
              'Pending Approval',
              'Approved',
              'Partially Received',
              'Fully Received',
              'Invoiced',
              'Paid',
              'Rejected',
            ] as const
          ).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status === 'ALL' ? 'All' : status} ({statusCounts[status] || 0})
            </button>
          ))}
        </div>

        {/* PO Table */}
        <div className="mt-4 overflow-x-auto">
          {filteredPOs.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-md">
              <p className="text-sm text-slate-600">
                No Purchase Orders match your active search or filter criteria.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setSupplierFilter('ALL');
                  setOverdueOnly(false);
                }}
                className="mt-2 text-xs font-medium text-[#0A6ED1] hover:underline"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">PO #</th>
                  <th className="py-2.5 pr-3">Supplier &amp; Material</th>
                  <th className="py-2.5 pr-3 text-right">Qty (Rec / Ord)</th>
                  <th className="py-2.5 pr-3 text-right">Unit Price</th>
                  <th className="py-2.5 pr-3 text-right">Total Value</th>
                  <th className="py-2.5 pr-3">Delivery Date</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPOs.map((po) => {
                  const sup = getSupplier(po.supplierId);
                  const mat = getMaterial(po.materialId);
                  const receivedQty = getPOReceivedQty(po.id, state.goodsReceipts);
                  const overdue = isPOOverdue(po, state.goodsReceipts);
                  const toneMeta = getPOStatusTone(po.status);

                  return (
                    <tr key={po.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 align-top whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {po.poNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {po.orderDate}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top">
                        <div className="text-xs font-medium text-slate-900">
                          {mat?.name || 'Unknown Material'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {sup?.name} · {po.costCenter}
                        </div>
                      </td>
                      <td className="py-3 pr-3 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                        {formatNumber(receivedQty)} / {formatNumber(po.quantity)} {mat?.unit}
                      </td>
                      <td className="py-3 pr-3 align-top text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-600">
                        {formatINR(po.unitPrice)}
                      </td>
                      <td className="py-3 pr-3 align-top text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900">
                        {formatINR(po.totalAmount)}
                      </td>
                      <td className="py-3 pr-3 align-top whitespace-nowrap">
                        <div className="font-mono text-xs tabular-nums text-slate-700">
                          {po.deliveryDate}
                        </div>
                        {overdue && (
                          <div className="text-[11px] font-semibold text-red-700 inline-flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            {getDaysOverdue(po.deliveryDate)}d overdue
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 align-top whitespace-nowrap">
                        <StatusLabel
                          label={po.status}
                          tone={toneMeta.tone}
                          icon={toneMeta.icon}
                        />
                        {po.requiresApproval && po.status === 'Pending Approval' && (
                          <div className="text-[11px] text-amber-700 mt-0.5">
                            &gt; ₹50k rule
                          </div>
                        )}
                      </td>
                      <td className="py-3 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedPO(po)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          Flow
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* PO Document Flow Inspection Modal */}
      {selectedPO && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Document Flow for ${selectedPO.poNumber}`}
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-mono">
                  {selectedPO.poNumber}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {getSupplier(selectedPO.supplierId)?.name} ·{' '}
                  {getMaterial(selectedPO.materialId)?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPO(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                aria-label="Close document flow modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-md">
              <div>
                <div className="text-slate-500">Order Qty</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatNumber(selectedPO.quantity)}{' '}
                  {getMaterial(selectedPO.materialId)?.unit}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Unit Price</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatINR(selectedPO.unitPrice)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Net Total</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {formatINR(selectedPO.totalAmount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Delivery Due</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {selectedPO.deliveryDate}
                </div>
              </div>
            </div>

            {selectedPO.notes && (
              <p className="mt-3 text-xs text-slate-600">
                <span className="font-medium text-slate-800">Notes:</span> {selectedPO.notes}
              </p>
            )}

            {/* Approval Step */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-800">
                1. Release &amp; Approval
              </h4>
              <div className="mt-1.5 text-xs text-slate-600">
                {selectedPO.requiresApproval ? (
                  selectedPO.approvedBy ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {selectedPO.status === 'Rejected' ? 'Rejected' : 'Released'} by{' '}
                      {selectedPO.approvedBy} on {selectedPO.approvalDate}
                      {selectedPO.approvalNotes ? ` — "${selectedPO.approvalNotes}"` : ''}
                    </span>
                  ) : (
                    <span className="text-amber-700 font-medium">
                      Pending Manager Release (order value exceeds ₹50,000).
                    </span>
                  )
                ) : (
                  <span>Auto-approved upon creation (within ₹50,000 limit).</span>
                )}
              </div>
            </div>

            {/* Linked Goods Receipts */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-800">
                2. Goods Receipts (Total Received:{' '}
                {formatNumber(getPOReceivedQty(selectedPO.id, state.goodsReceipts))} /{' '}
                {formatNumber(selectedPO.quantity)})
              </h4>
              {state.goodsReceipts.filter((g) => g.poId === selectedPO.id).length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">No goods receipts posted yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {state.goodsReceipts
                    .filter((g) => g.poId === selectedPO.id)
                    .map((gr) => (
                      <li
                        key={gr.id}
                        className="flex items-center justify-between py-1.5 px-2.5 bg-slate-50 rounded-sm"
                      >
                        <span className="font-mono font-medium text-slate-900">
                          {gr.grNumber} · {gr.receiptDate} · {gr.storageLocation}
                        </span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          +{formatNumber(gr.receivedQty)}{' '}
                          {getMaterial(selectedPO.materialId)?.unit}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            {/* Linked Invoices */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-800">
                3. Supplier Invoices &amp; Three-Way Match
              </h4>
              {state.invoices.filter((i) => i.poId === selectedPO.id).length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">No supplier invoices posted yet.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {state.invoices
                    .filter((i) => i.poId === selectedPO.id)
                    .map((inv) => {
                      const tone = getInvoiceStatusTone(inv.status);
                      return (
                        <li
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 px-2.5 bg-slate-50 rounded-sm"
                        >
                          <div>
                            <span className="font-mono font-semibold text-slate-900">
                              {inv.invoiceNumber}
                            </span>{' '}
                            <span className="text-slate-500">
                              ({inv.vendorInvoiceRef}) · {formatINR(inv.totalAmount)}
                            </span>
                            {inv.matchNotes && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {inv.matchNotes}
                              </div>
                            )}
                          </div>
                          <StatusLabel
                            label={
                              inv.status === 'Blocked'
                                ? `Blocked: ${inv.blockReason}`
                                : inv.status
                            }
                            tone={tone.tone}
                            icon={tone.icon}
                          />
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {selectedPO.status === 'Pending Approval' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPO(null);
                      onNavigate('approvals');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0]"
                  >
                    Go to Manager Approvals
                  </button>
                )}
                {(selectedPO.status === 'Approved' ||
                  selectedPO.status === 'Partially Received') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPO(null);
                      onNavigate('goods-receipt');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0]"
                  >
                    Post Goods Receipt
                  </button>
                )}
                {selectedPO.status !== 'Pending Approval' &&
                  selectedPO.status !== 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPO(null);
                        onNavigate('invoices');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                    >
                      Open Invoices
                    </button>
                  )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPO(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
