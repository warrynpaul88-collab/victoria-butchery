import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  MessageCircle,
  MessageSquareText,
  Phone,
  RotateCcw,
  Send,
} from 'lucide-react';
import { CHAT_MAX_MESSAGE_LENGTH, formatChatTimestamp } from '../lib/chatLogic';
import type { BrowserNotificationSupport } from '../lib/chatNotifications';
import type { ChatConversation, ChatMessage } from '../types';
import { ConversationsListSkeleton } from './AdminSkeletons';

type ConversationFilter = 'all' | 'open' | 'resolved';

interface AdminMessagesPanelProps {
  isFirebaseAdmin: boolean;
  conversations: ChatConversation[];
  selectedChatId: string | null;
  selectedConversation: ChatConversation | null;
  activeMessages: ChatMessage[];
  loadingConversations: boolean;
  listenerError: string | null;
  alertsEnabled: boolean;
  notificationPermission: BrowserNotificationSupport;
  onSelectChat: (chatId: string | null) => void;
  onEnableAlerts: () => Promise<{
    soundReady: boolean;
    permission: BrowserNotificationSupport;
  }>;
  onDisableAlerts: () => void;
  onSendReply: (chatId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  onRetryReply: (message: ChatMessage) => Promise<boolean>;
  onSetConversationStatus: (chatId: string, status: 'open' | 'resolved') => Promise<boolean>;
  onNotify: (message: string) => void;
}

function buildCustomerWhatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.startsWith('0')
    ? `254${digits.slice(1)}`
    : digits.startsWith('254')
    ? digits
    : digits;
  return `https://wa.me/${normalized}`;
}

export function AdminMessagesPanel({
  isFirebaseAdmin,
  conversations,
  selectedChatId,
  selectedConversation,
  activeMessages,
  loadingConversations,
  listenerError,
  alertsEnabled,
  notificationPermission,
  onSelectChat,
  onEnableAlerts,
  onDisableAlerts,
  onSendReply,
  onRetryReply,
  onSetConversationStatus,
  onNotify,
}: AdminMessagesPanelProps) {
  const [filter, setFilter] = useState<ConversationFilter>('all');
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, selectedChatId]);

  const filteredConversations = useMemo(() => {
    if (filter === 'all') return conversations;
    return conversations.filter((c) => c.status === filter);
  }, [conversations, filter]);

  if (!isFirebaseAdmin) {
    return (
      <div
        className="vb-admin-card rounded-2xl p-8 text-center max-w-xl mx-auto"
        data-testid="admin-messages-auth-gate"
      >
        <div className="w-12 h-12 rounded-full bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border border-[var(--brand-gold)]/40 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-[var(--text-primary)]">
          Approved Admin Account Required
        </h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
          Customer conversations are protected by Firebase security rules. Sign in with an approved admin email and password to access live chat.
        </p>
      </div>
    );
  }

  const handleToggleAlerts = async () => {
    if (alertsEnabled) {
      onDisableAlerts();
      onNotify('Live chat sound and browser notifications muted.');
      return;
    }
    const result = await onEnableAlerts();
    if (result.permission === 'granted') {
      onNotify('Live chat sound and browser notifications enabled.');
    } else if (result.permission === 'denied') {
      onNotify('Sound chime enabled. Browser notifications are blocked in your browser settings.');
    } else {
      onNotify('Live chat sound chime enabled.');
    }
  };

  const handleReplySubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedConversation) return;
    setReplyError(null);
    const res = await onSendReply(selectedConversation.id, replyText);
    if (!res.ok && res.error) {
      setReplyError(res.error);
      return;
    }
    setReplyText('');
  };

  const handleToggleResolved = async () => {
    if (!selectedConversation || updatingStatus) return;
    setUpdatingStatus(true);
    const nextStatus = selectedConversation.status === 'resolved' ? 'open' : 'resolved';
    const ok = await onSetConversationStatus(selectedConversation.id, nextStatus);
    setUpdatingStatus(false);
    if (ok) {
      onNotify(
        nextStatus === 'resolved'
          ? `Marked ${selectedConversation.customerName}'s chat as resolved.`
          : `Reopened ${selectedConversation.customerName}'s chat.`
      );
    } else {
      onNotify('Could not update conversation status. Please try again.');
    }
  };

  return (
    <div
      className="vb-admin-card rounded-2xl overflow-hidden"
      data-testid="admin-messages-panel"
    >
      {/* Top Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-4.5 h-4.5 text-[var(--brand-gold-light)]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-white">
            Customer Live Chat Inbox
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleAlerts()}
            data-testid="admin-alerts-toggle"
            className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              alertsEnabled
                ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]'
                : 'bg-white/10 text-white border-[var(--brand-gold)]/35 hover:bg-white/15'
            }`}
          >
            {alertsEnabled ? (
              <Bell className="w-3.5 h-3.5 text-white" aria-hidden="true" />
            ) : (
              <BellOff className="w-3.5 h-3.5 text-white/75" aria-hidden="true" />
            )}
            <span>
              {alertsEnabled
                ? notificationPermission === 'granted'
                  ? 'Alerts On (Sound + Browser)'
                  : 'Alerts On (Sound Only)'
                : 'Sound Muted (Enable Alerts)'}
            </span>
          </button>
        </div>
      </div>

      {listenerError && (
        <div className="px-5 py-3 bg-[var(--brand-surface-tint)] border-b border-[var(--brand-gold)]/30 text-xs font-medium text-[var(--text-error)]">
          {listenerError}
        </div>
      )}

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Conversation List Column */}
        <div
          className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] flex flex-col bg-[var(--bg-canvas)] ${
            selectedConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center gap-1.5">
            {(['all', 'open', 'resolved'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[44px] px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)] max-h-[540px]">
            {loadingConversations ? (
              <ConversationsListSkeleton />
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                No {filter === 'all' ? '' : filter} customer conversations yet.
              </div>
            ) : (
              filteredConversations.map((chat) => {
                const isSelected = chat.id === selectedChatId;
                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    data-testid={`admin-chat-item-${chat.id}`}
                    className={`w-full min-h-[64px] text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brand-surface-tint)] ring-1 ring-inset ring-[var(--brand-gold)]/55'
                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {chat.customerName}
                        </p>
                        <p className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">
                          {chat.customerPhone}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {formatChatTimestamp(chat.lastMessageAtMs)}
                        </span>
                        {chat.unreadByAdmin > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-mono tabular-nums font-bold inline-flex items-center justify-center admin-unread-badge-pulse">
                            {chat.unreadByAdmin}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {chat.lastMessageText || 'Started a conversation'}
                      </p>
                      <span
                        className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full transition-colors duration-300 ${
                          chat.status === 'resolved'
                            ? 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                            : 'bg-[#15803D]/15 dark:bg-[#14532D]/40 text-[#15803D] dark:text-[#86EFAC]'
                        }`}
                      >
                        {chat.status === 'resolved' ? 'Resolved' : 'Open'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread Column */}
        <div
          className={`lg:col-span-8 flex flex-col bg-[var(--bg-canvas)] ${
            selectedConversation ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-[var(--text-muted)]">
              <MessageSquareText className="w-8 h-8 mb-3" aria-hidden="true" />
              <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Select a conversation
              </p>
              <p className="mt-1 text-xs max-w-xs">
                Click any customer chat on the left to view messages, reply in real time, or mark it resolved.
              </p>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectChat(null)}
                    aria-label="Back to conversations list"
                    className="lg:hidden min-w-[44px] min-h-[44px] p-2 rounded-full border border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {selectedConversation.customerName}
                      </h3>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          selectedConversation.status === 'resolved'
                            ? 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                            : 'bg-[#15803D]/15 dark:bg-[#14532D]/40 text-[#15803D] dark:text-[#86EFAC]'
                        }`}
                      >
                        {selectedConversation.status === 'resolved' ? 'Resolved' : 'Open'}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <a
                        href={`tel:${selectedConversation.customerPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 font-mono hover:text-[var(--brand-accent-ink)]"
                      >
                        <Phone className="w-3 h-3" aria-hidden="true" />
                        <span>{selectedConversation.customerPhone}</span>
                      </a>
                      <a
                        href={buildCustomerWhatsAppLink(selectedConversation.customerPhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--brand-accent-ink)] font-semibold hover:underline"
                      >
                        <MessageCircle className="w-3 h-3" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => void handleToggleResolved()}
                  data-testid="admin-chat-resolve-toggle"
                  className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedConversation.status === 'resolved'
                      ? 'vb-btn-outline'
                      : 'vb-btn-primary border-transparent'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {selectedConversation.status === 'resolved'
                      ? 'Reopen conversation'
                      : 'Mark as resolved'}
                  </span>
                </button>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[420px]">
                {activeMessages.length === 0 ? (
                  <p className="text-center text-xs text-[var(--text-muted)] py-8">
                    Customer started the chat but has not sent a message yet.
                  </p>
                ) : (
                  activeMessages.map((msg) => {
                    const isAdminMsg = msg.senderRole === 'admin';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                      >
                        <span className="mb-1 px-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                          {isAdminMsg ? msg.senderName || 'Admin' : selectedConversation.customerName}
                        </span>
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap shadow-2xs ${
                            isAdminMsg
                              ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/45 rounded-br-sm'
                              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-bl-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span>{formatChatTimestamp(msg.createdAtMs)}</span>
                          {isAdminMsg && msg.deliveryStatus === 'sending' && (
                            <span className="inline-flex items-center gap-1 text-[var(--brand-accent-ink)]">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>Sending</span>
                            </span>
                          )}
                          {isAdminMsg && msg.deliveryStatus === 'sent' && (
                            <span className="inline-flex items-center gap-0.5 text-[var(--text-secondary)]">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Sent</span>
                            </span>
                          )}
                          {isAdminMsg && msg.deliveryStatus === 'failed' && (
                            <button
                              type="button"
                              onClick={() => void onRetryReply(msg)}
                              className="inline-flex items-center gap-1 text-[var(--text-error)] font-semibold hover:underline cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Failed, retry</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Admin Reply Composer */}
              <form
                onSubmit={handleReplySubmit}
                className="p-3.5 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] transition-colors duration-200"
              >
                {replyError && (
                  <p className="mb-2 text-xs font-medium text-[var(--text-error)]" role="alert">
                    {replyError}
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    maxLength={CHAT_MAX_MESSAGE_LENGTH}
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      if (replyError) setReplyError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleReplySubmit();
                      }
                    }}
                    placeholder={`Reply to ${selectedConversation.customerName}...`}
                    className="vb-input flex-1 px-3.5 py-2.5 text-sm rounded-xl resize-none"
                  />
                  <button
                    type="submit"
                    disabled={replyText.trim().length === 0}
                    className="vb-btn-primary min-h-[44px] px-5 text-sm disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Reply</span>
                  </button>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>Enter to send · Shift+Enter for new line</span>
                  <span className="font-mono tabular-nums">
                    {CHAT_MAX_MESSAGE_LENGTH - replyText.length} left
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
