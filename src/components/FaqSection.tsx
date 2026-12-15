import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import { ScrollReveal } from './ScrollReveal';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'How do I place an order?',
    answer:
      'You can browse our fresh cuts on the Products page, select your preferred cuts and exact weight in kilograms, and submit your order. Our dispatch team will call you promptly to confirm all details.',
  },
  {
    id: 'faq-2',
    question: 'Is there a minimum order weight?',
    answer:
      'We cater to both home kitchens (with small home portions from 0.5 kg up) and wholesale bulk buyers such as hotels and supermarkets.',
  },
  {
    id: 'faq-3',
    question: 'Where do you deliver?',
    answer:
      'We coordinate reliable meat delivery across Kenya. Specific delivery zones and schedules are confirmed when our desk calls you.',
  },
  {
    id: 'faq-4',
    question: 'How is my order confirmed and prepared?',
    answer:
      'Every order is reviewed by our expert butchers and confirmed directly via phone call before cutting begins, ensuring your cuts and prep notes match your exact requirements.',
  },
  {
    id: 'faq-5',
    question: 'What payment methods are supported?',
    answer:
      'We support convenient payment methods including Cash on Delivery and Mobile Money upon order confirmation and delivery.',
  },
];

export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>('faq-1');

  const whatsappOrderUrl = `https://wa.me/${BUSINESS_INFO.primaryWhatsApp}?text=${encodeURIComponent(
    'Hello Victoria Butcheries, I would like to place an order.'
  )}`;

  const toggleFaq = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="scroll-mt-24 relative bg-[var(--bg-canvas-alt)] text-[var(--text-primary)] border-t border-[var(--brand-gold)]/25 transition-colors duration-200"
      style={{ paddingBlock: 'clamp(64px, 9vw, 128px)' }}
      aria-labelledby="faq-heading"
    >
      <div className="w-full site-container space-y-10">
        <ScrollReveal>
          <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-6 sm:w-8 bg-[var(--brand-gold)]" aria-hidden="true" />
              <p className="vb-eyebrow">QUESTIONS &amp; ANSWERS</p>
              <span className="h-px w-6 sm:w-8 bg-[var(--brand-gold)]" aria-hidden="true" />
            </div>

            <h2
              id="faq-heading"
              className="mt-2 font-display text-[clamp(1.75rem,4vw,2.75rem)] font-bold text-[var(--text-primary)] tracking-tight"
            >
              Frequently Asked Questions
            </h2>

            <p className="mt-2.5 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
              Find answers about ordering, cutting specifications, delivery, and payments.
            </p>
          </div>
        </ScrollReveal>

        {/* FAQ Accordion */}
        <div className="max-w-3xl mx-auto space-y-3.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openId === item.id;
            return (
              <ScrollReveal key={item.id} delayMs={idx * 50}>
                <div className="vb-card rounded-2xl overflow-hidden transition-all duration-200">
                  <button
                    type="button"
                    onClick={() => toggleFaq(item.id)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${item.id}`}
                    className="w-full px-5 sm:px-6 py-4.5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-gold)]"
                  >
                    <span className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)]">
                      {item.question}
                    </span>
                    <span className="w-8 h-8 rounded-full vb-surface-muted inline-flex items-center justify-center text-[var(--brand-accent-ink)] shrink-0">
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  <div
                    id={`faq-answer-${item.id}`}
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100 pb-5 px-5 sm:px-6' : 'grid-rows-[0fr] opacity-0 pb-0 px-5 sm:px-6'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed pt-1">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>

        {/* WhatsApp Direct Order Prompt Box */}
        <ScrollReveal delayMs={100}>
          <div className="max-w-3xl mx-auto vb-card rounded-3xl p-6 sm:p-8 text-center bg-gradient-to-br from-[var(--bg-surface)] to-[var(--bg-surface-muted)] border border-[var(--brand-gold)]/50">
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
              Prefer to order directly on WhatsApp?
            </h3>
            <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl mx-auto">
              Our dispatch team is online on WhatsApp to receive your shopping lists and answer inquiries instantly.
            </p>
            <div className="mt-5">
              <a
                href={whatsappOrderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="vb-btn-primary px-7 py-3.5 min-h-[48px] text-sm sm:text-base inline-flex items-center gap-2.5 shadow-md cursor-pointer"
              >
                <MessageCircle className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
