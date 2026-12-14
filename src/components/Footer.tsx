import { BUSINESS_INFO } from '../lib/butcheryLogic';

interface FooterProps {
  onNavigate: (route: 'store' | 'admin', sectionId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer id="contact" className="scroll-mt-20 bg-[#111111] text-white border-t border-[#C9CDD2]/30">
      <div className="w-full site-container py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#C9CDD2]/20">
          <div className="md:col-span-5 space-y-3">
            <div className="bg-white inline-block px-3 py-1.5 rounded-lg shadow-xs">
              <img
                src="/logo.jpeg"
                alt="Victoria Butcheries Limited logo"
                className="h-12 sm:h-14 w-auto max-w-[210px] object-contain"
              />
            </div>
            <p className="text-sm text-white/90 max-w-md font-medium">
              &ldquo;{BUSINESS_INFO.tagline}&rdquo;
            </p>
            <p className="text-xs text-white/60 leading-relaxed max-w-sm">
              Fresh beef, goat, chicken, and pork cut to your exact weight and delivered across Kenya.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <p className="font-semibold text-[#C9CDD2]">Orders &amp; Dispatch Desk</p>
            <p className="font-mono tabular-nums text-white/90">
              Phones:{' '}
              <a
                href={`tel:+${BUSINESS_INFO.primaryPhoneRaw}`}
                className="underline decoration-[#C9CDD2]/60 hover:text-white"
              >
                {BUSINESS_INFO.primaryPhoneDisplay}
              </a>{' '}
              &amp;{' '}
              <a
                href={`tel:+${BUSINESS_INFO.secondaryPhoneRaw}`}
                className="underline decoration-[#C9CDD2]/60 hover:text-white"
              >
                {BUSINESS_INFO.secondaryPhoneDisplay}
              </a>
            </p>
            <p className="font-mono tabular-nums text-white/90">
              WhatsApp:{' '}
              <a
                href={`https://wa.me/${BUSINESS_INFO.primaryWhatsApp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#C9CDD2]/60 hover:text-white"
              >
                {BUSINESS_INFO.primaryPhoneDisplay}
              </a>
            </p>
            <p className="text-white/90">
              Email:{' '}
              <a
                href={`mailto:${BUSINESS_INFO.email}`}
                className="underline decoration-[#C9CDD2]/60 hover:text-white break-all"
              >
                {BUSINESS_INFO.email}
              </a>
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <p className="font-semibold text-[#C9CDD2]">Quick Links</p>
            <ul className="space-y-1.5 text-white/80">
              <li>
                <a
                  href="#products"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'products');
                  }}
                  className="hover:text-white hover:underline decoration-[#C9CDD2]"
                >
                  Products
                </a>
              </li>
              <li>
                <a
                  href="#who-we-serve"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'who-we-serve');
                  }}
                  className="hover:text-white hover:underline decoration-[#C9CDD2]"
                >
                  Who We Serve
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'how-it-works');
                  }}
                  className="hover:text-white hover:underline decoration-[#C9CDD2]"
                >
                  How It Works
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 pb-10 sm:pb-2 sm:pr-36 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/55">
          <p>© {new Date().getFullYear()} {BUSINESS_INFO.name}. All rights reserved.</p>
          <p>Quality Meat, Freshness and Excellence You Can Trust · Delivery across Kenya.</p>
        </div>
      </div>
    </footer>
  );
}
