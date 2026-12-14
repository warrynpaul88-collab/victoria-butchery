import { BUSINESS_INFO } from '../lib/butcheryLogic';

interface FooterProps {
  onNavigate: (route: 'store' | 'admin', sectionId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer id="contact" className="scroll-mt-20 bg-[#171412] text-[#F8F4EC] border-t border-[#B8935A]/35">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#B8935A]/20">
          <div className="md:col-span-5">
            <h2 className="font-display text-2xl font-bold text-white">
              {BUSINESS_INFO.name}
            </h2>
            <p className="mt-2 text-sm text-[#F8F4EC]/80 max-w-md">
              &ldquo;{BUSINESS_INFO.tagline}&rdquo;
            </p>
            <p className="mt-3 text-xs text-[#F8F4EC]/60 leading-relaxed max-w-sm">
              Fresh beef, goat, chicken, and pork cut to your exact weight and delivered across different parts of Kenya.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2 text-sm">
            <p className="font-semibold text-[#D8C19A]">Orders &amp; Dispatch Desk</p>
            <p className="font-mono tabular-nums text-[#F8F4EC]/85">
              Phone / WhatsApp:{' '}
              <a
                href={`https://wa.me/${BUSINESS_INFO.primaryWhatsApp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#B8935A]/60 hover:text-white"
              >
                {BUSINESS_INFO.primaryPhoneDisplay}
              </a>{' '}
              /{' '}
              <a
                href={`https://wa.me/${BUSINESS_INFO.secondaryWhatsApp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#B8935A]/60 hover:text-white"
              >
                {BUSINESS_INFO.secondaryPhoneDisplay}
              </a>
            </p>
            <p className="text-[#F8F4EC]/85">
              Email:{' '}
              <a
                href={`mailto:${BUSINESS_INFO.email}`}
                className="underline decoration-[#B8935A]/60 hover:text-white break-all"
              >
                {BUSINESS_INFO.email}
              </a>
            </p>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="font-semibold text-[#D8C19A]">Quick Links</p>
            <ul className="space-y-1.5 text-[#F8F4EC]/80">
              <li>
                <a
                  href="#products"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'products');
                  }}
                  className="hover:text-white hover:underline decoration-[#B8935A]"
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
                  className="hover:text-white hover:underline decoration-[#B8935A]"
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
                  className="hover:text-white hover:underline decoration-[#B8935A]"
                >
                  How It Works
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 pb-10 sm:pb-2 sm:pr-36 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#F8F4EC]/55">
          <p>© {new Date().getFullYear()} {BUSINESS_INFO.name}. All rights reserved.</p>
          <p>Fresh meat cut to order · Delivery across Kenya.</p>
        </div>
      </div>
    </footer>
  );
}
