import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileCheck2,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PackageMinus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  UserCog,
  X,
} from 'lucide-react';
import { AccountAccessModal } from './components/AccountAccessModal';
import { ApprovalModule } from './components/ApprovalModule';
import { AuthGate } from './components/AuthGate';
import { DashboardModule } from './components/DashboardModule';
import { GoodsIssueModule } from './components/GoodsIssueModule';
import { GoodsReceiptModule } from './components/GoodsReceiptModule';
import { MasterDataModule } from './components/MasterDataModule';
import { PurchaseOrderModule } from './components/PurchaseOrderModule';
import { SupplierInvoiceModule } from './components/SupplierInvoiceModule';
import { useAuth } from './contexts/AuthContext';
import { useMiniP2PStore } from './hooks/useMiniP2PStore';
import { ModuleId } from './types/p2p';
import { computeDashboardMetrics } from './utils/p2pEngine';

interface NavItem {
  id: ModuleId;
  label: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: 'Executive Dashboard',
  'purchase-orders': 'Purchase Orders',
  approvals: 'Manager Approvals',
  'goods-receipt': 'Goods Receipt',
  invoices: 'Supplier Invoices & 3-Way Match',
  'goods-issue': 'Goods Issue to Production',
  'master-data': 'Supplier & Material Master',
};

export default function App() {
  const {
    profile,
    isVerified,
    isManagerOrAdmin,
    signOutUser,
    recordApprovalAuditLog,
  } = useAuth();

  const {
    state,
    feedback,
    dismissFeedback,
    createPurchaseOrder,
    approvePurchaseOrder,
    rejectPurchaseOrder,
    recordGoodsReceipt,
    createSupplierInvoice,
    recheckInvoiceMatch,
    overrideBlockedInvoice,
    payInvoice,
    recordGoodsIssue,
    addSupplier,
    updateSupplier,
    addMaterial,
    updateMaterial,
    resetDemoData,
  } = useMiniP2PStore();

  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [prefillPO, setPrefillPO] = useState<{
    materialId: string;
    supplierId: string;
  } | null>(null);
  const [openCreateSignal, setOpenCreateSignal] = useState(0);

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'purchase-orders',
      label: 'Purchase Orders',
      icon: ShoppingCart,
      badgeCount: metrics.openPOs.length,
    },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: ShieldCheck,
      badgeCount: metrics.pendingApprovals.length,
    },
    { id: 'goods-receipt', label: 'Goods Receipt', icon: PackageCheck },
    {
      id: 'invoices',
      label: 'Supplier Invoices',
      icon: FileCheck2,
      badgeCount: metrics.blockedInvoices.length,
    },
    { id: 'goods-issue', label: 'Goods Issue', icon: PackageMinus },
    { id: 'master-data', label: 'Master Data', icon: Database },
  ];

  const handleNavigate = (module: ModuleId) => {
    setActiveModule(module);
    setMobileNavOpen(false);
  };

  const handleQuickReorder = (materialId: string, supplierId: string) => {
    setPrefillPO({ materialId, supplierId });
    setActiveModule('purchase-orders');
    setMobileNavOpen(false);
  };

  const handleNewPOAction = () => {
    setActiveModule('purchase-orders');
    setOpenCreateSignal((c) => c + 1);
    setMobileNavOpen(false);
  };

  const totalRecordsCount =
    state.suppliers.length +
    state.materials.length +
    state.purchaseOrders.length +
    state.goodsReceipts.length +
    state.invoices.length +
    state.goodsIssues.length;

  if (!isVerified || !profile) {
    return <AuthGate />;
  }

  const userInitials = profile.displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAuthorizedApprovePO = (
    poId: string,
    approverName: string,
    notes?: string
  ) => {
    if (!isManagerOrAdmin) return;
    const target = state.purchaseOrders.find((p) => p.id === poId);
    approvePurchaseOrder(poId, approverName, notes);
    if (target) {
      void recordApprovalAuditLog({
        poNumber: target.poNumber,
        poAmount: target.totalAmount,
        decision: 'Approved',
        notes,
      });
    }
  };

  const handleAuthorizedRejectPO = (
    poId: string,
    approverName: string,
    reason: string
  ) => {
    if (!isManagerOrAdmin) return;
    const target = state.purchaseOrders.find((p) => p.id === poId);
    rejectPurchaseOrder(poId, approverName, reason);
    if (target) {
      void recordApprovalAuditLog({
        poNumber: target.poNumber,
        poAmount: target.totalAmount,
        decision: 'Rejected',
        notes: reason,
      });
    }
  };

  const handleAuthorizedOverrideInvoice = (
    invoiceId: string,
    overrideNote: string
  ) => {
    if (!isManagerOrAdmin) return;
    const inv = state.invoices.find((i) => i.id === invoiceId);
    overrideBlockedInvoice(invoiceId, overrideNote);
    if (inv) {
      void recordApprovalAuditLog({
        poNumber: inv.poNumber,
        poAmount: inv.totalAmount,
        decision: 'Override',
        notes: overrideNote,
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F172A] text-slate-200 border-r border-slate-800">
        <div className="h-14 px-5 flex items-center border-b border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            MiniP2P
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="ERP Modules">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0A6ED1] text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white/90' : 'text-slate-400'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400 space-y-3">
          {/* Authenticated User Profile Strip */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-md object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-md bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {userInitials || 'MP'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {profile.displayName}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {profile.role} · Account
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1">
            <div className="font-mono text-[11px] text-slate-300 tabular-nums">
              Active Dataset: {totalRecordsCount} records
            </div>
            <p className="leading-relaxed text-[11px] text-slate-400">
              Simulated coursework prototype. Not SAP software. All data is synthetic.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0F172A] text-slate-200 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-lg font-bold tracking-tight text-white">
                MiniP2P
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 text-slate-300 hover:text-white rounded-md"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-md whitespace-nowrap ${
                      active
                        ? 'bg-[#0A6ED1] text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="font-mono text-xs tabular-nums">
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-3 text-[11px] text-slate-400">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setAccountModalOpen(true);
                  }}
                  className="flex items-center gap-2 min-w-0 text-left text-white"
                >
                  <UserCog className="w-4 h-4 shrink-0 text-slate-300" aria-hidden="true" />
                  <span className="truncate font-medium">
                    {profile.displayName} ({profile.role})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="text-slate-300 hover:text-white p-1"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p>
                Simulated coursework prototype. Not SAP software. All data is synthetic.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1-2 clean actions on right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                MiniP2P
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {MODULE_TITLES[activeModule]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Demo Data
            </button>

            <button
              type="button"
              onClick={handleNewPOAction}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              New Purchase Order
            </button>
          </div>
        </header>

        {/* Action Feedback Notice */}
        {feedback && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              role="status"
              className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-md border text-xs font-medium ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : feedback.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {feedback.message}
              </span>
              <button
                type="button"
                onClick={dismissFeedback}
                className="p-1 hover:opacity-75"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardModule
              state={state}
              onNavigate={handleNavigate}
              onQuickReorder={handleQuickReorder}
            />
          )}

          {activeModule === 'purchase-orders' && (
            <PurchaseOrderModule
              state={state}
              prefillCreate={prefillPO}
              openCreateModalSignal={openCreateSignal}
              onClearPrefill={() => setPrefillPO(null)}
              onCreatePO={createPurchaseOrder}
              onNavigate={handleNavigate}
            />
          )}

          {activeModule === 'approvals' && (
            <ApprovalModule
              state={state}
              canApprove={isManagerOrAdmin}
              defaultApproverName={profile.displayName}
              onApprovePO={handleAuthorizedApprovePO}
              onRejectPO={handleAuthorizedRejectPO}
            />
          )}

          {activeModule === 'goods-receipt' && (
            <GoodsReceiptModule
              state={state}
              onRecordGoodsReceipt={recordGoodsReceipt}
            />
          )}

          {activeModule === 'invoices' && (
            <SupplierInvoiceModule
              state={state}
              canOverride={isManagerOrAdmin}
              onCreateInvoice={createSupplierInvoice}
              onRecheckMatch={recheckInvoiceMatch}
              onOverrideBlock={handleAuthorizedOverrideInvoice}
              onPayInvoice={payInvoice}
            />
          )}

          {activeModule === 'goods-issue' && (
            <GoodsIssueModule
              state={state}
              onRecordGoodsIssue={recordGoodsIssue}
            />
          )}

          {activeModule === 'master-data' && (
            <MasterDataModule
              state={state}
              onAddSupplier={addSupplier}
              onUpdateSupplier={updateSupplier}
              onAddMaterial={addMaterial}
              onUpdateMaterial={updateMaterial}
            />
          )}
        </main>

        {/* Quiet Academic Footer */}
        <footer className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Simulated coursework prototype. Not SAP software. All data is synthetic.
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            Browser LocalStorage Persistence Enabled · {totalRecordsCount} Synthetic Records
          </span>
        </footer>
      </div>

      {/* Reset Demo Data Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reset Demo Data Confirmation"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Reset Demo Data?
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              This will restore all suppliers, materials, purchase orders, goods receipts, invoices, and goods issues in browser storage back to the original synthetic manufacturing dataset.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setResetModalOpen(false);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-700"
              >
                Restore Initial Dataset
              </button>
            </div>
          </div>
        </div>
      )}

      <AccountAccessModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </div>
  );
}
