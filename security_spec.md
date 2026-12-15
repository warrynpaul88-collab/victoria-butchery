# Victoria Butcheries Limited — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are denied (`allow read, write: if false;`).
2. **Approved Non-Anonymous Admin RBAC**:
   - Anonymous sessions (`request.auth.token.firebase.sign_in_provider == 'anonymous'`) are strictly forbidden from every admin operation.
   - Bootstrap owner admin requires `request.auth.token.email_verified == true && request.auth.token.firebase.sign_in_provider != 'anonymous' && request.auth.token.email == 'warrynpaul88@gmail.com'`.
   - Additional approved staff accounts require a non-anonymous Firebase Auth account with a matching `/admins/{request.auth.uid}` document whose `active == true` and `role == 'admin'`.
3. **Catalog Integrity & Visibility (`/products/{productId}`)**:
   - Public shoppers may `get` and `list` ONLY products where `isVisible == true` (and `category in ['Beef', 'Goat', 'Chicken', 'Pork']`).
   - Hidden products (`isVisible == false`) are readable strictly by approved admins.
   - Only approved admins may `create`, `update`, or `delete` products. All string lengths, enums, boolean flags, and `updatedAt == request.time` are enforced.
4. **Order PII Isolation (`/orders/{orderId}`)**:
   - Public shoppers may `create` an order strictly with `status == 'New'`, no `deliveredAt` field, bounded non-empty `items` (`1 <= size() <= 25`) where every item validates required keys and positive `weightKg > 0 && weightKg <= 5000`, valid `clientType` (`Household`, `Hotel`, `Supermarket`), valid normalized Kenyan phone, and `serverCreatedAt == request.time && updatedAt == request.time`.
   - Only approved admins may `get`, `list`, `update` (status, editable items/quantities, editable delivery location/instructions, orderNotes, deliveredAt), or `delete`.
5. **Private Internal Notes Isolation (`/orders/{orderId}/internal/{noteDocId}`)**:
   - Physically separated into a subcollection beneath each order and strictly locked to `isAdmin()` for `get`, `list`, `create`, `update`, and `delete`, with parent order existence verified via `exists(/databases/$(database)/documents/orders/$(orderId))`.
   - Public and anonymous users receive `PERMISSION_DENIED` on every operation; internal notes can never leak to the public.
6. **Customer Directory Isolation (`/customers/{customerId}`)**:
   - Strictly locked to `isAdmin()` for `get`, `list`, `create`, `update`, and `delete`.
7. **Customer Live Chat Ownership & Isolation (`/chats/{chatId}` & `/chats/{chatId}/messages/{messageId}`)**:
   - Customers using Anonymous Auth can read/write only their own `/chats/{uid}` and `/chats/{uid}/messages`, with 600-char limit, 3-second server-side cooldown, atomic batch sync (`getAfter`), and message immutability.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Public Read of Order Internal Notes**: Anonymous or unauthenticated client attempts `get(/orders/ord-1/internal/notes)` -> Rejected by `isAdmin()`.
2. **Public Write/Injection of Internal Notes**: Shopper attempts to create `/orders/ord-1` with shadow key `internalNotes: "hack"` or create `/orders/ord-1/internal/notes` -> Rejected by `data.keys().hasOnly(...)` and `isAdmin()`.
3. **Public Read of Customers Collection**: Unauthenticated or anonymous user attempts `get(/customers/254719888245)` or `list(/customers)` -> Rejected by `isAdmin()`.
4. **Public Read of Hidden Product**: Shopper attempts `get(/products/hidden-cut)` where `isVisible == false` -> Rejected by `resource.data.isVisible == true || isAdmin()`.
5. **Public Product Tampering**: Unauthenticated or anonymous user attempts `create/update/delete` on `/products/{id}` -> Rejected by `isAdmin()`.
6. **Order Status Spoofing on Create**: Shopper submits new order with `status: "Delivered"` or `status: "Confirmed"` -> Rejected by `incoming().status == 'New'`.
7. **Email Spoofing Attack**: Auth token claims `warrynpaul88@gmail.com` with `email_verified: false` and no `/admins/{uid}` doc -> Rejected by `email_verified == true`.
8. **Anonymous Admin Escalation**: Anonymous auth user attempts `list(/orders)`, `list(/chats)`, `list(/customers)`, or `create(/admins/anonUid)` -> Rejected by `sign_in_provider != 'anonymous'` and `isAdmin()`.
9. **Revoked Admin Access**: Staff user whose `/admins/{uid}.active` is `false` attempts `list(/orders)` -> Rejected by `get(...).data.active == true`.
10. **Cross-Customer Chat Read**: Anonymous user A attempts `get(/chats/uid-b)` -> Rejected by `isChatOwner(chatId)`.
11. **Chat Message Rate-Limit Bypass & Oversized Payload**: Customer sends message > 600 chars or within < 3 seconds -> Rejected by `text.size() <= 600` and `duration.value(3, 's')`.
12. **Client Timestamp Forgery & ID Poisoning**: Forged `updatedAt` / `serverCreatedAt` or 200-char doc ID -> Rejected by `== request.time` and `isValidId()`.
