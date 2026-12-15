import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  increment,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CHAT_COOLDOWN_MS,
  CHAT_WINDOW_MAX_MESSAGES,
  CHAT_WINDOW_MS,
  createChatMessageId,
  formatWaitDuration,
  getChatWindowLimitStatus,
  getCooldownRemainingMs,
  mergeServerAndLocalMessages,
  pruneChatWindowTimestamps,
  validateChatMessageText,
  validateChatStartForm,
} from '../lib/chatLogic';
import { auth, db, signInCustomerAnonymously } from '../lib/firebase';
import type {
  ChatConversation,
  ChatMessage,
  ChatStartFormInput,
  ChatStartValidationErrors,
} from '../types';

const CHAT_PROFILE_STORAGE_KEY = 'vbl.chat.profile.v1';
const CHAT_WINDOW_TIMESTAMPS_KEY = 'vbl.chat.windowTimestamps.v1';

interface StoredChatProfile {
  customerName: string;
  customerPhone: string;
}

function readWindowTimestamps(): number[] {
  try {
    const raw = localStorage.getItem(CHAT_WINDOW_TIMESTAMPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneChatWindowTimestamps(
      parsed.filter((val): val is number => typeof val === 'number')
    );
  } catch {
    return [];
  }
}

function writeWindowTimestamps(timestamps: number[]): void {
  try {
    localStorage.setItem(CHAT_WINDOW_TIMESTAMPS_KEY, JSON.stringify(timestamps));
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredProfile(): StoredChatProfile | null {
  try {
    const raw = localStorage.getItem(CHAT_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredChatProfile>;
    if (typeof parsed.customerName === 'string' && typeof parsed.customerPhone === 'string') {
      return {
        customerName: parsed.customerName,
        customerPhone: parsed.customerPhone,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredProfile(profile: StoredChatProfile): void {
  try {
    localStorage.setItem(CHAT_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function toMs(value: unknown, fallback: number = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

function mapChatDoc(id: string, data: Record<string, unknown>): ChatConversation {
  const now = Date.now();
  return {
    id,
    customerUid: String(data.customerUid ?? id),
    customerName: String(data.customerName ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    status: data.status === 'resolved' ? 'resolved' : 'open',
    lastMessageText: String(data.lastMessageText ?? ''),
    lastMessageSender:
      data.lastMessageSender === 'admin' || data.lastMessageSender === 'customer'
        ? data.lastMessageSender
        : 'system',
    lastMessageAtMs: toMs(data.lastMessageAt, now),
    lastCustomerMessageAtMs: toMs(data.lastCustomerMessageAt, now),
    unreadByAdmin: Number(data.unreadByAdmin ?? 0),
    unreadByCustomer: Number(data.unreadByCustomer ?? 0),
    createdAtMs: toMs(data.createdAt, now),
    updatedAtMs: toMs(data.updatedAt, now),
  };
}

function classifyChatError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const message = error instanceof Error ? error.message : String(error);

  if (
    code.includes('operation-not-allowed') ||
    code.includes('admin-restricted-operation') ||
    message.includes('OPERATION_NOT_ALLOWED') ||
    message.includes('ADMIN_ONLY_OPERATION')
  ) {
    return 'Live chat is temporarily unavailable right now. Please message us on WhatsApp or call us directly for quick assistance.';
  }
  if (code.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
    return 'Please wait a few seconds before sending another message, or contact us by phone or WhatsApp.';
  }
  if (code.includes('unavailable') || message.toLowerCase().includes('network')) {
    return 'Connection lost. Tap Retry to send again.';
  }
  return 'Could not send message. Tap Retry to try again.';
}

export function useCustomerChat(isChatPanelOpen: boolean) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [serverMessages, setServerMessages] = useState<ChatMessage[]>([]);
  const [localPendingMessages, setLocalPendingMessages] = useState<ChatMessage[]>([]);
  const [storedProfile, setStoredProfile] = useState<StoredChatProfile | null>(() =>
    readStoredProfile()
  );
  const [startingChat, setStartingChat] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [lastSentAtMs, setLastSentAtMs] = useState<number | null>(null);
  const [cooldownRemainingMs, setCooldownRemainingMs] = useState(0);
  const [windowTimestamps, setWindowTimestamps] = useState<number[]>(() =>
    readWindowTimestamps()
  );
  const [windowLimitRemainingMs, setWindowLimitRemainingMs] = useState(0);

  const markingReadRef = useRef(false);

  // Track Firebase auth session (restores existing anonymous session across page refreshes)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to customer's own chat document & messages whenever signed in
  useEffect(() => {
    if (!authReady || !authUser) {
      setConversation(null);
      setServerMessages([]);
      return;
    }

    const uid = authUser.uid;
    const chatRef = doc(db, 'chats', uid);
    const messagesQuery = query(
      collection(db, 'chats', uid, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(80)
    );

    const unsubChat = onSnapshot(
      chatRef,
      (snap) => {
        if (!snap.exists()) {
          setConversation(null);
          return;
        }
        const mapped = mapChatDoc(snap.id, snap.data() as Record<string, unknown>);
        setConversation(mapped);
        if (mapped.customerName && mapped.customerPhone) {
          const nextProfile = {
            customerName: mapped.customerName,
            customerPhone: mapped.customerPhone,
          };
          setStoredProfile(nextProfile);
          writeStoredProfile(nextProfile);
        }
      },
      () => {
        // Keep UI calm if chat does not exist or offline
      }
    );

    const unsubMessages = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const mapped: ChatMessage[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            chatId: String(d.chatId ?? uid),
            senderUid: String(d.senderUid ?? ''),
            senderRole: d.senderRole === 'admin' ? 'admin' : 'customer',
            senderName: String(d.senderName ?? ''),
            text: String(d.text ?? ''),
            createdAtMs: toMs(d.createdAt, Date.now()),
            deliveryStatus: 'sent',
          };
        });
        setServerMessages(mapped);

        // Clear any local pending items that Firestore has now confirmed
        const confirmedIds = new Set(mapped.map((m) => m.id));
        setLocalPendingMessages((prev) => prev.filter((m) => !confirmedIds.has(m.id)));
      },
      () => {
        // Ignore transient offline snapshot errors
      }
    );

    return () => {
      unsubChat();
      unsubMessages();
    };
  }, [authReady, authUser]);

  // Clear customer's unread counter when chat window is actively open
  useEffect(() => {
    if (!isChatPanelOpen || !authUser || !conversation) return;
    if (conversation.unreadByCustomer <= 0 || markingReadRef.current) return;

    markingReadRef.current = true;
    updateDoc(doc(db, 'chats', authUser.uid), {
      unreadByCustomer: 0,
      updatedAt: serverTimestamp(),
    })
      .catch(() => {
        // Non-blocking
      })
      .finally(() => {
        markingReadRef.current = false;
      });
  }, [isChatPanelOpen, authUser, conversation]);

  // Cooldown countdown ticker (every 250ms while cooling down)
  useEffect(() => {
    if (!lastSentAtMs) {
      setCooldownRemainingMs(0);
      return;
    }
    const updateRemaining = () => {
      const remaining = getCooldownRemainingMs(lastSentAtMs, Date.now(), CHAT_COOLDOWN_MS);
      setCooldownRemainingMs(remaining);
      return remaining;
    };

    if (updateRemaining() <= 0) return;

    const timer = window.setInterval(() => {
      const left = updateRemaining();
      if (left <= 0) {
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [lastSentAtMs]);

  // Rolling 10-minute message cap countdown ticker
  useEffect(() => {
    const syncWindowLimit = () => {
      const status = getChatWindowLimitStatus(
        windowTimestamps,
        Date.now(),
        CHAT_WINDOW_MAX_MESSAGES,
        CHAT_WINDOW_MS
      );
      setWindowLimitRemainingMs(status.retryAfterMs);
      return status.retryAfterMs;
    };

    if (syncWindowLimit() <= 0) return;

    const timer = window.setInterval(() => {
      const left = syncWindowLimit();
      if (left <= 0) {
        setWindowTimestamps((prev) => {
          const pruned = pruneChatWindowTimestamps(prev, Date.now(), CHAT_WINDOW_MS);
          writeWindowTimestamps(pruned);
          return pruned;
        });
        window.clearInterval(timer);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [windowTimestamps]);

  const messages = useMemo(
    () => mergeServerAndLocalMessages(serverMessages, localPendingMessages),
    [serverMessages, localPendingMessages]
  );

  // Start chat after customer submits Name & Phone
  const startChat = useCallback(
    async (
      input: ChatStartFormInput
    ): Promise<{ ok: boolean; errors?: ChatStartValidationErrors }> => {
      const errors = validateChatStartForm(input);
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }

      const cleanName = input.customerName.trim().slice(0, 100);
      const cleanPhone = input.customerPhone.trim().slice(0, 24);

      setStartingChat(true);
      setSetupError(null);

      try {
        let activeUser = auth.currentUser;
        if (!activeUser) {
          const cred = await signInCustomerAnonymously();
          activeUser = cred.user;
          setAuthUser(activeUser);
        }

        const uid = activeUser.uid;
        const chatRef = doc(db, 'chats', uid);
        const existingSnap = await getDoc(chatRef);

        if (existingSnap.exists()) {
          await updateDoc(chatRef, {
            customerName: cleanName,
            customerPhone: cleanPhone,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(chatRef, {
            customerUid: uid,
            customerName: cleanName,
            customerPhone: cleanPhone,
            status: 'open',
            lastMessageText: '',
            lastMessageSender: 'system',
            lastMessageAt: serverTimestamp(),
            lastCustomerMessageAt: serverTimestamp(),
            unreadByAdmin: 0,
            unreadByCustomer: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const nextProfile = { customerName: cleanName, customerPhone: cleanPhone };
        setStoredProfile(nextProfile);
        writeStoredProfile(nextProfile);
        return { ok: true };
      } catch (error) {
        setSetupError(classifyChatError(error));
        return { ok: false };
      } finally {
        setStartingChat(false);
      }
    },
    []
  );

  // Atomic batch write for sending or retrying a customer message
  const dispatchCustomerMessage = useCallback(
    async (messageId: string, trimmedText: string): Promise<boolean> => {
      const activeUser = auth.currentUser;
      if (!activeUser) {
        setSetupError('Please enter your name and phone number to start chatting.');
        return false;
      }

      const uid = activeUser.uid;
      const senderName = (
        conversation?.customerName ||
        storedProfile?.customerName ||
        'Customer'
      )
        .trim()
        .slice(0, 100);

      const nowMs = Date.now();
      const optimisticMessage: ChatMessage = {
        id: messageId,
        chatId: uid,
        senderUid: uid,
        senderRole: 'customer',
        senderName,
        text: trimmedText,
        createdAtMs: nowMs,
        deliveryStatus: 'sending',
      };

      setLocalPendingMessages((prev) => {
        const withoutOld = prev.filter((m) => m.id !== messageId);
        return [...withoutOld, optimisticMessage];
      });

      try {
        const batch = writeBatch(db);
        const chatRef = doc(db, 'chats', uid);
        const msgRef = doc(db, 'chats', uid, 'messages', messageId);

        batch.set(msgRef, {
          id: messageId,
          chatId: uid,
          senderUid: uid,
          senderRole: 'customer',
          senderName,
          text: trimmedText,
          createdAt: serverTimestamp(),
        });

        // Customer sending a message automatically reopens a resolved conversation
        batch.update(chatRef, {
          lastMessageText: trimmedText,
          lastMessageSender: 'customer',
          lastMessageAt: serverTimestamp(),
          lastCustomerMessageAt: serverTimestamp(),
          unreadByAdmin: increment(1),
          unreadByCustomer: 0,
          status: 'open',
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        const sentNow = Date.now();
        setLastSentAtMs(sentNow);
        setWindowTimestamps((prev) => {
          const updated = pruneChatWindowTimestamps(
            [...prev, sentNow],
            sentNow,
            CHAT_WINDOW_MS
          );
          writeWindowTimestamps(updated);
          return updated;
        });
        setLocalPendingMessages((prev) => prev.filter((m) => m.id !== messageId));
        return true;
      } catch (error) {
        const friendlyError = classifyChatError(error);
        setLocalPendingMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, deliveryStatus: 'failed', errorMessage: friendlyError }
              : m
          )
        );
        return false;
      }
    },
    [conversation?.customerName, storedProfile?.customerName]
  );

  const sendMessage = useCallback(
    async (rawText: string): Promise<{ ok: boolean; error?: string }> => {
      const check = validateChatMessageText(rawText);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }

      const nowMs = Date.now();
      const remaining = getCooldownRemainingMs(lastSentAtMs, nowMs, CHAT_COOLDOWN_MS);
      if (remaining > 0) {
        const secs = Math.ceil(remaining / 1000);
        return {
          ok: false,
          error: `Please wait ${secs}s before sending another message.`,
        };
      }

      const windowStatus = getChatWindowLimitStatus(
        windowTimestamps,
        nowMs,
        CHAT_WINDOW_MAX_MESSAGES,
        CHAT_WINDOW_MS
      );
      if (!windowStatus.allowed) {
        setWindowLimitRemainingMs(windowStatus.retryAfterMs);
        return {
          ok: false,
          error: `You have sent ${CHAT_WINDOW_MAX_MESSAGES} messages in the last 10 minutes. Please wait ${formatWaitDuration(windowStatus.retryAfterMs)} or reach us on WhatsApp / phone.`,
        };
      }

      const msgId = createChatMessageId(nowMs);
      const ok = await dispatchCustomerMessage(msgId, check.trimmed);
      return { ok };
    },
    [dispatchCustomerMessage, lastSentAtMs, windowTimestamps]
  );

  const retryMessage = useCallback(
    async (failedMessage: ChatMessage): Promise<boolean> => {
      const nowMs = Date.now();
      const remaining = getCooldownRemainingMs(lastSentAtMs, nowMs, CHAT_COOLDOWN_MS);
      if (remaining > 0) return false;
      const windowStatus = getChatWindowLimitStatus(
        windowTimestamps,
        nowMs,
        CHAT_WINDOW_MAX_MESSAGES,
        CHAT_WINDOW_MS
      );
      if (!windowStatus.allowed) {
        setWindowLimitRemainingMs(windowStatus.retryAfterMs);
        return false;
      }
      return dispatchCustomerMessage(failedMessage.id, failedMessage.text);
    },
    [dispatchCustomerMessage, lastSentAtMs, windowTimestamps]
  );

  const hasActiveConversation = Boolean(authUser && conversation);
  const unreadCount = conversation?.unreadByCustomer ?? 0;

  return {
    authReady,
    hasActiveConversation,
    conversation,
    messages,
    storedProfile,
    startingChat,
    setupError,
    cooldownRemainingMs,
    windowLimitRemainingMs,
    unreadCount,
    clearSetupError: () => setSetupError(null),
    startChat,
    sendMessage,
    retryMessage,
  };
}
