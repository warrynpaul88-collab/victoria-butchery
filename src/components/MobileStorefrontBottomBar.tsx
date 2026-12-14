import { MessageCircle, Phone, ShoppingBag } from 'lucide-react';
import { buildWhatsAppInquiryUrl, BUSINESS_INFO } from '../lib/butcheryLogic';

interface MobileStorefrontBottomBarProps {
  onOrderNow: () => void;
}

export function MobileStorefrontBottomBar({ onOrderNow }: MobileStorefrontBottomBarProps) {
  const whatsappUrl = buildWhatsAppInquiryUrl();
  const phoneHotline = `tel:+${BUSINESS_INFO.primaryWhatsApp}`;

  return (
    <aside
      aria-label="Quick Contact & Order Actions"
      data-testid="mobile-storefront-bottom-bar"
      className="no-print sm:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--chrome-dark)]/95 backdrop-blur-md border-t border-[var(--brand-gold)]/30 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
        <a
          href={phoneHotline}
          aria-label="Call Victoria Butcheries hotline"
          className="min-h-[44px] px-2 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[var(--brand-cream)] border border-[var(--brand-gold)]/35 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors active:scale-95"
        >
          <Phone className="w-4 h-4 text-[var(--brand-gold-light)] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Call</span>
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="min-h-[44px] px-2 py-1.5 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] border border-[#25D366]/35 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors active:scale-95"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none text-[var(--brand-cream)]">WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={onOrderNow}
          aria-label="View products catalog and order"
          className="vb-btn-primary min-h-[44px] px-2 py-1.5 flex-col gap-0.5 text-xs shadow-sm cursor-pointer active:scale-95"
        >
          <ShoppingBag className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Order</span>
        </button>
      </div>
    </aside>
  );
}
