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
      className="fixed bottom-20 right-5 z-50 max-w-sm bg-[#171412] text-[#F8F4EC] px-4 py-3 rounded-md shadow-lg border border-[#B8935A]/45 flex items-center justify-between gap-3"
    >
      <p className="text-sm font-medium leading-snug">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 text-[#F8F4EC]/70 hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
