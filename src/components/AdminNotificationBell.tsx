import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  MessageSquareText,
  ShoppingBag,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface AdminNotificationItem {
  id: string;
  kind: 'order' | 'chat';
  title: string;
  subtitle: string;
  timestampMs: number;
  targetId: string;
  isNew: boolean;
}

interface AdminNotificationBellProps {
  items: AdminNotificationItem[];
  unreadCount: number;
  soundMuted: boolean;
  onToggleSoundMuted: () => void;
  onMarkAllSeen: () => void;
  onSelectNotification: (item: AdminNotificationItem) => void;
  variant?: 'desktop' | 'mobile';
}

function formatAlertTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestampMs).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
}

export function AdminNotificationBell({
  items,
  unreadCount,
  soundMuted,
  onToggleSoundMuted,
  onMarkAllSeen,
  onSelectNotification,
  variant = 'desktop',
}: AdminNotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && unreadCount > 0) {
      onMarkAllSeen();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} new alerts`
            : 'Open notifications'
        }
        data-testid={`admin-notification-bell-${variant}`}
        className={`relative min-w-[44px] min-h-[44px] px-2.5 rounded-full inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] ${
          variant === 'mobile'
            ? 'bg-white/10 text-white border-[var(--brand-gold)]/40 hover:bg-white/15'
            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--brand-gold)] shadow-xs'
        }`}
      >
        <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid={`admin-notification-badge-${variant}`}
            className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white border border-white/25 text-[11px] font-mono tabular-nums font-bold inline-flex items-center justify-center admin-unread-badge-pulse"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent orders and chats"
          data-testid={`admin-notification-dropdown-${variant}`}
          className="admin-section-enter absolute right-0 mt-2 w-[min(92vw,360px)] vb-admin-card rounded-2xl shadow-xl overflow-hidden z-40 border border-[var(--brand-gold)]/45"
        >
          <div className="px-4 py-3 bg-[var(--bg-surface-muted)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                Recent Orders &amp; Chats
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Live incoming activity
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleSoundMuted}
              data-testid={`admin-sound-mute-toggle-${variant}`}
              className={`min-h-[44px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer active:scale-[0.97] shrink-0 ${
                soundMuted
                  ? 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  : 'bg-[var(--brand-primary)] text-white border-[var(--brand-gold)]/60'
              }`}
            >
              {soundMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                No recent orders or customer messages yet.
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectNotification(item);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[56px] px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer hover:bg-[var(--bg-surface-muted)] ${
                    item.isNew ? 'bg-[var(--brand-surface-tint)]' : ''
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center border ${
                      item.kind === 'order'
                        ? 'bg-[var(--brand-surface-tint)] text-[var(--brand-accent-ink)] border-[var(--brand-gold)]/40'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/30'
                    }`}
                  >
                    {item.kind === 'order' ? (
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {item.title}
                      </p>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                        {formatAlertTime(item.timestampMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
