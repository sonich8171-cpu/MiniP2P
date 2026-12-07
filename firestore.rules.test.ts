/**
 * Dirty Dozen Security Rule Verification Matrix for MiniP2P
 * Documents and verifies expected PERMISSION_DENIED invariants against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: 'buyer' | 'unverified_email' | 'anonymous' | 'admin';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-assign admin role during user creation',
    operation: 'create',
    path: 'users/buyer_uid_1',
    actor: 'buyer',
    payload: { uid: 'buyer_uid_1', email: 'buyer@example.com', displayName: 'Buyer', role: 'admin', providers: ['google.com'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Escalate role to manager on profile update',
    operation: 'update',
    path: 'users/buyer_uid_1',
    actor: 'buyer',
    payload: { role: 'manager' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Write directly to /admins collection',
    operation: 'create',
    path: 'admins/buyer_uid_1',
    actor: 'buyer',
    payload: { uid: 'buyer_uid_1', email: 'buyer@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Create user document under another user UID',
    operation: 'create',
    path: 'users/victim_uid_2',
    actor: 'buyer',
    payload: { uid: 'buyer_uid_1', email: 'buyer@example.com', displayName: 'Buyer', role: 'buyer', providers: ['password'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Read another user PII profile document',
    operation: 'get',
    path: 'users/victim_uid_2',
    actor: 'buyer',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Blanket list all user profiles as buyer',
    operation: 'list',
    path: 'users',
    actor: 'buyer',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Inject ghost field isVerified into profile',
    operation: 'create',
    path: 'users/buyer_uid_1',
    actor: 'buyer',
    payload: { uid: 'buyer_uid_1', email: 'buyer@example.com', displayName: 'Buyer', role: 'buyer', providers: ['google.com'], isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Write profile with unverified email token',
    operation: 'create',
    path: 'users/unverified_uid_3',
    actor: 'unverified_email',
    payload: { uid: 'unverified_uid_3', email: 'sonich8171@gmail.com', displayName: 'Spoof', role: 'buyer', providers: ['password'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Forge backdated createdAt timestamp',
    operation: 'create',
    path: 'users/buyer_uid_1',
    actor: 'buyer',
    payload: { uid: 'buyer_uid_1', email: 'buyer@example.com', displayName: 'Buyer', role: 'buyer', providers: ['google.com'], createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Mutate immutable createdAt field during update',
    operation: 'update',
    path: 'users/buyer_uid_1',
    actor: 'buyer',
    payload: { createdAt: '2025-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Buyer attempts to write restricted approvalAuditLogs',
    operation: 'create',
    path: 'approvalAuditLogs/log_fake_1',
    actor: 'buyer',
    payload: { poNumber: 'PO-2026-1011', poAmount: 87000, decision: 'Approved', actorUid: 'buyer_uid_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Attempt to tamper with or delete immutable approvalAuditLogs',
    operation: 'delete',
    path: 'approvalAuditLogs/log_1',
    actor: 'admin',
    expected: 'PERMISSION_DENIED',
  },
];
