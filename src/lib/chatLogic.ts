import type {
  ChatConversation,
  ChatMessage,
  ChatStartFormInput,
  ChatStartValidationErrors,
} from '../types';

export const CHAT_MAX_MESSAGE_LENGTH = 600;
export const CHAT_COOLDOWN_MS = 3000;

export function validateChatStartForm(
  input: ChatStartFormInput
): ChatStartValidationErrors {
  const errors: ChatStartValidationErrors = {};
  const cleanName = input.customerName.trim();
  if (cleanName.length < 2 || cleanName.length > 100) {
    errors.customerName = 'Please enter your name (at least 2 characters).';
  }
  const cleanedPhone = input.customerPhone.replace(/[\s\-()]/g, '');
  if (!/^(?:\+?254|0)[17]\d{8}$/.test(cleanedPhone)) {
    errors.customerPhone = 'Enter a valid Kenyan phone number (e.g. 0719 888 245).';
  }
  return errors;
}

export function validateChatMessageText(
  text: string
): { valid: boolean; trimmed: string; error?: string } {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { valid: false, trimmed, error: 'Type a message before sending.' };
  }
  if (trimmed.length > CHAT_MAX_MESSAGE_LENGTH) {
    return {
      valid: false,
      trimmed: trimmed.slice(0, CHAT_MAX_MESSAGE_LENGTH),
      error: `Messages must be ${CHAT_MAX_MESSAGE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, trimmed };
}

export function getCooldownRemainingMs(
  lastSentAtMs: number | null,
  nowMs: number,
  cooldownMs: number = CHAT_COOLDOWN_MS
): number {
  if (!lastSentAtMs || !Number.isFinite(lastSentAtMs)) return 0;
  const elapsed = nowMs - lastSentAtMs;
  if (elapsed >= cooldownMs) return 0;
  return Math.max(0, cooldownMs - elapsed);
}

/**
 * Merges Firestore-confirmed messages with optimistic/failed local messages,
 * deduplicating by message ID and sorting chronologically.
 */
export function mergeServerAndLocalMessages(
  serverMessages: ChatMessage[],
  localPending: ChatMessage[]
): ChatMessage[] {
  const serverIds = new Set(serverMessages.map((msg) => msg.id));
  const unresolvedLocal = localPending.filter((msg) => !serverIds.has(msg.id));
  return [...serverMessages, ...unresolvedLocal].sort(
    (a, b) => a.createdAtMs - b.createdAtMs
  );
}

export function sortConversationsNewestFirst(
  conversations: ChatConversation[]
): ChatConversation[] {
  return [...conversations].sort(
    (a, b) => b.lastMessageAtMs - a.lastMessageAtMs
  );
}

export function countTotalUnreadForAdmin(
  conversations: ChatConversation[]
): number {
  return conversations.reduce(
    (sum, chat) => sum + Math.max(0, chat.unreadByAdmin),
    0
  );
}

/**
 * Detects conversations that received new unread customer messages since the
 * previous snapshot. Returns an empty list on initial load (`previousMap === null`)
 * so opening the admin dashboard never replays alerts for old messages.
 */
export function detectNewIncomingCustomerMessages(
  previousUnreadByChat: Map<string, number> | null,
  nextConversations: ChatConversation[]
): ChatConversation[] {
  if (previousUnreadByChat === null) return [];
  return nextConversations.filter((chat) => {
    if (chat.lastMessageSender !== 'customer') return false;
    const prevUnread = previousUnreadByChat.get(chat.id) ?? 0;
    return chat.unreadByAdmin > prevUnread;
  });
}

export function formatChatTimestamp(
  timestampMs: number,
  nowMs: number = Date.now()
): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  const date = new Date(timestampMs);
  const now = new Date(nowMs);
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString('en-KE', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function createChatMessageId(nowMs: number = Date.now()): string {
  return `msg-${nowMs}-${Math.random().toString(36).slice(2, 8)}`;
}
