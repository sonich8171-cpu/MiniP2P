import { useMemo, useState } from 'react';
import { Check, Lock, Search, ShieldCheck, X } from 'lucide-react';
import { APPROVAL_THRESHOLD_INR } from '../data/seedData';
import { MiniP2PState } from '../types/p2p';
import { formatINR, formatNumber } from '../utils/p2pEngine';
import { getPOStatusTone, StatusLabel } from './StatusLabel';

interface ApprovalModuleProps {
  state: MiniP2PState;
  canApprove?: boolean;
  defaultApproverName?: string;
  onApprovePO: (poId: string, approverName: string, notes?: string) => void;
  onRejectPO: (poId: string, approverName: string, reason: string) => void;
}

export function ApprovalModule({
  state,
  canApprove = true,
  defaultApproverName = 'R. Nair (Plant Head)',
  onApprovePO,
  onRejectPO,
}: ApprovalModuleProps) {
  const [approverName, setApproverName] = useState(defaultApproverName);
  const [commentsById, setCommentsById] = useState<Record<string, string>>({});
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'APPROVED' | 'REJECTED'>('ALL');

  const pendingPOs = useMemo(
    () => state.purchaseOrders.filter((po) => po.status === 'Pending Approval'),
    [state.purchaseOrders]
  );

  const approvalHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return state.purchaseOrders.filter((po) => {
      if (!po.requiresApproval || po.status === 'Pending Approval') return false;
      if (historyFilter === 'APPROVED' && po.status === 'Rejected') return false;
      if (historyFilter === 'REJECTED' && po.status !== 'Rejected') return false;
      if (!q) return true;
      const sup = state.suppliers.find((s) => s.id === po.supplierId)?.name.toLowerCase() || '';
      const mat = state.materials.find((m) => m.id === po.materialId)?.name.toLowerCase() || '';
      return (
        po.poNumber.toLowerCase().includes(q) ||
        sup.includes(q) ||
        mat.includes(q) ||
        (po.approvedBy || '').toLowerCase().includes(q)
      );
    });
  }, [state.purchaseOrders, state.suppliers, state.materials, historySearch, historyFilter]);

  const getSupplier = (id: string) => state.suppliers.find((s) => s.id === id);
  const getMaterial = (id: string) => state.materials.find((m) => m.id === id);

  const pendingTotalValue = pendingPOs.reduce((sum, po) => sum + po.totalAmount, 0);

  return (
    <div className="space-y-6">
      {/* Policy Banner */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#0A6ED1] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Manager Release Strategy (&gt; {formatINR(APPROVAL_THRESHOLD_INR)})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Purchase Orders exceeding {formatINR(APPROVAL_THRESHOLD_INR)} are blocked from Goods Receipt until explicitly released by an authorized Plant Manager.
            </p>
          </div>
        </div>

        {canApprove ? (
          <div className="flex items-center gap-3">
            <label htmlFor="approver-input" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Approving Officer:
            </label>
            <input
              id="approver-input"
              type="text"
              value={approverName}
              onChange={(e) => setApproverName(e.target.value)}
              className="border border-slate-200 rounded-md px-3 py-1.5 text-xs font-medium text-slate-900 bg-white focus:outline-none focus:border-[#0A6ED1]"
            />
          </div>
        ) : (
          <StatusLabel
            label="Read-Only View (Manager / Admin Required)"
            tone="warning"
            icon="lock"
          />
        )}
      </section>

      {!canApprove && (
        <section
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3 text-xs text-amber-900"
        >
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <div>
            <div className="font-semibold">Restricted Authorization Policy</div>
            <p className="mt-0.5 text-amber-800">
              Your account currently holds the standard Buyer role. Approving or rejecting high-value Purchase Orders (&gt; {formatINR(APPROVAL_THRESHOLD_INR)}) is restricted to verified Plant Managers and Administrators.
            </p>
          </div>
        </section>
      )}

      {/* Pending Approval Queue */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Pending Approval Queue ({pendingPOs.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total value awaiting release: <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatINR(pendingTotalValue)}</span>
            </p>
          </div>
        </div>

        {pendingPOs.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Approval inbox is clear.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Any new Purchase Order over {formatINR(APPROVAL_THRESHOLD_INR)} will appear here for manager release.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200">
            {pendingPOs.map((po) => {
              const sup = getSupplier(po.supplierId);
              const mat = getMaterial(po.materialId);
              const isLowStock = mat ? mat.stockQty <= mat.reorderPoint : false;
              const comment = commentsById[po.id] || '';

              return (
                <div key={po.id} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {po.poNumber}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-sm font-semibold text-slate-900">
                          {mat?.name}
                        </span>
                        {isLowStock && (
                          <>
                            <span className="text-slate-300">·</span>
                            <StatusLabel
                              label={`Low Stock (${mat?.stockQty}/${mat?.reorderPoint} ${mat?.unit})`}
                              tone="warning"
                              icon="alert"
                            />
                          </>
                        )}
                      </div>

                      <div className="text-xs text-slate-600">
                        Supplier: <span className="font-medium text-slate-800">{sup?.name}</span> ({sup?.paymentTerms}) · Cost Center: {po.costCenter} · Requested by {po.requestedBy} on {po.orderDate}
                      </div>

                      <div className="text-xs text-slate-600 font-mono tabular-nums">
                        Qty: {formatNumber(po.quantity)} {mat?.unit} × {formatINR(po.unitPrice)} · Delivery Due: {po.deliveryDate}
                      </div>

                      {po.notes && (
                        <div className="text-xs text-slate-500">
                          Justification: {po.notes}
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs text-slate-500">PO Total Value</div>
                      <div className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                        {formatINR(po.totalAmount)}
                      </div>
                      <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                        +{formatINR(po.totalAmount - APPROVAL_THRESHOLD_INR)} over threshold
                      </div>
                    </div>
                  </div>

                  {canApprove && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={comment}
                        onChange={(e) =>
                          setCommentsById((prev) => ({ ...prev, [po.id]: e.target.value }))
                        }
                        placeholder="Optional approval note or rejection reason..."
                        aria-label={`Approval comment for ${po.poNumber}`}
                        className="flex-1 min-w-[220px] border border-slate-200 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#0A6ED1]"
                      />
                      <button
                        type="button"
                        onClick={() => onApprovePO(po.id, approverName, comment)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Approve &amp; Release
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRejectPO(
                            po.id,
                            approverName,
                            comment || 'Budget or inventory hold by Manager.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-white rounded-md hover:bg-red-50 transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Approval Audit Log */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              High-Value Approval Decision Log ({approvalHistory.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Audit trail of manager-reviewed Purchase Orders above {formatINR(APPROVAL_THRESHOLD_INR)}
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
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search PO, supplier, approver..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['ALL', 'APPROVED', 'REJECTED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-sm whitespace-nowrap ${
                    historyFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab === 'APPROVED' ? 'Approved' : 'Rejected'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-3">PO #</th>
                <th className="py-2.5 pr-3">Supplier &amp; Material</th>
                <th className="py-2.5 pr-3 text-right">Amount</th>
                <th className="py-2.5 pr-3">Decision</th>
                <th className="py-2.5 pr-3">Approver &amp; Date</th>
                <th className="py-2.5">Manager Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {approvalHistory.map((po) => {
                const isRejected = po.status === 'Rejected';
                const tone = getPOStatusTone(isRejected ? 'Rejected' : 'Approved');
                return (
                  <tr key={po.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {po.poNumber}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-medium text-slate-900">
                        {getMaterial(po.materialId)?.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {getSupplier(po.supplierId)?.name}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatINR(po.totalAmount)}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <StatusLabel
                        label={isRejected ? 'Rejected' : 'Approved'}
                        tone={tone.tone}
                        icon={tone.icon}
                      />
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-700 whitespace-nowrap">
                      <div>{po.approvedBy || 'Manager'}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {po.approvalDate}
                      </div>
                    </td>
                    <td className="py-2.5 text-xs text-slate-600 max-w-xs">
                      {po.approvalNotes || '—'}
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
