import { MessageCircle } from 'lucide-react';
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';

interface FloatingWhatsAppButtonProps {
  /** When rendered inside the shared bottom-right floating cluster beside Chat with us */
  inline?: boolean;
}

export function FloatingWhatsAppButton({ inline = false }: FloatingWhatsAppButtonProps) {
  const whatsappUrl = buildWhatsAppInquiryUrl();

  const positionClasses = inline
    ? 'inline-flex items-center justify-center gap-2 min-h-[44px] w-11 h-11 sm:w-auto sm:h-auto sm:min-h-[46px] sm:px-4 sm:py-2.5'
    : 'fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 inline-flex items-center justify-center gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:min-h-[46px] sm:px-4 sm:py-2.5';

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${BUSINESS_INFO.name} on WhatsApp (${BUSINESS_INFO.primaryPhoneDisplay})`}
      data-testid="floating-whatsapp-button"
      className={`no-print ${positionClasses} rounded-full bg-[#171412]/95 text-white border border-[#B8935A] shadow-lg hover:bg-[#6E0F1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8935A] transition-colors duration-200 whitespace-nowrap`}
    >
      <MessageCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#D8C19A] shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline text-sm font-semibold">WhatsApp</span>
    </a>
  );
}
