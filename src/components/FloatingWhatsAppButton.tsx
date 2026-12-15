import { MessageCircle } from 'lucide-react';
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';

interface FloatingWhatsAppButtonProps {
  /** When rendered inside the shared bottom-right floating cluster beside Chat with us */
  inline?: boolean;
}

export function FloatingWhatsAppButton({ inline = false }: FloatingWhatsAppButtonProps) {
  const whatsappUrl = buildWhatsAppInquiryUrl();

  const positionClasses = inline
    ? 'hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[46px] sm:px-4 sm:py-2.5'
    : 'hidden sm:inline-flex fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 items-center justify-center gap-2 sm:min-h-[46px] sm:px-4 sm:py-2.5';

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${BUSINESS_INFO.name} on WhatsApp (${BUSINESS_INFO.primaryPhoneDisplay})`}
      data-testid="floating-whatsapp-button"
      className={`no-print ${positionClasses} rounded-full bg-[#FFFFFF] text-[#1A1514] dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)] border border-[var(--brand-gold)] shadow-[0_6px_20px_rgba(26,21,20,0.12)] hover:bg-[var(--brand-primary)] hover:border-[var(--brand-gold-light)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] transition-colors duration-200 whitespace-nowrap group`}
    >
      <MessageCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[var(--brand-primary)] dark:text-[var(--brand-accent-ink)] group-hover:text-white shrink-0 transition-colors" aria-hidden="true" />
      <span className="hidden sm:inline text-sm font-semibold">WhatsApp</span>
    </a>
  );
}
