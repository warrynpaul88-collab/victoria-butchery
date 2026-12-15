import { Clock, LogOut, ShieldAlert } from 'lucide-react';

interface AdminInactivityModalProps {
  isOpen: boolean;
  secondsRemaining: number;
  onStaySignedIn: () => void;
  onSignOutNow: () => void;
}

export function AdminInactivityModal({
  isOpen,
  secondsRemaining,
  onStaySignedIn,
  onSignOutNow,
}: AdminInactivityModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="admin-idle-warning-title"
      aria-describedby="admin-idle-warning-desc"
      data-testid="admin-inactivity-modal"
    >
      <div className="w-full max-w-md vb-card rounded-2xl overflow-hidden border border-[var(--brand-gold)]/55 shadow-2xl">
        <div className="px-6 py-4 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/30 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand-primary)] border border-[var(--brand-gold)]/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-[var(--brand-gold-light)]" aria-hidden="true" />
          </div>
          <div>
            <h2 id="admin-idle-warning-title" className="font-display text-base font-bold text-white">
              Session Timeout Warning
            </h2>
            <p className="text-xs text-white/75">Automatic security sign-out</p>
          </div>
        </div>

        <div className="p-6 space-y-5 bg-[var(--bg-surface)]">
          <p id="admin-idle-warning-desc" className="text-sm text-[var(--text-secondary)] leading-relaxed">
            You have been inactive for 29 minutes. For security, your admin session will sign out automatically in{' '}
            <span className="font-mono tabular-nums font-bold text-[var(--brand-accent-ink)]">
              {secondsRemaining}s
            </span>
            .
          </p>

          <div className="rounded-xl vb-surface-muted px-4 py-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
              <Clock className="w-4 h-4 text-[var(--brand-accent-ink)]" aria-hidden="true" />
              <span>Time remaining</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)]">
              00:{String(Math.max(0, secondsRemaining)).padStart(2, '0')}
            </span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onSignOutNow}
              data-testid="admin-idle-signout-button"
              className="vb-btn-outline min-h-[44px] px-4 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out now</span>
            </button>

            <button
              type="button"
              onClick={onStaySignedIn}
              data-testid="admin-idle-stay-button"
              className="vb-btn-primary min-h-[44px] px-5 py-2.5 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Stay signed in</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
