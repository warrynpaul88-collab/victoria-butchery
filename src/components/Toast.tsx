import { X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-5 z-50 max-w-sm bg-[var(--chrome-dark)] dark:bg-[var(--chrome-dark-elevated)] text-[var(--brand-cream)] px-4 py-3 rounded-2xl shadow-xl border border-[var(--brand-gold)]/45 flex items-center justify-between gap-3 transition-colors duration-200"
    >
      <p className="text-sm font-medium leading-snug">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
