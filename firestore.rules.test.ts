import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Static and structural verification suite for Victoria Butcheries Limited
 * Firestore Security Rules ("Dirty Dozen" invariant checks).
 */
const rulesPath = resolve(process.cwd(), 'firestore.rules');

test('firestore.rules enforces default deny, approved non-anonymous admin RBAC, private internal notes, customer/order PII isolation, and visible-only public products', () => {
  const rules = readFileSync(rulesPath, 'utf-8');

  // 1. Rules version & global safety net
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

  // 2. Email spoofing, anonymous escalation, and active admin doc protection
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.firebase\.sign_in_provider != 'anonymous'/);
  assert.match(rules, /\.data\.active == true/);
  assert.match(rules, /\.data\.role == 'admin'/);

  // 3. Path ID poisoning guard
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /id\.size\(\) <= 128/);

  // 4. Validation blueprints exist for every collection
  assert.match(rules, /function isValidProduct\(data\)/);
  assert.match(rules, /function isValidOrder\(data\)/);
  assert.match(rules, /function isValidOrderInternalNotes\(data\)/);
  assert.match(rules, /function isValidCustomerRecord\(data\)/);
  assert.match(rules, /function isValidCounterDoc\(data\)/);
  assert.match(rules, /function isValidAdminSettings\(data\)/);
  assert.match(rules, /function isValidAdminUser\(data\)/);
  assert.match(rules, /function isValidChat\(data\)/);
  assert.match(rules, /function isValidChatMessage\(data\)/);

  // 5. Public products visibility guard (hidden cuts readable only by admins)
  assert.match(
    rules,
    /match \/products\/\{productId\}[\s\S]*allow list: if resource\.data\.visible == true \|\| resource\.data\.isVisible == true;[\s\S]*allow list: if isAdmin\(\);/
  );

  // 6. Order counters (atomic VBL-YYYY-NNN sequence, zero PII)
  assert.match(rules, /match \/counters\/\{counterId\}[\s\S]*allow get: if isValidCounterId\(counterId\);[\s\S]*incoming\(\)\.seq == 1[\s\S]*incoming\(\)\.seq == existing\(\)\.seq \+ 1/);

  // 7. Per-admin dashboard settings isolated to own UID
  assert.match(rules, /match \/adminSettings\/\{adminUid\}[\s\S]*request\.auth\.uid == adminUid/);

  // 8. Orders create strictly enforces status == 'New', empty adminNotes, positive item weights (weightKg > 0), 1..25 items, and admin-only read/update with updatedBy & statusHistory
  assert.match(rules, /function isValidOrderItem\(item\)/);
  assert.match(rules, /function isValidOrderItems\(items\)/);
  assert.match(rules, /function isValidStatusHistory\(history\)/);
  assert.match(rules, /item\.weightKg is number && item\.weightKg > 0 && item\.weightKg <= 5000/);
  assert.match(rules, /items\.size\(\) >= 1\s*&&\s*items\.size\(\) <= 25/);
  assert.match(rules, /match \/orders\/\{orderId\}[\s\S]*allow get: if isAdmin\(\)/);
  assert.match(rules, /match \/orders\/\{orderId\}[\s\S]*allow list: if isAdmin\(\)/);
  assert.match(rules, /incoming\(\)\.status == 'New'/);
  assert.match(rules, /!\('adminNotes' in incoming\(\)\) \|\| incoming\(\)\.adminNotes == ''/);
  assert.match(rules, /!\('updatedBy' in incoming\(\)\) \|\| incoming\(\)\.updatedBy == request\.auth\.uid/);

  // 9. Order internal notes subcollection strictly admin-only
  assert.match(rules, /match \/internal\/\{noteDocId\}[\s\S]*allow get: if isAdmin\(\)/);
  assert.match(rules, /match \/internal\/\{noteDocId\}[\s\S]*allow create: if isAdmin\(\)/);
  assert.match(rules, /match \/internal\/\{noteDocId\}[\s\S]*allow update: if isAdmin\(\)/);

  // 10. Customers collection strictly admin-readable; public upserts permitted ONLY atomically with a valid order
  assert.match(rules, /match \/customers\/\{customerId\}[\s\S]*allow get: if isAdmin\(\)/);
  assert.match(rules, /match \/customers\/\{customerId\}[\s\S]*allow list: if isAdmin\(\)/);
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/orders\/\$\(incoming\(\)\.lastOrderId\)\)\.data\.customerPhoneNormalized == customerId/);

  // 11. Chat isolation, rate limit, atomic batch sync, and message immutability
  assert.match(rules, /function isChatOwner\(chatId\)/);
  assert.match(rules, /match \/chats\/\{chatId\}[\s\S]*allow list: if isAdmin\(\);/);
  assert.match(rules, /data\.text\.size\(\) >= 1 && data\.text\.size\(\) <= 600/);
  assert.match(rules, /duration\.value\(3,\s*'s'\)/);
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/chats\/\$\(chatId\)\)/);
  assert.match(rules, /allow update, delete: if false;/);

  // 12. Server timestamp enforcement
  assert.match(rules, /incoming\(\)\.serverCreatedAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});
