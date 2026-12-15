import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  increment,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  countTotalUnreadForAdmin,
  createChatMessageId,
  detectNewIncomingCustomerMessages,
  mergeServerAndLocalMessages,
  sortConversationsNewestFirst,
  validateChatMessageText,
} from '../lib/chatLogic';
import {
  getBrowserNotificationPermission,
  playAdminChatChime,
  primeAdminAlertSound,
  requestBrowserNotificationPermission,
  showAdminBrowserNotification,
  type BrowserNotificationSupport,
} from '../lib/chatNotifications';
import { db } from '../lib/firebase';
import type { ChatConversation, ChatMessage } from '../types';

const ADMIN_ALERTS_STORAGE_KEY = 'vbl.admin.chat.alerts.v1';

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

function mapConversationDoc(id: string, data: Record<string, unknown>): ChatConversation {
  const now = Date.now();
  return {
    id,
    customerUid: String(data.customerUid ?? id),
    customerName: String(data.customerName ?? 'Customer'),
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

interface UseAdminChatsOptions {
  isFirebaseAdmin: boolean;
  firebaseUser: User | null;
  soundMuted?: boolean;
  onNewCustomerMessages?: (chats: ChatConversation[]) => void;
  onOpenMessagesTab?: (chatId: string) => void;
}

export function useAdminChats({
  isFirebaseAdmin,
  firebaseUser,
  soundMuted = false,
  onNewCustomerMessages,
  onOpenMessagesTab,
}: UseAdminChatsOptions) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [serverMessages, setServerMessages] = useState<ChatMessage[]>([]);
  const [localPendingMessages, setLocalPendingMessages] = useState<ChatMessage[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [listenerError, setListenerError] = useState<string | null>(null);

  // Admin opt-in alerts (strictly disabled until admin clicks Enable)
  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_ALERTS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationSupport>(() => getBrowserNotificationPermission());

  const [liveChatsConnected, setLiveChatsConnected] = useState(false);

  const previousUnreadMapRef = useRef<Map<string, number> | null>(null);
  const isInitialChatsSnapshotRef = useRef(true);
  const alertsEnabledRef = useRef(alertsEnabled);
  const soundMutedRef = useRef(soundMuted);
  const onNewCustomerMessagesRef = useRef(onNewCustomerMessages);
  const onOpenMessagesTabRef = useRef(onOpenMessagesTab);

  useEffect(() => {
    alertsEnabledRef.current = alertsEnabled;
  }, [alertsEnabled]);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
  }, [soundMuted]);

  useEffect(() => {
    onNewCustomerMessagesRef.current = onNewCustomerMessages;
  }, [onNewCustomerMessages]);

  useEffect(() => {
    onOpenMessagesTabRef.current = onOpenMessagesTab;
  }, [onOpenMessagesTab]);

  // Subscribe to /chats newest-first ONLY when authenticated as an approved non-anonymous admin
  useEffect(() => {
    if (!isFirebaseAdmin || !firebaseUser || firebaseUser.isAnonymous) {
      setConversations([]);
      setSelectedChatId(null);
      setServerMessages([]);
      setLocalPendingMessages([]);
      setLiveChatsConnected(false);
      previousUnreadMapRef.current = null;
      isInitialChatsSnapshotRef.current = true;
      return;
    }

    setLoadingConversations(true);
    setListenerError(null);
    isInitialChatsSnapshotRef.current = true;

    const chatsQuery = query(
      collection(db, 'chats'),
      orderBy('lastMessageAt', 'desc'),
      limit(40)
    );

    const unsubscribe = onSnapshot(
      chatsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        setLoadingConversations(false);
        setListenerError(null);
        setLiveChatsConnected(!snapshot.metadata.fromCache);
        const mapped = sortConversationsNewestFirst(
          snapshot.docs.map((snap) =>
            mapConversationDoc(snap.id, snap.data() as Record<string, unknown>)
          )
        );

        let newlyIncoming: ChatConversation[] = [];
        if (isInitialChatsSnapshotRef.current) {
          isInitialChatsSnapshotRef.current = false;
        } else {
          const changedIds = new Set<string>();
          for (const change of snapshot.docChanges()) {
            if (change.type === 'added' || change.type === 'modified') {
              changedIds.add(change.doc.id);
            }
          }
          const detectedByUnread = detectNewIncomingCustomerMessages(
            previousUnreadMapRef.current,
            mapped
          );
          const detectedIds = new Set(detectedByUnread.map((c) => c.id));
          newlyIncoming = mapped.filter(
            (c) =>
              detectedIds.has(c.id) ||
              (changedIds.has(c.id) &&
                c.lastMessageSender === 'customer' &&
                c.unreadByAdmin > (previousUnreadMapRef.current?.get(c.id) ?? 0))
          );
        }

        if (newlyIncoming.length > 0) {
          onNewCustomerMessagesRef.current?.(newlyIncoming);
          if (!soundMutedRef.current) {
            playAdminChatChime();
          }
          if (alertsEnabledRef.current) {
            const latest = newlyIncoming[0];
            showAdminBrowserNotification(
              latest.customerName,
              latest.lastMessageText || 'Sent a new message',
              () => {
                setSelectedChatId(latest.id);
                onOpenMessagesTabRef.current?.(latest.id);
              }
            );
          }
        }

        const nextUnreadMap = new Map<string, number>();
        for (const chat of mapped) {
          nextUnreadMap.set(chat.id, chat.unreadByAdmin);
        }
        previousUnreadMapRef.current = nextUnreadMap;
        setConversations(mapped);
      },
      (error) => {
        setLoadingConversations(false);
        setLiveChatsConnected(false);
        setListenerError(
          error instanceof Error
            ? 'Unable to load customer messages. Verify your Google admin account permissions.'
            : 'Unable to load customer messages.'
        );
      }
    );

    return unsubscribe;
  }, [isFirebaseAdmin, firebaseUser]);

  // Subscribe to the selected conversation's messages
  useEffect(() => {
    if (!isFirebaseAdmin || !firebaseUser || firebaseUser.isAnonymous || !selectedChatId) {
      setServerMessages([]);
      setLocalPendingMessages([]);
      return;
    }

    const msgQuery = query(
      collection(db, 'chats', selectedChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(100)
    );

    const unsubscribe = onSnapshot(
      msgQuery,
      (snapshot) => {
        const mapped: ChatMessage[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            chatId: String(d.chatId ?? selectedChatId),
            senderUid: String(d.senderUid ?? ''),
            senderRole: d.senderRole === 'admin' ? 'admin' : 'customer',
            senderName: String(d.senderName ?? ''),
            text: String(d.text ?? ''),
            createdAtMs: toMs(d.createdAt, Date.now()),
            deliveryStatus: 'sent',
          };
        });
        setServerMessages(mapped);

        const confirmedIds = new Set(mapped.map((m) => m.id));
        setLocalPendingMessages((prev) =>
          prev.filter((m) => m.chatId === selectedChatId && !confirmedIds.has(m.id))
        );
      },
      () => {
        // Handled cleanly
      }
    );

    return unsubscribe;
  }, [isFirebaseAdmin, firebaseUser, selectedChatId]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedChatId) ?? null,
    [conversations, selectedChatId]
  );

  // Mark selected chat read for admin (only if unreadByAdmin > 0 to avoid extra Firestore writes)
  useEffect(() => {
    if (!isFirebaseAdmin || !selectedConversation) return;
    if (selectedConversation.unreadByAdmin <= 0) return;

    updateDoc(doc(db, 'chats', selectedConversation.id), {
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Non-blocking
    });
  }, [isFirebaseAdmin, selectedConversation?.id, selectedConversation?.unreadByAdmin]);

  const activeMessages = useMemo(
    () =>
      mergeServerAndLocalMessages(
        serverMessages,
        localPendingMessages.filter((m) => m.chatId === selectedChatId)
      ),
    [serverMessages, localPendingMessages, selectedChatId]
  );

  const totalUnreadCount = useMemo(
    () => countTotalUnreadForAdmin(conversations),
    [conversations]
  );

  const dispatchAdminReply = useCallback(
    async (chatId: string, messageId: string, trimmedText: string): Promise<boolean> => {
      if (!isFirebaseAdmin || !firebaseUser || firebaseUser.isAnonymous) return false;

      const senderName = (
        firebaseUser.displayName ||
        'Victoria Butcheries Team'
      )
        .trim()
        .slice(0, 100);

      const optimisticMessage: ChatMessage = {
        id: messageId,
        chatId,
        senderUid: firebaseUser.uid,
        senderRole: 'admin',
        senderName,
        text: trimmedText,
        createdAtMs: Date.now(),
        deliveryStatus: 'sending',
      };

      setLocalPendingMessages((prev) => {
        const withoutOld = prev.filter((m) => m.id !== messageId);
        return [...withoutOld, optimisticMessage];
      });

      try {
        const batch = writeBatch(db);
        const chatRef = doc(db, 'chats', chatId);
        const msgRef = doc(db, 'chats', chatId, 'messages', messageId);

        batch.set(msgRef, {
          id: messageId,
          chatId,
          senderUid: firebaseUser.uid,
          senderRole: 'admin',
          senderName,
          text: trimmedText,
          createdAt: serverTimestamp(),
        });

        batch.update(chatRef, {
          lastMessageText: trimmedText,
          lastMessageSender: 'admin',
          lastMessageAt: serverTimestamp(),
          unreadByAdmin: 0,
          unreadByCustomer: increment(1),
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        setLocalPendingMessages((prev) => prev.filter((m) => m.id !== messageId));
        return true;
      } catch {
        setLocalPendingMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  deliveryStatus: 'failed',
                  errorMessage: 'Failed to send reply. Tap Retry.',
                }
              : m
          )
        );
        return false;
      }
    },
    [firebaseUser, isFirebaseAdmin]
  );

  const sendAdminReply = useCallback(
    async (chatId: string, rawText: string): Promise<{ ok: boolean; error?: string }> => {
      const check = validateChatMessageText(rawText);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      const ok = await dispatchAdminReply(chatId, createChatMessageId(), check.trimmed);
      return { ok };
    },
    [dispatchAdminReply]
  );

  const retryAdminReply = useCallback(
    async (failedMessage: ChatMessage): Promise<boolean> => {
      return dispatchAdminReply(failedMessage.chatId, failedMessage.id, failedMessage.text);
    },
    [dispatchAdminReply]
  );

  const setConversationStatus = useCallback(
    async (chatId: string, nextStatus: 'open' | 'resolved'): Promise<boolean> => {
      if (!isFirebaseAdmin || !firebaseUser || firebaseUser.isAnonymous) return false;
      try {
        await updateDoc(doc(db, 'chats', chatId), {
          status: nextStatus,
          unreadByAdmin: 0,
          updatedAt: serverTimestamp(),
        });
        return true;
      } catch {
        return false;
      }
    },
    [firebaseUser, isFirebaseAdmin]
  );

  const enableAlerts = useCallback(async (): Promise<{
    soundReady: boolean;
    permission: BrowserNotificationSupport;
  }> => {
    const soundReady = await primeAdminAlertSound();
    const permission = await requestBrowserNotificationPermission();
    setNotificationPermission(permission);
    setAlertsEnabled(true);
    try {
      localStorage.setItem(ADMIN_ALERTS_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    if (soundReady) {
      playAdminChatChime();
    }
    return { soundReady, permission };
  }, []);

  const disableAlerts = useCallback(() => {
    setAlertsEnabled(false);
    try {
      localStorage.setItem(ADMIN_ALERTS_STORAGE_KEY, 'false');
    } catch {
      // ignore
    }
  }, []);

  return {
    conversations,
    selectedChatId,
    setSelectedChatId,
    selectedConversation,
    activeMessages,
    totalUnreadCount,
    loadingConversations,
    liveChatsConnected,
    listenerError,
    alertsEnabled,
    notificationPermission,
    enableAlerts,
    disableAlerts,
    sendAdminReply,
    retryAdminReply,
    setConversationStatus,
  };
}
