import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div
      key={message}
      role="status"
      aria-live="polite"
      className="admin-toast-enter fixed bottom-20 md:bottom-6 right-4 sm:right-5 z-50 max-w-sm bg-[var(--chrome-dark)] dark:bg-[var(--chrome-dark-elevated)] text-[var(--brand-cream)] pl-4 pr-2 py-2.5 rounded-2xl shadow-[0_14px_34px_-10px_rgba(10,8,8,0.5)] border border-[var(--brand-gold)]/55 flex items-center justify-between gap-2.5 transition-colors duration-200"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <CheckCircle2
          className="w-4 h-4 text-[var(--brand-gold-light)] shrink-0"
          aria-hidden="true"
        />
        <p className="text-sm font-medium leading-snug">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 active:scale-[0.95] transition-all cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

