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
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';
import { CHAT_MAX_MESSAGE_LENGTH, formatChatTimestamp } from '../lib/chatLogic';
import type { ChatStartValidationErrors } from '../types';
import { FloatingWhatsAppButton } from './FloatingWhatsAppButton';

type WidgetView = 'closed' | 'menu' | 'chat';

export function LiveChatWidget() {
  const [view, setView] = useState<WidgetView>('closed');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [formErrors, setFormErrors] = useState<ChatStartValidationErrors>({});
  const [draftMessage, setDraftMessage] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);

  // Mobile visualViewport tracking so on-screen keyboard never covers the typing box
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

  // Prefill name/phone from stored profile once if customer hasn't typed
  useEffect(() => {
    if (prefilledRef.current || !storedProfile) return;
    if (!nameInput && !phoneInput) {
      setNameInput(storedProfile.customerName);
      setPhoneInput(storedProfile.customerPhone);
      prefilledRef.current = true;
    }
  }, [storedProfile, nameInput, phoneInput]);

  // Auto-scroll to latest message when chat is open or messages update
  useEffect(() => {
    if (!isChatOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isChatOpen, messages.length]);

  // Track mobile visualViewport height/offsetTop for keyboard-safe full-screen layout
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

  // External trigger for "Chat with us" shortcuts
  useEffect(() => {
    const handleOpenChat = () => {
      setView('chat');
    };
    window.addEventListener('open-live-chat', handleOpenChat);
    return () => {
      window.removeEventListener('open-live-chat', handleOpenChat);
    };
  }, []);

  // Lock background scroll on mobile while full-screen chat is open
  useEffect(() => {
    if (!isChatOpen || !mobileViewport.isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isChatOpen, mobileViewport.isMobile]);

  // Close channel menu on Escape or outside click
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
      window.setTimeout(() => composerRef.current?.focus(), 60);
    }
  };

  const handleSendSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setComposerError(null);
    const currentText = draftMessage;
    const res = await sendMessage(currentText);
    if (!res.ok && res.error) {
      setComposerError(res.error);
      return;
    }
    setDraftMessage('');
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
  const charsLeft = CHAT_MAX_MESSAGE_LENGTH - draftMessage.length;

  return (
    <>
      {/* Side-by-side Floating Action Cluster (WhatsApp + Chat with us) */}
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
              className="w-[272px] rounded-xl bg-[#171412] text-[#F8F4EC] border border-[#B8935A]/60 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#6E0F1F] border-b border-[#B8935A]/30 flex items-center justify-between">
                <div>
                  <p className="font-display text-sm font-semibold text-white">
                    {BUSINESS_INFO.shortName}
                  </p>
                  <p className="text-[11px] text-[#F8F4EC]/85">
                    Choose how you would like to reach us
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('closed')}
                  aria-label="Close contact options"
                  className="p-1.5 rounded-full text-[#F8F4EC]/80 hover:text-white hover:bg-black/20 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-2 space-y-1">
                <button
                  type="button"
                  onClick={() => setView('chat')}
                  data-testid="chat-option-live"
                  className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-white/10 transition-colors flex items-center gap-3 cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-[#6E0F1F] border border-[#B8935A]/50 flex items-center justify-center shrink-0">
                    <MessageSquareText className="w-4 h-4 text-[#D8C19A]" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span>Live chat</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#B8935A] text-[#171412] text-[10px] font-bold">
                          {unreadCount} new
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-[#F8F4EC]/70">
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
                  className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-white/10 transition-colors flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-full bg-[#171412] border border-[#B8935A]/50 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4 text-[#D8C19A]" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-white">WhatsApp</span>
                    <span className="block text-xs text-[#F8F4EC]/70 font-mono">
                      {BUSINESS_INFO.primaryPhoneDisplay}
                    </span>
                  </span>
                </a>

                <a
                  href={mailtoUrl}
                  onClick={() => setView('closed')}
                  data-testid="chat-option-email"
                  className="w-full px-3 py-2.5 rounded-lg text-left hover:bg-white/10 transition-colors flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-full bg-[#171412] border border-[#B8935A]/50 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4 text-[#D8C19A]" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-white">Email</span>
                    <span className="block text-xs text-[#F8F4EC]/70 truncate">
                      {BUSINESS_INFO.email}
                    </span>
                  </span>
                </a>
              </div>

              <div className="px-4 py-2.5 bg-black/30 border-t border-white/10 text-[11px] text-[#D8C19A] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Call:{' '}
                  <a href="tel:+254719888245" className="underline hover:text-white">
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
              className="relative inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[46px] px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-[#6E0F1F] text-[#F8F4EC] border border-[#B8935A] shadow-lg hover:bg-[#540B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors duration-200 cursor-pointer whitespace-nowrap"
            >
              <MessageSquareText className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#D8C19A] shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-semibold">Chat with us</span>
              {unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} unread messages`}
                  className="absolute -top-1.5 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#B8935A] text-[#171412] text-[11px] font-bold flex items-center justify-center shadow"
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Full-screen on Mobile (keyboard-safe via visualViewport) / Docked Card on Desktop */}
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
          className="no-print fixed inset-x-0 z-50 flex flex-col bg-[#F8F4EC] text-[#171412] sm:inset-auto sm:top-auto sm:bottom-5 sm:right-5 sm:w-[396px] sm:max-w-[calc(100vw-2rem)] sm:h-[600px] sm:max-h-[calc(100dvh-2.5rem)] sm:rounded-2xl sm:border sm:border-[#B8935A]/60 sm:shadow-2xl overflow-hidden"
        >
          {/* Chat Header */}
          <div className="shrink-0 bg-[#171412] text-[#F8F4EC] border-b border-[#B8935A]/40 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#B8935A] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-white truncate">
                    Victoria Butcheries Live Chat
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#F8F4EC]/80">
                  Our team will reply as soon as possible.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setView('closed')}
                aria-label="Close live chat"
                data-testid="live-chat-close"
                className="p-2 -mr-1 -mt-1 rounded-full text-[#F8F4EC]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[#D8C19A]">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                <a href="tel:+254719888245" className="hover:text-white underline-offset-2 hover:underline">
                  {BUSINESS_INFO.primaryPhoneDisplay}
                </a>
                <span aria-hidden="true">·</span>
                <a href="tel:+254115593115" className="hover:text-white underline-offset-2 hover:underline">
                  {BUSINESS_INFO.secondaryPhoneDisplay}
                </a>
              </span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#F8F4EC]/85 hover:text-white underline underline-offset-2"
              >
                Switch to WhatsApp
              </a>
            </div>
          </div>

          {/* Pre-Chat Form Gate OR Real-Time Conversation */}
          {!hasActiveConversation ? (
            <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col justify-between">
              <div>
                <div className="rounded-xl bg-white border border-[#E5DCCD] p-3.5 shadow-xs">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6E0F1F]">
                    Before we start
                  </p>
                  <p className="mt-1 text-[13px] text-[#171412] leading-relaxed">
                    Share your name and phone number so our butcher counter team knows who we are helping and can follow up if you step away.
                  </p>
                </div>

                <form
                  onSubmit={handleStartSubmit}
                  className="mt-3.5 space-y-3"
                  data-testid="live-chat-start-form"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="live-chat-name"
                      className="block text-xs font-semibold text-[#171412] mb-1"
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
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#D8CEBE] rounded-lg text-[#171412] placeholder:text-[#8C8378] focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {formErrors.customerName && (
                      <p className="mt-1 text-xs font-medium text-[#B91C1C]" role="alert">
                        {formErrors.customerName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="live-chat-phone"
                      className="block text-xs font-semibold text-[#171412] mb-1"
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
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8CEBE] rounded-lg text-[#171412] placeholder:text-[#8C8378] placeholder:font-sans focus:outline-none focus:border-[#6E0F1F]"
                    />
                    {formErrors.customerPhone && (
                      <p className="mt-1 text-xs font-medium text-[#B91C1C]" role="alert">
                        {formErrors.customerPhone}
                      </p>
                    )}
                  </div>

                  {setupError && (
                    <div
                      role="alert"
                      data-testid="live-chat-setup-error"
                      className="rounded-lg bg-[#6E0F1F]/10 border border-[#6E0F1F]/30 px-3.5 py-2.5 text-xs text-[#6E0F1F] leading-relaxed"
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
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#6E0F1F] text-[#F8F4EC] border border-[#B8935A]/60 text-sm font-semibold hover:bg-[#540B17] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {startingChat ? 'Starting chat...' : 'Start live chat'}
                  </button>
                </form>
              </div>

              <p className="mt-6 text-[11px] text-[#666057] text-center">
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
                {/* Welcome & Reply Expectation Notice */}
                <div className="rounded-xl bg-white/90 border border-[#E5DCCD] px-3.5 py-2.5 text-xs text-[#4A433B] leading-relaxed">
                  <p>
                    Hello <span className="font-semibold text-[#171412]">{conversation?.customerName}</span>. Send your question or cut request below — our team will reply as soon as possible.
                  </p>
                </div>

                {conversation?.status === 'resolved' && (
                  <div className="rounded-lg bg-[#171412]/5 border border-[#B8935A]/40 px-3 py-2 text-xs text-[#4A433B] text-center">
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
                        <span className="mb-1 ml-1 text-[11px] font-semibold text-[#6E0F1F]">
                          {msg.senderName || BUSINESS_INFO.shortName}
                        </span>
                      )}

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap shadow-2xs ${
                          isCustomer
                            ? 'bg-[#6E0F1F] text-[#F8F4EC] rounded-br-sm'
                            : 'bg-white text-[#171412] border border-[#E5DCCD] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>

                      <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-[#666057]">
                        {timeLabel && <span>{timeLabel}</span>}

                        {isCustomer && msg.deliveryStatus === 'sending' && (
                          <span className="inline-flex items-center gap-1 text-[#8C6D3F] font-medium">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>Sending</span>
                          </span>
                        )}

                        {isCustomer && msg.deliveryStatus === 'sent' && (
                          <span className="inline-flex items-center gap-0.5 text-[#4A433B]">
                            <Check className="w-3 h-3 text-[#B8935A]" aria-hidden="true" />
                            <span>Sent</span>
                          </span>
                        )}

                        {isCustomer && msg.deliveryStatus === 'failed' && (
                          <button
                            type="button"
                            onClick={() => void retryMessage(msg)}
                            disabled={cooldownRemainingMs > 0}
                            className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Failed, retry</span>
                          </button>
                        )}
                      </div>

                      {isCustomer && msg.deliveryStatus === 'failed' && msg.errorMessage && (
                        <p className="mt-0.5 px-1 text-[11px] text-[#B91C1C] max-w-[85%] text-right">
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
                className="shrink-0 bg-white border-t border-[#E5DCCD] px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                data-testid="live-chat-composer"
              >
                {composerError && (
                  <p
                    role="alert"
                    className="mb-2 text-xs font-medium text-[#B91C1C] flex items-center gap-1.5"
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
                      className="w-full min-h-[44px] max-h-[112px] px-3.5 py-2.5 text-sm bg-[#F8F4EC] border border-[#D8CEBE] rounded-xl text-[#171412] placeholder:text-[#7A7166] resize-none focus:outline-none focus:border-[#6E0F1F]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={draftMessage.trim().length === 0 || cooldownRemainingMs > 0}
                    aria-label="Send message"
                    data-testid="live-chat-send"
                    className="shrink-0 min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#6E0F1F] text-[#F8F4EC] border border-[#B8935A]/60 hover:bg-[#540B17] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">
                      {cooldownRemainingMs > 0 ? `${cooldownSeconds}s` : 'Send'}
                    </span>
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#7A7166]">
                  <span>
                    {cooldownRemainingMs > 0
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
