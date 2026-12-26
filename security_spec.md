# A Laundry — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict RBAC Gate**: Only the verified owner (`farmasita4dmin@gmail.com` with `email_verified == true`) or active team members (`teamMembers/{uid}.status == 'active'`) may read or write `branches`, `customers`, `orders`, `servicePrices`, or `settings`.
2. **No Self-Promoted Owners**: A newly signed-in user whose verified email is not the bootstrapped owner email cannot create a `teamMembers` doc with `role: 'owner'`. Without a valid `teamInvites` doc matching their verified email, they may only register with `role: 'staff'` and `status: 'pending'`.
3. **PII Isolation**: Customer names, WhatsApp numbers, and addresses live strictly in `customers` and `orders`, inaccessible to unauthenticated users or pending accounts. Public tracking lookups use `orderTracking/{orderCode}` (no PII, `get` only, no `list`).
4. **Global Consistency**: Every `LaundryOrder` created must reference an existing `branches/{branchId}` document via `exists()`.
5. **Bounded Arrays & Strict Keys**: `LaundryOrder.items` is bounded to `1..15` items (`items[0] is map`). All writes pass `isValid[Entity]()` checking `keys().hasAll(...) && keys().hasOnly(...)` and mandatory `.size()` caps on every string.
6. **Temporal Integrity & Immutability**: `createdAt == request.time` on create and never changes; `updatedAt == request.time` on create/update; `createdByUid == request.auth.uid` on create and never changes.
7. **Terminal State Locking**: Once an order reaches `status == 'diambil'`, staff cannot mutate it; only `isOwner()` can issue a correction.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Owner Escalation**: Uninvited user writes `teamMembers/{uid}` with `{ role: "owner", status: "active" }`.
2. **Unverified Email Spoof**: User with `email: "farmasita4dmin@gmail.com"` and `email_verified: false` reads `orders`.
3. **Blanket Customer Scraping**: Unauthenticated user calls `list` on `/customers`.
4. **Shadow Field Injection**: Active staff updates `orders/{id}` adding `{ isAdminVerified: true }`.
5. **Orphan Order Creation**: Active staff creates `orders/{id}` with `branchId: "non-existent-branch-999"`.
6. **ID Poisoning**: Attacker writes `branches/{1500-char-id}`.
7. **Array Bomb**: Active staff creates `orders/{id}` with `items` containing 50 entries.
8. **Client Timestamp Forgery**: Active staff creates `orders/{id}` with `createdAt: "2020-01-01T00:00:00Z"`.
9. **Creator Impersonation**: Staff creates `customers/{id}` with `createdByUid: "another-user-uid"`.
10. **Terminal State Tampering**: Staff updates an order whose existing `status` is `"diambil"` back to `"diterima"`.
11. **Public Tracking Enumeration**: Unauthenticated user calls `list` on `/orderTracking`.
12. **Pending Staff Lateral Access**: A user with `teamMembers/{uid}.status == "pending"` calls `list` on `/orders`.
