# MiniP2P Security Specification & Adversarial Test Matrix

## 1. Data Invariants

1. **Identity Integrity (`users/{userId}`)**:
   - A user profile document ID must strictly equal `request.auth.uid`.
   - `uid` inside the document must strictly equal `request.auth.uid` and match `^[a-zA-Z0-9_\-]+$`.
   - `email_verified` must be `true` on `request.auth.token` for all profile writes and restricted reads/writes.
2. **Zero Self-Assigned Privilege Escalation**:
   - Newly created user profiles must have `role == 'buyer'` (unless the caller is already a verified admin via `/admins/{uid}` or the bootstrapped admin email with `email_verified == true`).
   - Users updating their own profile cannot modify `role`, `uid`, or `createdAt`. Only verified admins can change another user's `role`.
   - The `/admins/{userId}` collection strictly forbids all client writes (`allow write: if false`).
3. **PII Isolation**:
   - `users/{userId}` contains `email` and `displayName`. Blanket `list` or `get` by other authenticated non-admin users is strictly forbidden (`isOwner(userId) || isAdmin()`).
4. **Restricted Approval Audit Trail (`approvalAuditLogs/{logId}`)**:
   - Only verified `manager` or `admin` users (`isManagerOrAdmin()`) can create or read `approvalAuditLogs`.
   - `approvalAuditLogs` are immutable once created (`allow update, delete: if false`).
5. **Temporal & Schema Integrity**:
   - `createdAt` must equal `request.time` on creation and remain immutable on update.
   - `updatedAt` and `lastLoginAt` must equal `request.time` on create/update.
   - Unknown ("ghost") fields are rejected via strict `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)` allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)

1. **Self-Admin on Registration**: `POST /users/{uid}` with `{ uid, role: "admin", ... }` by non-admin Google user.
2. **Role Escalation via Profile Update**: `PATCH /users/{uid}` changing `{ role: "manager" }` by standard `buyer`.
3. **Admin Collection Spoofing**: `PUT /admins/{uid}` by any authenticated user.
4. **UID Spoofing on Create**: `POST /users/victim_uid` with `{ uid: "attacker_uid" }` or targeting another user's document ID.
5. **Cross-User PII Read**: `GET /users/other_uid` by a standard `buyer` user.
6. **Blanket User List Scraping**: `LIST /users` by a standard `buyer` user.
7. **Shadow / Ghost Field Injection**: `POST /users/{uid}` including `{ isSuperUser: true }` outside allowlisted keys.
8. **Unverified Email Spoofing**: `POST /users/{uid}` where `email_verified == false` (even if email string matches admin email).
9. **Client-Forged Timestamp**: `POST /users/{uid}` with backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Field Tampering**: `PATCH /users/{uid}` attempting to modify `createdAt` or `uid`.
11. **Unauthorized Approval Log Write**: `POST /approvalAuditLogs/log1` by a standard `buyer` (non-manager, non-admin).
12. **Audit Log Tampering**: `PATCH` or `DELETE /approvalAuditLogs/log1` even by an authenticated user.
