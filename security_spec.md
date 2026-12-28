# Security Specification — Warkop Antheng Jombang

## 1. Data Invariants
1. **No PII in Orders**: `/orders/{orderId}` stores only an order nickname (`customerName`, e.g., "Erlang"), table number, items, totals, payment method, and timing fields. No emails, phone numbers, or home addresses.
2. **Authentic Creation State**: Customers placing an order from their table can ONLY create a document in `/orders/{orderId}` with `status == 'pending_payment'`, `paymentStatus == 'unpaid'`, `estimatedMinutes == 0`, `estimatedReadyAtMs == 0`, `cashierUid == ''`, `cashierName == ''`, `orderCode == orderId`, and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. **Strict Key & Size Enforcement**: No shadow/extra fields are permitted on create or update. `items` is strictly bounded between `1` and `40` entries, `itemCount` between `1` and `200`, `totalAmount` between `1000` and `50000000`.
4. **Immutable Audit Fields**: `orderCode`, `customerName`, `orderType`, `tableNumber`, `notes`, `paymentMethod`, `items`, `itemCount`, `totalAmount`, `createdDayKey`, `createdMonthKey`, `createdYearKey`, and `createdAt` cannot be modified after creation.
5. **Verified Cashier RBAC**: Listing all orders (`allow list`), confirming payments, starting prep timers, adjusting ETA (`estimatedMinutes`, `estimatedReadyAtMs`), and changing status are strictly limited to verified cashiers/admins (`request.auth.token.email_verified == true` matching owner email `ulliviany@gmail.com` or existing doc in `/admins/{uid}`).
6. **Terminal State Locking**: Once an order reaches `completed` or `cancelled`, further updates are rejected unless performed by the verified owner admin (`isAdminEmail()`).
7. **Zero Client Query Trust**: Non-cashier clients cannot `list` `/orders`; they can only `get` a single order by its exact unique `orderId` (encoded in the customer's barcode).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Mark Paid on Create**: Create order with `paymentStatus: "paid"`, `status: "preparing"`. -> Must DENY.
2. **Shadow Field Injection on Create**: Create order with extra key `isAdminOverride: true`. -> Must DENY.
3. **Mismatched OrderCode**: Create `/orders/ANT-261228-1111` with `orderCode: "ANT-261228-9999"`. -> Must DENY.
4. **Client Timestamp Forgery**: Create order with `createdAt: "2020-01-01T00:00:00Z"`. -> Must DENY.
5. **ID Poisoning Attack**: Create `/orders/` with 200-char ID or invalid characters (`../evil`). -> Must DENY.
6. **Empty Items Array**: Create order with `items: []`. -> Must DENY.
7. **Denial of Wallet Huge Array**: Create order with `items` length 50. -> Must DENY.
8. **Negative / Zero Total**: Create order with `totalAmount: 0` or `-5000`. -> Must DENY.
9. **Customer Self-List Scrape**: Unauthenticated or non-cashier runs `getDocs(collection(db, 'orders'))`. -> Must DENY.
10. **Email Spoofing Attack**: Signed-in user with `email: "ulliviany@gmail.com"` and `email_verified: false` tries to update order. -> Must DENY.
11. **Value Poisoning on Update**: Cashier updates `estimatedMinutes` to `"fast"` (string) or `9999`. -> Must DENY.
12. **Terminal State Overwrite**: Non-owner cashier updates an order whose status is already `completed`. -> Must DENY.
