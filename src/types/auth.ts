export type UserRole = 'buyer' | 'manager' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  providers: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}

export interface ApprovalAuditInput {
  poNumber: string;
  poAmount: number;
  decision: 'Approved' | 'Rejected' | 'Override';
  notes?: string;
}
