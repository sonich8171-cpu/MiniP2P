import { useCallback, useEffect, useRef, useState } from 'react';
import { APPROVAL_THRESHOLD_INR, createInitialSeedData } from '../data/seedData';
import {
  GoodsIssue,
  GoodsReceipt,
  Material,
  MiniP2PState,
  PurchaseOrder,
  Supplier,
  SupplierInvoice,
} from '../types/p2p';
import {
  addDaysISO,
  evaluateThreeWayMatch,
  getPOReceivedQty,
  todayISO,
} from '../utils/p2pEngine';

const STORAGE_KEY = 'minip2p_erp_state_v1';

function loadInitialState(): MiniP2PState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialSeedData();
    }
    const parsed = JSON.parse(raw) as MiniP2PState;
    if (
      parsed &&
      Array.isArray(parsed.suppliers) &&
      Array.isArray(parsed.materials) &&
      Array.isArray(parsed.purchaseOrders) &&
      Array.isArray(parsed.goodsReceipts) &&
      Array.isArray(parsed.invoices) &&
      Array.isArray(parsed.goodsIssues)
    ) {
      return parsed;
    }
    return createInitialSeedData();
  } catch {
    return createInitialSeedData();
  }
}

function nextSequentialNumber(existingCodes: string[], prefix: string, startAt: number): string {
  let maxNum = startAt - 1;
  for (const code of existingCodes) {
    const match = code.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${maxNum + 1}`;
}

export interface ActionFeedback {
  type: 'success' | 'warning' | 'error';
  message: string;
}

export function useMiniP2PStore() {
  const [state, setState] = useState<MiniP2PState>(loadInitialState);
  const stateRef = useRef<MiniP2PState>(state);
  stateRef.current = state;

  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const commitState = useCallback((next: MiniP2PState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [state]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const dismissFeedback = useCallback(() => setFeedback(null), []);

  const createPurchaseOrder = useCallback(
    (input: {
      supplierId: string;
      materialId: string;
      quantity: number;
      unitPrice: number;
      deliveryDate: string;
      requestedBy: string;
      costCenter: string;
      notes?: string;
    }): PurchaseOrder | null => {
      if (input.quantity <= 0 || input.unitPrice <= 0) {
        setFeedback({ type: 'error', message: 'Quantity and unit price must be greater than zero.' });
        return null;
      }

      const prev = stateRef.current;
      const totalAmount = Math.round(input.quantity * input.unitPrice);
      const requiresApproval = totalAmount > APPROVAL_THRESHOLD_INR;
      const poNumber = nextSequentialNumber(
        prev.purchaseOrders.map((p) => p.poNumber),
        'PO-2026-',
        1001
      );

      const newPO: PurchaseOrder = {
        id: `po-${Date.now()}`,
        poNumber,
        supplierId: input.supplierId,
        materialId: input.materialId,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        totalAmount,
        orderDate: todayISO(),
        deliveryDate: input.deliveryDate,
        status: requiresApproval ? 'Pending Approval' : 'Approved',
        requestedBy: input.requestedBy.trim() || 'Procurement Desk',
        costCenter: input.costCenter,
        notes: input.notes?.trim() || undefined,
        requiresApproval,
      };

      commitState({
        ...prev,
        purchaseOrders: [newPO, ...prev.purchaseOrders],
      });

      setFeedback({
        type: requiresApproval ? 'warning' : 'success',
        message: requiresApproval
          ? `${poNumber} created and routed to Manager Approval (value exceeds ₹50,000).`
          : `${poNumber} created and auto-approved (within ₹50,000 limit).`,
      });
      return newPO;
    },
    [commitState]
  );

  const approvePurchaseOrder = useCallback(
    (poId: string, approverName: string, notes?: string) => {
      const prev = stateRef.current;
      const target = prev.purchaseOrders.find((p) => p.id === poId);
      if (!target || target.status !== 'Pending Approval') return;

      commitState({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.id === poId
            ? {
                ...po,
                status: 'Approved',
                approvedBy: approverName.trim() || 'R. Nair (Plant Head)',
                approvalDate: todayISO(),
                approvalNotes: notes?.trim() || 'Approved for procurement release.',
              }
            : po
        ),
      });
      setFeedback({
        type: 'success',
        message: `${target.poNumber} approved and released for Goods Receipt.`,
      });
    },
    [commitState]
  );

  const rejectPurchaseOrder = useCallback(
    (poId: string, approverName: string, reason: string) => {
      const prev = stateRef.current;
      const target = prev.purchaseOrders.find((p) => p.id === poId);
      if (!target || target.status !== 'Pending Approval') return;

      commitState({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.id === poId
            ? {
                ...po,
                status: 'Rejected',
                approvedBy: approverName.trim() || 'R. Nair (Plant Head)',
                approvalDate: todayISO(),
                approvalNotes: reason.trim() || 'Rejected by Manager.',
              }
            : po
        ),
      });
      setFeedback({
        type: 'warning',
        message: `${target.poNumber} rejected.`,
      });
    },
    [commitState]
  );

  const recordGoodsReceipt = useCallback(
    (input: {
      poId: string;
      receivedQty: number;
      receiptDate: string;
      storageLocation: string;
      deliveryNote: string;
      inspectionStatus: 'Accepted' | 'Accepted with Minor Note';
      receivedBy: string;
    }): boolean => {
      const prev = stateRef.current;
      const po = prev.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) {
        setFeedback({ type: 'error', message: 'Selected Purchase Order was not found.' });
        return false;
      }
      if (po.status !== 'Approved' && po.status !== 'Partially Received') {
        setFeedback({
          type: 'error',
          message: 'Only Approved or Partially Received Purchase Orders can receive goods.',
        });
        return false;
      }
      const alreadyReceived = getPOReceivedQty(po.id, prev.goodsReceipts);
      const remaining = po.quantity - alreadyReceived;
      if (input.receivedQty <= 0 || input.receivedQty > remaining) {
        setFeedback({
          type: 'error',
          message: `Received quantity must be between 1 and ${remaining}.`,
        });
        return false;
      }

      const grNumber = nextSequentialNumber(
        prev.goodsReceipts.map((g) => g.grNumber),
        'GR-',
        5001
      );

      const newGR: GoodsReceipt = {
        id: `gr-${Date.now()}`,
        grNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        materialId: po.materialId,
        receivedQty: input.receivedQty,
        receiptDate: input.receiptDate || todayISO(),
        storageLocation: input.storageLocation,
        deliveryNote: input.deliveryNote.trim() || `DC-${Date.now().toString().slice(-4)}`,
        inspectionStatus: input.inspectionStatus,
        receivedBy: input.receivedBy.trim() || 'Stores Clerk',
      };

      const updatedTotalReceived = alreadyReceived + input.receivedQty;
      const newPOStatus = updatedTotalReceived >= po.quantity ? 'Fully Received' : 'Partially Received';

      commitState({
        ...prev,
        goodsReceipts: [newGR, ...prev.goodsReceipts],
        materials: prev.materials.map((m) =>
          m.id === po.materialId
            ? { ...m, stockQty: m.stockQty + input.receivedQty }
            : m
        ),
        purchaseOrders: prev.purchaseOrders.map((p) =>
          p.id === po.id ? { ...p, status: newPOStatus } : p
        ),
      });

      setFeedback({
        type: 'success',
        message: `${grNumber} posted against ${po.poNumber}. Warehouse inventory updated automatically.`,
      });
      return true;
    },
    [commitState]
  );

  const createSupplierInvoice = useCallback(
    (input: {
      poId: string;
      vendorInvoiceRef: string;
      billedQty: number;
      billedUnitPrice: number;
      invoiceDate: string;
    }): SupplierInvoice | null => {
      const prev = stateRef.current;
      const po = prev.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) {
        setFeedback({ type: 'error', message: 'Purchase Order not found.' });
        return null;
      }
      if (po.status === 'Pending Approval' || po.status === 'Rejected') {
        setFeedback({
          type: 'error',
          message: 'Cannot post an invoice against an unapproved or rejected Purchase Order.',
        });
        return null;
      }
      if (input.billedQty <= 0 || input.billedUnitPrice <= 0) {
        setFeedback({ type: 'error', message: 'Billed quantity and unit price must be positive.' });
        return null;
      }

      const supplier = prev.suppliers.find((s) => s.id === po.supplierId);
      const netDays =
        supplier?.paymentTerms === 'Net 15'
          ? 15
          : supplier?.paymentTerms === 'Net 45'
          ? 45
          : supplier?.paymentTerms === 'Net 60'
          ? 60
          : 30;

      const match = evaluateThreeWayMatch(
        po,
        prev.goodsReceipts,
        input.billedQty,
        input.billedUnitPrice
      );

      const invoiceNumber = nextSequentialNumber(
        prev.invoices.map((i) => i.invoiceNumber),
        'INV-',
        8001
      );
      const invDate = input.invoiceDate || todayISO();

      const matchSummary = match.isMatched
        ? `3-way match verified (PO ${match.poQty} = GR ${match.grQty} = Inv ${match.billedQty} @ ₹${match.poUnitPrice}).`
        : `Blocked (${match.blockReason}): PO ${match.poQty} @ ₹${match.poUnitPrice} vs GR ${match.grQty} vs Inv ${match.billedQty} @ ₹${match.billedUnitPrice}.`;

      const newInvoice: SupplierInvoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber,
        vendorInvoiceRef: input.vendorInvoiceRef.trim() || `VINV-${Date.now().toString().slice(-5)}`,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        materialId: po.materialId,
        billedQty: input.billedQty,
        billedUnitPrice: input.billedUnitPrice,
        totalAmount: match.invoiceTotal,
        invoiceDate: invDate,
        dueDate: addDaysISO(invDate, netDays),
        status: match.isMatched ? 'Matched' : 'Blocked',
        blockReason: match.blockReason,
        matchNotes: matchSummary,
      };

      const shouldMarkPOInvoiced = po.status === 'Fully Received';
      commitState({
        ...prev,
        invoices: [newInvoice, ...prev.invoices],
        purchaseOrders: shouldMarkPOInvoiced
          ? prev.purchaseOrders.map((p) => (p.id === po.id ? { ...p, status: 'Invoiced' } : p))
          : prev.purchaseOrders,
      });

      setFeedback({
        type: newInvoice.status === 'Matched' ? 'success' : 'warning',
        message:
          newInvoice.status === 'Matched'
            ? `${newInvoice.invoiceNumber} passed three-way match and is cleared for payment.`
            : `${newInvoice.invoiceNumber} blocked due to ${newInvoice.blockReason}.`,
      });
      return newInvoice;
    },
    [commitState]
  );

  const recheckInvoiceMatch = useCallback(
    (invoiceId: string) => {
      const prev = stateRef.current;
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv || inv.status === 'Paid') return;
      const po = prev.purchaseOrders.find((p) => p.id === inv.poId);
      if (!po) return;

      const match = evaluateThreeWayMatch(
        po,
        prev.goodsReceipts,
        inv.billedQty,
        inv.billedUnitPrice
      );

      const outcome: 'Matched' | 'Blocked' = match.isMatched ? 'Matched' : 'Blocked';

      commitState({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                status: outcome,
                blockReason: match.blockReason,
                matchNotes: match.isMatched
                  ? `Re-check passed: 3-way match verified (PO ${match.poQty} = GR ${match.grQty} = Inv ${match.billedQty} @ ₹${match.poUnitPrice}).`
                  : `Still blocked (${match.blockReason}): PO ${match.poQty} @ ₹${match.poUnitPrice} vs GR ${match.grQty} vs Inv ${match.billedQty} @ ₹${match.billedUnitPrice}.`,
              }
            : i
        ),
        purchaseOrders:
          match.isMatched && po.status === 'Fully Received'
            ? prev.purchaseOrders.map((p) => (p.id === po.id ? { ...p, status: 'Invoiced' } : p))
            : prev.purchaseOrders,
      });

      setFeedback({
        type: outcome === 'Matched' ? 'success' : 'warning',
        message:
          outcome === 'Matched'
            ? `${inv.invoiceNumber} passed three-way match re-check and is cleared for payment.`
            : `Variance remains on ${inv.invoiceNumber} (${match.blockReason}). Resolve Goods Receipt or price discrepancy first.`,
      });
    },
    [commitState]
  );

  const overrideBlockedInvoice = useCallback(
    (invoiceId: string, overrideNote: string) => {
      const prev = stateRef.current;
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv || inv.status !== 'Blocked') return;

      commitState({
        ...prev,
        invoices: prev.invoices.map((item) =>
          item.id === invoiceId
            ? {
                ...item,
                status: 'Matched',
                blockReason: 'None',
                matchNotes: `Manager Variance Release: ${overrideNote.trim() || 'Approved for payment after vendor reconciliation.'}`,
              }
            : item
        ),
      });
      setFeedback({
        type: 'success',
        message: `${inv.invoiceNumber} block released by Manager override. Cleared for payment.`,
      });
    },
    [commitState]
  );

  const payInvoice = useCallback(
    (invoiceId: string, paymentRef?: string) => {
      const prev = stateRef.current;
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv || inv.status !== 'Matched') return;
      const ref = paymentRef?.trim() || `NEFT-${Date.now().toString().slice(-7)}`;

      commitState({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                status: 'Paid',
                paymentRef: ref,
                paymentDate: todayISO(),
              }
            : i
        ),
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.id === inv.poId && (po.status === 'Invoiced' || po.status === 'Fully Received')
            ? { ...po, status: 'Paid' }
            : po
        ),
      });
      setFeedback({
        type: 'success',
        message: `Payment ${ref} posted for ${inv.invoiceNumber} and vendor ledger settled.`,
      });
    },
    [commitState]
  );

  const recordGoodsIssue = useCallback(
    (input: {
      materialId: string;
      quantity: number;
      issueDate: string;
      productionOrder: string;
      costCenter: string;
      issuedTo: string;
      notes?: string;
    }): boolean => {
      const prev = stateRef.current;
      const mat = prev.materials.find((m) => m.id === input.materialId);
      if (!mat) {
        setFeedback({ type: 'error', message: 'Material not found.' });
        return false;
      }
      if (input.quantity <= 0 || input.quantity > mat.stockQty) {
        setFeedback({
          type: 'error',
          message: `Cannot issue ${input.quantity} ${mat.unit}. Available stock is ${mat.stockQty} ${mat.unit}.`,
        });
        return false;
      }

      const giNumber = nextSequentialNumber(
        prev.goodsIssues.map((g) => g.giNumber),
        'GI-',
        7001
      );

      const newGI: GoodsIssue = {
        id: `gi-${Date.now()}`,
        giNumber,
        materialId: mat.id,
        quantity: input.quantity,
        issueDate: input.issueDate || todayISO(),
        productionOrder: input.productionOrder.trim() || `WO-2026-${Date.now().toString().slice(-3)}`,
        costCenter: input.costCenter,
        issuedTo: input.issuedTo.trim() || 'Production Floor',
        notes: input.notes?.trim() || undefined,
      };

      const remainingStock = mat.stockQty - input.quantity;
      const lowStockTriggered = remainingStock <= mat.reorderPoint;

      commitState({
        ...prev,
        goodsIssues: [newGI, ...prev.goodsIssues],
        materials: prev.materials.map((m) =>
          m.id === mat.id ? { ...m, stockQty: remainingStock } : m
        ),
      });

      setFeedback({
        type: lowStockTriggered ? 'warning' : 'success',
        message: lowStockTriggered
          ? `${giNumber} posted. Warning: ${mat.name} is now at or below reorder point.`
          : `${giNumber} posted to production. Inventory reduced.`,
      });
      return true;
    },
    [commitState]
  );

  const addSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'code'>) => {
      const prev = stateRef.current;
      const code = nextSequentialNumber(
        prev.suppliers.map((s) => s.code),
        'VEND-',
        101
      );
      const newSup: Supplier = {
        ...input,
        id: `sup-${Date.now()}`,
        code,
      };
      commitState({
        ...prev,
        suppliers: [...prev.suppliers, newSup],
      });
      setFeedback({ type: 'success', message: `${code} (${newSup.name}) added to Supplier Master.` });
    },
    [commitState]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<Omit<Supplier, 'id' | 'code'>>) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      });
      setFeedback({ type: 'success', message: 'Supplier master record updated.' });
    },
    [commitState]
  );

  const addMaterial = useCallback(
    (input: Omit<Material, 'id' | 'code'>) => {
      const prev = stateRef.current;
      const code = nextSequentialNumber(
        prev.materials.map((m) => m.code),
        'MAT-',
        201
      );
      const newMat: Material = {
        ...input,
        id: `mat-${Date.now()}`,
        code,
      };
      commitState({
        ...prev,
        materials: [...prev.materials, newMat],
      });
      setFeedback({ type: 'success', message: `${code} (${newMat.name}) added to Material Master.` });
    },
    [commitState]
  );

  const updateMaterial = useCallback(
    (id: string, patch: Partial<Omit<Material, 'id' | 'code'>>) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        materials: prev.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      });
      setFeedback({ type: 'success', message: 'Material master record updated.' });
    },
    [commitState]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedData();
    commitState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage error
    }
    setFeedback({
      type: 'success',
      message: 'All synthetic demo records restored to initial baseline.',
    });
  }, [commitState]);

  return {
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
  };
}
