import { MessageCircle, Phone, ShoppingBag } from 'lucide-react';
import { buildWhatsAppInquiryUrl } from '../lib/butcheryLogic';

interface MobileStorefrontBottomBarProps {
  onOrderNow: () => void;
}

export function MobileStorefrontBottomBar({ onOrderNow }: MobileStorefrontBottomBarProps) {
  const whatsappUrl = buildWhatsAppInquiryUrl();
  const phoneHotline = 'tel:+254700000000';

  return (
    <aside
      aria-label="Quick Contact & Order Actions"
      data-testid="mobile-storefront-bottom-bar"
      className="no-print sm:hidden fixed bottom-0 inset-x-0 z-40 bg-[#171412]/95 backdrop-blur-md border-t border-[#B8935A]/30 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
        {/* 1. Call Button */}
        <a
          href={phoneHotline}
          aria-label="Call Victoria Butcheries hotline"
          className="min-h-[44px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F8F4EC] border border-white/10 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors active:scale-95"
        >
          <Phone className="w-4 h-4 text-[#D8C19A] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Call</span>
        </a>

        {/* 2. WhatsApp Button */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="min-h-[44px] px-2 py-1.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] border border-[#25D366]/30 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors active:scale-95"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none text-[#F8F4EC]">WhatsApp</span>
        </a>

        {/* 3. Order Button */}
        <button
          type="button"
          onClick={onOrderNow}
          aria-label="View products catalog and order"
          className="min-h-[44px] px-2 py-1.5 rounded-lg bg-[#6E0F1F] hover:bg-[#540B17] text-white border border-[#B8935A]/50 flex flex-col items-center justify-center gap-0.5 text-xs font-semibold shadow-sm transition-colors cursor-pointer active:scale-95"
        >
          <ShoppingBag className="w-4 h-4 text-[#D8C19A] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none">Order</span>
        </button>
      </div>
    </aside>
  );
}
