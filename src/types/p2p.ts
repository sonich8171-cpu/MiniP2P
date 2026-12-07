export type ModuleId =
  | 'dashboard'
  | 'purchase-orders'
  | 'approvals'
  | 'goods-receipt'
  | 'invoices'
  | 'goods-issue'
  | 'master-data';

export type POStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Partially Received'
  | 'Fully Received'
  | 'Invoiced'
  | 'Paid'
  | 'Rejected';

export type InvoiceStatus = 'Matched' | 'Blocked' | 'Paid';

export type BlockReason =
  | 'None'
  | 'No Goods Receipt'
  | 'Quantity Variance'
  | 'Price Variance'
  | 'Quantity & Price Variance';

export interface Supplier {
  id: string;
  code: string;
  name: string;
  category: string;
  city: string;
  state: string;
  contactPerson: string;
  email: string;
  phone: string;
  paymentTerms: 'Net 15' | 'Net 30' | 'Net 45' | 'Net 60';
  gstin: string;
  status: 'Active' | 'Inactive';
}

export interface Material {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: 'kg' | 'pcs' | 'm' | 'L';
  standardPrice: number;
  stockQty: number;
  reorderPoint: number;
  preferredSupplierId: string;
  storageLocation: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  materialId: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  orderDate: string;
  deliveryDate: string;
  status: POStatus;
  requestedBy: string;
  costCenter: string;
  notes?: string;
  requiresApproval: boolean;
  approvedBy?: string;
  approvalDate?: string;
  approvalNotes?: string;
}

export interface GoodsReceipt {
  id: string;
  grNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  materialId: string;
  receivedQty: number;
  receiptDate: string;
  storageLocation: string;
  deliveryNote: string;
  inspectionStatus: 'Accepted' | 'Accepted with Minor Note';
  receivedBy: string;
}

export interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  vendorInvoiceRef: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  materialId: string;
  billedQty: number;
  billedUnitPrice: number;
  totalAmount: number;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  blockReason: BlockReason;
  matchNotes?: string;
  paymentRef?: string;
  paymentDate?: string;
}

export interface GoodsIssue {
  id: string;
  giNumber: string;
  materialId: string;
  quantity: number;
  issueDate: string;
  productionOrder: string;
  costCenter: string;
  issuedTo: string;
  notes?: string;
}

export interface MiniP2PState {
  suppliers: Supplier[];
  materials: Material[];
  purchaseOrders: PurchaseOrder[];
  goodsReceipts: GoodsReceipt[];
  invoices: SupplierInvoice[];
  goodsIssues: GoodsIssue[];
}

export interface ThreeWayMatchResult {
  poQty: number;
  poUnitPrice: number;
  poTotal: number;
  grQty: number;
  billedQty: number;
  billedUnitPrice: number;
  invoiceTotal: number;
  qtyMatched: boolean;
  priceMatched: boolean;
  hasGoodsReceipt: boolean;
  isMatched: boolean;
  blockReason: BlockReason;
  qtyVariance: number;
  priceVariancePerUnit: number;
  amountVariance: number;
}
