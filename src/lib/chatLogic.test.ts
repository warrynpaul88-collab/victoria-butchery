import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_MAX_MESSAGE_LENGTH,
  CHAT_WINDOW_MAX_MESSAGES,
  CHAT_WINDOW_MS,
  countTotalUnreadForAdmin,
  detectNewIncomingCustomerMessages,
  formatWaitDuration,
  getChatWindowLimitStatus,
  getCooldownRemainingMs,
  mergeServerAndLocalMessages,
  pruneChatWindowTimestamps,
  sortConversationsNewestFirst,
  validateChatMessageText,
  validateChatStartForm,
} from './chatLogic';
import type { ChatConversation, ChatMessage } from '../types';

test('validateChatStartForm enforces valid customer name and Kenyan phone number', () => {
  const invalid = validateChatStartForm({ customerName: 'A', customerPhone: '1234' });
  assert.ok(invalid.customerName);
  assert.ok(invalid.customerPhone);

  const valid = validateChatStartForm({
    customerName: 'Wanjiku Kamau',
    customerPhone: '0719 888 245',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('validateChatMessageText rejects empty and over-limit (>600 char) messages', () => {
  assert.equal(validateChatMessageText('   ').valid, false);
  assert.equal(
    validateChatMessageText('a'.repeat(CHAT_MAX_MESSAGE_LENGTH + 1)).valid,
    false
  );
  const ok = validateChatMessageText('  Hello, do you have fresh goat ribs today?  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, 'Hello, do you have fresh goat ribs today?');
});

test('getCooldownRemainingMs enforces 3-second delay between customer messages', () => {
  assert.equal(getCooldownRemainingMs(null, 10000), 0);
  assert.equal(getCooldownRemainingMs(9000, 10200, 3000), 1800);
  assert.equal(getCooldownRemainingMs(7000, 10000, 3000), 0);
});

test('mergeServerAndLocalMessages deduplicates confirmed messages and preserves failed/sending ones', () => {
  const server: ChatMessage[] = [
    {
      id: 'm1',
      chatId: 'u1',
      senderUid: 'u1',
      senderRole: 'customer',
      senderName: 'David',
      text: 'Hi there',
      createdAtMs: 1000,
      deliveryStatus: 'sent',
    },
  ];
  const pending: ChatMessage[] = [
    {
      id: 'm1',
      chatId: 'u1',
      senderUid: 'u1',
      senderRole: 'customer',
      senderName: 'David',
      text: 'Hi there',
      createdAtMs: 1000,
      deliveryStatus: 'sending',
    },
    {
      id: 'm2',
      chatId: 'u1',
      senderUid: 'u1',
      senderRole: 'customer',
      senderName: 'David',
      text: 'Any beef fillet?',
      createdAtMs: 2000,
      deliveryStatus: 'failed',
      errorMessage: 'Network error',
    },
  ];

  const merged = mergeServerAndLocalMessages(server, pending);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'm1');
  assert.equal(merged[0].deliveryStatus, 'sent');
  assert.equal(merged[1].id, 'm2');
  assert.equal(merged[1].deliveryStatus, 'failed');
});

test('admin conversation sorting, total unread counts, and new-message alert detection work accurately', () => {
  const baseChat = (overrides: Partial<ChatConversation>): ChatConversation => ({
    id: 'c1',
    customerUid: 'c1',
    customerName: 'Amina',
    customerPhone: '0712345678',
    status: 'open',
    lastMessageText: 'Hello',
    lastMessageSender: 'customer',
    lastMessageAtMs: 1000,
    lastCustomerMessageAtMs: 1000,
    unreadByAdmin: 1,
    unreadByCustomer: 0,
    createdAtMs: 900,
    updatedAtMs: 1000,
    ...overrides,
  });

  const c1 = baseChat({ id: 'c1', lastMessageAtMs: 1000, unreadByAdmin: 1 });
  const c2 = baseChat({ id: 'c2', customerUid: 'c2', lastMessageAtMs: 5000, unreadByAdmin: 3 });

  const sorted = sortConversationsNewestFirst([c1, c2]);
  assert.equal(sorted[0].id, 'c2');
  assert.equal(countTotalUnreadForAdmin(sorted), 4);

  // Initial load must NOT trigger alerts
  assert.equal(detectNewIncomingCustomerMessages(null, sorted).length, 0);

  // Subsequent snapshot with increased unread on c2 triggers alert for c2 only
  const prevMap = new Map<string, number>([
    ['c1', 1],
    ['c2', 2],
  ]);
  const incoming = detectNewIncomingCustomerMessages(prevMap, sorted);
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].id, 'c2');
});

test('chat rolling window enforces 20 messages per 10 minutes and prunes expired timestamps', () => {
  const now = 1_000_000;
  const expired = now - CHAT_WINDOW_MS - 1000;
  const recent = Array.from({ length: 19 }, (_, idx) => now - (idx + 1) * 5000);

  const pruned = pruneChatWindowTimestamps([expired, ...recent], now);
  assert.equal(pruned.length, 19);

  const underCap = getChatWindowLimitStatus([expired, ...recent], now);
  assert.equal(underCap.allowed, true);
  assert.equal(underCap.remainingMessages, 1);
  assert.equal(underCap.retryAfterMs, 0);

  const atCapTimestamps = Array.from(
    { length: CHAT_WINDOW_MAX_MESSAGES },
    (_, idx) => now - (CHAT_WINDOW_MAX_MESSAGES - idx) * 10_000
  );
  const capped = getChatWindowLimitStatus(atCapTimestamps, now);
  assert.equal(capped.allowed, false);
  assert.equal(capped.remainingMessages, 0);
  assert.ok(capped.retryAfterMs > 0);

  assert.equal(formatWaitDuration(4500), '5s');
  assert.equal(formatWaitDuration(120_000), '2m');
  assert.equal(formatWaitDuration(125_000), '2m 5s');
});

