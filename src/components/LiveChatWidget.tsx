import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Mail,
  MessageCircle,
  MessageSquareText,
  Phone,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { useCustomerChat } from '../hooks/useCustomerChat';
import {
  buildWhatsAppInquiryUrl,
  BUSINESS_INFO,
  isHoneypotTriggered,
} from '../lib/butcheryLogic';
import {
  CHAT_MAX_MESSAGE_LENGTH,
  formatChatTimestamp,
  formatWaitDuration,
} from '../lib/chatLogic';
import type { ChatStartValidationErrors } from '../types';
import { BrandEmblem } from './BrandEmblem';
import { FloatingWhatsAppButton } from './FloatingWhatsAppButton';

type WidgetView = 'closed' | 'menu' | 'chat';

export function LiveChatWidget() {
  const [view, setView] = useState<WidgetView>('closed');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [startWebsiteTrap, setStartWebsiteTrap] = useState('');
  const [formErrors, setFormErrors] = useState<ChatStartValidationErrors>({});
  const [draftMessage, setDraftMessage] = useState('');
  const [composerWebsiteTrap, setComposerWebsiteTrap] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);

  const [mobileViewport, setMobileViewport] = useState<{
    isMobile: boolean;
    height: number;
    offsetTop: number;
  }>(() => ({
    isMobile: typeof window !== 'undefined' ? window.innerWidth < 640 : false,
    height:
      typeof window !== 'undefined'
        ? window.visualViewport?.height ?? window.innerHeight
        : 0,
    offsetTop:
      typeof window !== 'undefined' ? window.visualViewport?.offsetTop ?? 0 : 0,
  }));

  const isChatOpen = view === 'chat';
  const {
    hasActiveConversation,
    conversation,
    messages,
    storedProfile,
    startingChat,
    setupError,
    cooldownRemainingMs,
    windowLimitRemainingMs,
    unreadCount,
    clearSetupError,
    startChat,
    sendMessage,
    retryMessage,
  } = useCustomerChat(isChatOpen);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const prefilledRef = useRef(false);

  useEffect(() => {
    if (prefilledRef.current || !storedProfile) return;
    if (!nameInput && !phoneInput) {
      setNameInput(storedProfile.customerName);
      setPhoneInput(storedProfile.customerPhone);
      prefilledRef.current = true;
    }
  }, [storedProfile, nameInput, phoneInput]);

  useEffect(() => {
    if (!isChatOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isChatOpen, messages.length]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateViewport = () => {
      const vv = window.visualViewport;
      setMobileViewport({
        isMobile: window.innerWidth < 640,
        height: Math.round(vv?.height ?? window.innerHeight),
        offsetTop: Math.round(vv?.offsetTop ?? 0),
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);

    return () => {
      window.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
    };
  }, []);

  useEffect(() => {
    const handleOpenChat = () => {
      setView('chat');
    };
    window.addEventListener('open-live-chat', handleOpenChat);
    return () => {
      window.removeEventListener('open-live-chat', handleOpenChat);
    };
  }, []);

  useEffect(() => {
    if (!isChatOpen || !mobileViewport.isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isChatOpen, mobileViewport.isMobile]);

  useEffect(() => {
    if (view === 'closed') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setView('closed');
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (
        view === 'menu' &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setView('closed');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [view]);

  const handleStartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isHoneypotTriggered(startWebsiteTrap)) {
      return;
    }
    clearSetupError();
    const res = await startChat({
      customerName: nameInput,
      customerPhone: phoneInput,
    });
    if (!res.ok && res.errors) {
      setFormErrors(res.errors);
      return;
    }
    setFormErrors({});
    if (res.ok) {
      setStartWebsiteTrap('');
      window.setTimeout(() => composerRef.current?.focus(), 60);
    }
  };

  const handleSendSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isHoneypotTriggered(composerWebsiteTrap)) {
      return;
    }
    setComposerError(null);
    const currentText = draftMessage;
    const res = await sendMessage(currentText);
    if (!res.ok && res.error) {
      setComposerError(res.error);
      return;
    }
    setDraftMessage('');
    setComposerWebsiteTrap('');
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendSubmit();
    }
  };

  const whatsappUrl = buildWhatsAppInquiryUrl();
  const mailtoUrl = `mailto:${BUSINESS_INFO.email}?subject=${encodeURIComponent(
    `Enquiry — ${BUSINESS_INFO.name}`
  )}`;
  const cooldownSeconds = Math.ceil(cooldownRemainingMs / 1000);
  const isRateLimited = cooldownRemainingMs > 0 || windowLimitRemainingMs > 0;
  const charsLeft = CHAT_MAX_MESSAGE_LENGTH - draftMessage.length;

  return (
    <>
      {!isChatOpen && (
        <div
          ref={menuContainerRef}
          className="no-print fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5"
        >
          {/* Channel Picker Popover */}
          {view === 'menu' && (
            <div
              role="dialog"
              aria-label="Choose how to contact Victoria Butcheries"
              data-testid="chat-channel-menu"
              className="w-[276px] vb-card rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/35 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandEmblem variant="compact" />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-[var(--brand-cream)] truncate">
                      {BUSINESS_INFO.shortName}
                    </p>
                    <p className="text-[11px] text-[var(--brand-gold-light)]/90 truncate">
                      Choose how you would like to reach us
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setView('closed')}
                  aria-label="Close contact options"
                  className="p-1.5 rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-2 space-y-1">
                <button
                  type="button"
                  onClick={() => setView('chat')}
                  data-testid="chat-option-live"
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-[var(--bg-surface-muted)] transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-[var(--brand-primary)] border border-[var(--brand-gold)]/60 flex items-center justify-center shrink-0">
                    <MessageSquareText className="w-4 h-4 text-white" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <span>Live chat</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/60 text-[10px] font-bold">
                          {unreadCount} new
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-[var(--text-secondary)]">
                      Message our team right here
                    </span>
                  </span>
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setView('closed')}
                  data-testid="chat-option-whatsapp"
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-[var(--bg-surface-muted)] transition-colors flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-full vb-surface-muted flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[var(--text-primary)]">WhatsApp</span>
                    <span className="block text-xs text-[var(--text-secondary)] font-mono">
                      {BUSINESS_INFO.primaryPhoneDisplay}
                    </span>
                  </span>
                </a>

                <a
                  href={mailtoUrl}
                  onClick={() => setView('closed')}
                  data-testid="chat-option-email"
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-[var(--bg-surface-muted)] transition-colors flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-full vb-surface-muted flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-[var(--brand-red-ink)]" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-[var(--text-primary)]">Email</span>
                    <span className="block text-xs text-[var(--text-secondary)] truncate">
                      {BUSINESS_INFO.email}
                    </span>
                  </span>
                </a>
              </div>

              <div className="px-4 py-2.5 bg-[var(--bg-surface-muted)] border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[var(--brand-red-ink)] shrink-0" aria-hidden="true" />
                <span>
                  Call:{' '}
                  <a href={`tel:+${BUSINESS_INFO.primaryWhatsApp}`} className="underline hover:text-[var(--text-primary)]">
                    {BUSINESS_INFO.primaryPhoneDisplay}
                  </a>
                </span>
              </div>
            </div>
          )}

          {/* Side-by-side Floating Buttons Row */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <FloatingWhatsAppButton inline />

            <button
              type="button"
              onClick={() => setView((prev) => (prev === 'menu' ? 'closed' : 'menu'))}
              aria-expanded={view === 'menu'}
              aria-haspopup="dialog"
              aria-label="Chat with us"
              data-testid="floating-chat-button"
              className="vb-btn-primary relative min-h-[44px] sm:min-h-[46px] px-4 py-2 sm:py-2.5 shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] cursor-pointer whitespace-nowrap"
            >
              <MessageSquareText className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">Chat with us</span>
              {unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} unread messages`}
                  className="absolute -top-1.5 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[var(--brand-cream)] text-[var(--chrome-dark)] border border-[var(--brand-gold)] text-[11px] font-bold flex items-center justify-center shadow"
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Full-screen on Mobile / Docked Rounded Card on Desktop */}
      {isChatOpen && (
        <div
          role="dialog"
          aria-modal={mobileViewport.isMobile}
          aria-label="Victoria Butcheries Live Chat"
          data-testid="live-chat-panel"
          style={
            mobileViewport.isMobile && mobileViewport.height > 0
              ? {
                  height: `${mobileViewport.height}px`,
                  top: `${mobileViewport.offsetTop}px`,
                }
              : undefined
          }
          className="no-print fixed inset-x-0 z-50 flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] sm:inset-auto sm:top-auto sm:bottom-5 sm:right-5 sm:w-[396px] sm:max-w-[calc(100vw-2rem)] sm:h-[600px] sm:max-h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border sm:border-[var(--border-strong)] sm:shadow-2xl overflow-hidden transition-colors duration-200"
        >
          {/* Chat Header */}
          <div className="shrink-0 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/35 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandEmblem variant="compact" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-sm font-bold text-[var(--brand-cream)] truncate">
                      {BUSINESS_INFO.shortName} · Live Chat
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--brand-cream)]/75 truncate">
                    Our team will reply as soon as possible.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setView('closed')}
                aria-label="Close live chat"
                data-testid="live-chat-close"
                className="p-2 -mr-1 -mt-1 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 pt-2 border-t border-[var(--brand-gold)]/20 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--brand-cream)]/80">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Phone className="w-3 h-3 text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
                <a href="tel:+254719888245" className="hover:text-[var(--brand-gold-light)] underline-offset-2 hover:underline">
                  {BUSINESS_INFO.primaryPhoneDisplay}
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:+254115593115" className="hover:text-[var(--brand-gold-light)] underline-offset-2 hover:underline">
                  {BUSINESS_INFO.secondaryPhoneDisplay}
                </a>
              </span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--brand-gold-light)] hover:text-white underline decoration-[var(--brand-gold)]/65 underline-offset-2"
              >
                Switch to WhatsApp
              </a>
            </div>
          </div>

          {/* Pre-Chat Form Gate OR Real-Time Conversation */}
          {!hasActiveConversation ? (
            <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col justify-between">
              <div>
                <div className="vb-card rounded-2xl p-4">
                  <p className="vb-eyebrow">Before we start</p>
                  <p className="mt-1 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    Share your name and phone number so our butcher counter team knows who we are helping and can follow up if you step away.
                  </p>
                </div>

                <form
                  onSubmit={handleStartSubmit}
                  className="mt-3.5 space-y-3 relative"
                  data-testid="live-chat-start-form"
                  noValidate
                >
                  {/* Hidden anti-spam honeypot field */}
                  <div
                    aria-hidden="true"
                    className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
                  >
                    <label htmlFor="live-chat-start-website">Company Website</label>
                    <input
                      id="live-chat-start-website"
                      name="companyWebsite"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={startWebsiteTrap}
                      onChange={(e) => setStartWebsiteTrap(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="live-chat-name"
                      className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                    >
                      Your Name
                    </label>
                    <input
                      id="live-chat-name"
                      type="text"
                      autoComplete="name"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (formErrors.customerName) {
                          setFormErrors((prev) => ({ ...prev, customerName: undefined }));
                        }
                      }}
                      placeholder="e.g. Amina Wanjiku"
                      className="vb-input w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-xl"
                    />
                    {formErrors.customerName && (
                      <p className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                        {formErrors.customerName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="live-chat-phone"
                      className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                    >
                      Phone Number
                    </label>
                    <input
                      id="live-chat-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        if (formErrors.customerPhone) {
                          setFormErrors((prev) => ({ ...prev, customerPhone: undefined }));
                        }
                      }}
                      placeholder="e.g. 0719 888 245"
                      className="vb-input w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono placeholder:font-sans rounded-xl"
                    />
                    {formErrors.customerPhone && (
                      <p className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]" role="alert">
                        {formErrors.customerPhone}
                      </p>
                    )}
                  </div>

                  {setupError && (
                    <div
                      role="alert"
                      data-testid="live-chat-setup-error"
                      className="rounded-xl bg-[var(--brand-surface-tint)] border border-[var(--brand-gold)]/45 px-3.5 py-2.5 text-xs text-[var(--brand-accent-ink)] leading-relaxed"
                    >
                      <p className="font-semibold">{setupError}</p>
                      <div className="mt-2 flex flex-wrap gap-3 font-semibold">
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          Message on WhatsApp
                        </a>
                        <a href="tel:+254719888245" className="underline">
                          Call {BUSINESS_INFO.primaryPhoneDisplay}
                        </a>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={startingChat}
                    data-testid="live-chat-start-submit"
                    className="vb-btn-primary w-full min-h-[46px] px-4 py-2.5 text-sm disabled:opacity-60 cursor-pointer"
                  >
                    {startingChat ? 'Starting chat...' : 'Start live chat'}
                  </button>
                </form>
              </div>

              <p className="mt-6 text-[11px] text-[var(--text-muted)] text-center">
                Your conversation stays saved on this browser if you refresh the page.
              </p>
            </div>
          ) : (
            <>
              {/* Active Conversation Thread */}
              <div
                className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3"
                data-testid="live-chat-messages"
              >
                <div className="vb-card rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  <p>
                    Hello <span className="font-semibold text-[var(--text-primary)]">{conversation?.customerName}</span>. Send your question or cut request below — our team will reply as soon as possible.
                  </p>
                </div>

                {conversation?.status === 'resolved' && (
                  <div className="rounded-xl vb-surface-muted px-3 py-2 text-xs text-[var(--text-secondary)] text-center">
                    This chat was marked resolved. Send a message anytime to reopen it.
                  </div>
                )}

                {messages.map((msg) => {
                  const isCustomer = msg.senderRole === 'customer';
                  const timeLabel = formatChatTimestamp(msg.createdAtMs);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                      data-testid={`chat-msg-${msg.senderRole}`}
                    >
                      {!isCustomer && (
                        <span className="mb-1 ml-1 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
                          {msg.senderName || BUSINESS_INFO.shortName}
                        </span>
                      )}

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap shadow-2xs ${
                          isCustomer
                            ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55 rounded-br-sm'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>

                      <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        {timeLabel && <span>{timeLabel}</span>}

                        {isCustomer && msg.deliveryStatus === 'sending' && (
                          <span className="inline-flex items-center gap-1 text-[var(--brand-accent-ink)] font-medium">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>Sending</span>
                          </span>
                        )}

                        {isCustomer && msg.deliveryStatus === 'sent' && (
                          <span className="inline-flex items-center gap-0.5 text-[var(--text-secondary)]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Sent</span>
                          </span>
                        )}

                        {isCustomer && msg.deliveryStatus === 'failed' && (
                          <button
                            type="button"
                            onClick={() => void retryMessage(msg)}
                            disabled={cooldownRemainingMs > 0}
                            className="inline-flex items-center gap-1 text-[var(--text-error)] font-semibold hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Failed, retry</span>
                          </button>
                        )}
                      </div>

                      {isCustomer && msg.deliveryStatus === 'failed' && msg.errorMessage && (
                        <p className="mt-0.5 px-1 text-[11px] text-[var(--text-error)] max-w-[85%] text-right">
                          {msg.errorMessage}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div ref={messagesEndRef} />
              </div>

              {/* Keyboard-Safe Bottom Composer */}
              <form
                onSubmit={handleSendSubmit}
                className="shrink-0 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-colors duration-200 relative"
                data-testid="live-chat-composer"
              >
                {/* Hidden anti-spam honeypot field */}
                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
                >
                  <label htmlFor="live-chat-composer-website">Company Website</label>
                  <input
                    id="live-chat-composer-website"
                    name="companyWebsite"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={composerWebsiteTrap}
                    onChange={(e) => setComposerWebsiteTrap(e.target.value)}
                  />
                </div>

                {composerError && (
                  <p
                    role="alert"
                    className="mb-2 text-xs font-medium text-[var(--text-error)] flex items-center gap-1.5"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{composerError}</span>
                  </p>
                )}

                <div className="flex items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="live-chat-input" className="sr-only">
                      Type your message
                    </label>
                    <textarea
                      ref={composerRef}
                      id="live-chat-input"
                      rows={1}
                      maxLength={CHAT_MAX_MESSAGE_LENGTH}
                      value={draftMessage}
                      onChange={(e) => {
                        setDraftMessage(e.target.value);
                        if (composerError) setComposerError(null);
                      }}
                      onKeyDown={handleComposerKeyDown}
                      placeholder="Write a message..."
                      className="vb-input w-full min-h-[44px] max-h-[112px] px-3.5 py-2.5 text-sm rounded-xl resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={draftMessage.trim().length === 0 || isRateLimited}
                    aria-label="Send message"
                    data-testid="live-chat-send"
                    className="vb-btn-primary shrink-0 min-h-[44px] min-w-[44px] px-4 disabled:opacity-45 disabled:cursor-not-allowed text-sm cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">
                      {windowLimitRemainingMs > 0
                        ? formatWaitDuration(windowLimitRemainingMs)
                        : cooldownRemainingMs > 0
                        ? `${cooldownSeconds}s`
                        : 'Send'}
                    </span>
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>
                    {windowLimitRemainingMs > 0
                      ? `Message limit reached (20/10 min). Wait ${formatWaitDuration(windowLimitRemainingMs)}`
                      : cooldownRemainingMs > 0
                      ? `Please wait ${cooldownSeconds}s before sending again`
                      : 'Press Enter to send'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {charsLeft} left
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
