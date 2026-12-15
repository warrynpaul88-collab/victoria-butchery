import { useState, type ReactNode } from 'react';
import {
  Calendar,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Package,
  ShoppingBag,
  UserCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import type { AdminSection } from '../types';
import { AdminNotificationBell, type AdminNotificationItem } from './AdminNotificationBell';
import { BrandEmblem } from './BrandEmblem';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AdminLayoutProps {
  activeSection: AdminSection;
  adminEmail: string | null;
  newOrdersCount: number;
  unreadMessagesCount: number;
  isLiveConnected: boolean;
  isOffline: boolean;
  notifications: AdminNotificationItem[];
  unreadAlertsCount: number;
  soundMuted: boolean;
  onToggleSoundMuted: () => void;
  onMarkAlertsSeen: () => void;
  onSelectNotification: (item: AdminNotificationItem) => void;
  onSelectSection: (section: AdminSection) => void;
  onBackToStore: () => void;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', mobileLabel: 'Orders', icon: ShoppingBag },
  { id: 'messages', label: 'Messages', mobileLabel: 'Chat', icon: MessageSquareText },
  { id: 'customers', label: 'Customers', mobileLabel: 'Clients', icon: Users },
  { id: 'products', label: 'Products', mobileLabel: 'Cuts', icon: Package },
  { id: 'summary', label: 'Daily Summary', mobileLabel: 'Summary', icon: Calendar },
];

const SECTION_TITLES: Record<AdminSection, string> = {
  dashboard: 'Dashboard',
  orders: 'Orders Workspace',
  messages: 'Live Messages',
  customers: 'Customer Directory',
  products: 'Products & Cuts',
  summary: 'Daily Summary & Delivery List',
};

function formatAdminDisplayName(email: string | null): string {
  if (!email) return 'Admin Staff';
  const prefix = email.split('@')[0];
  return prefix
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function AdminLayout({
  activeSection,
  adminEmail,
  newOrdersCount,
  unreadMessagesCount,
  isLiveConnected,
  isOffline,
  notifications,
  unreadAlertsCount,
  soundMuted,
  onToggleSoundMuted,
  onMarkAlertsSeen,
  onSelectNotification,
  onSelectSection,
  onBackToStore,
  onSignOut,
  children,
}: AdminLayoutProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const getBadgeCount = (id: AdminSection): number => {
    if (id === 'orders') return newOrdersCount;
    if (id === 'messages') return unreadMessagesCount;
    return 0;
  };

  const adminDisplayName = formatAdminDisplayName(adminEmail);
  const todayFormatted = new Date().toLocaleDateString('en-KE', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row transition-colors duration-200 overflow-x-clip"
      data-testid="admin-shell"
    >
      {/* Desktop Left Sidebar — generous left padding prevents any button or icon clipping */}
      <aside
        aria-label="Admin Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[var(--chrome-dark)] text-white border-r border-[var(--brand-gold)]/20 z-30"
      >
        <div className="pl-5 pr-4 py-4 border-b border-[var(--brand-gold)]/20 space-y-2">
          <div className="flex items-center gap-3">
            <BrandEmblem variant="compact" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white leading-tight truncate">
                Victoria Butcheries
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--brand-gold-light)] mt-0.5">
                Operations Portal
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 pl-5 pr-4 py-5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badgeCount = getBadgeCount(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`admin-nav-${item.id}`}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-full text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] ${
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/65 shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[var(--brand-gold-light)]' : 'text-white/75'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    data-testid={`admin-badge-${item.id}`}
                    className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-mono tabular-nums font-bold inline-flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-[var(--brand-cream)] text-[var(--chrome-dark)]'
                        : 'bg-[var(--brand-primary)] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pl-5 pr-4 py-4 border-t border-[var(--brand-gold)]/20 space-y-2.5 bg-black/25">
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full min-h-[44px] px-3 py-2 rounded-full border border-[var(--brand-gold)] text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Storefront</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            data-testid="admin-signout-desktop"
            className="w-full min-h-[44px] px-3 py-2 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/25">
        <div className="px-3.5 h-16 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            <BrandEmblem variant="compact" />
            <div className="min-w-0">
              <h1 className="font-display text-sm font-bold text-white truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
              <span
                data-testid="admin-live-indicator-mobile"
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${
                  isOffline
                    ? 'text-amber-300'
                    : isLiveConnected
                    ? 'text-emerald-300'
                    : 'text-white/70'
                }`}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Offline</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isLiveConnected ? 'bg-[#4ADE80]' : 'bg-amber-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{isLiveConnected ? 'Live' : 'Syncing'}</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <AdminNotificationBell
              variant="mobile"
              items={notifications}
              unreadCount={unreadAlertsCount}
              soundMuted={soundMuted}
              onToggleSoundMuted={onToggleSoundMuted}
              onMarkAllSeen={onMarkAlertsSeen}
              onSelectNotification={onSelectNotification}
            />
            <ThemeToggleButton size="touch" testId="admin-mobile-theme-toggle" />
            <button
              type="button"
              onClick={onBackToStore}
              aria-label="View public storefront"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[var(--brand-gold)]/40 inline-flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Sign out"
              data-testid="admin-signout-mobile"
              className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col">
        {/* Desktop Sticky Top Bar */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-subtle)] px-6 xl:px-8 h-16 items-center justify-between gap-4 transition-colors duration-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl vb-surface-muted flex items-center justify-center text-[var(--brand-accent-ink)] shrink-0">
              <Calendar className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] leading-none">
                Today
              </p>
              <p className="font-display text-sm font-bold text-[var(--text-primary)] mt-0.5 whitespace-nowrap">
                {todayFormatted}
              </p>
            </div>

            <div
              data-testid="admin-live-indicator"
              className={`ml-2 min-h-[32px] px-3 py-1 rounded-full border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap ${
                isOffline
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                  : isLiveConnected
                  ? 'bg-emerald-500/10 text-[#15803D] dark:text-[#4ADE80] border-emerald-500/35'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {isOffline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Offline</span>
                </>
              ) : (
                <>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isLiveConnected ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-amber-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isLiveConnected ? 'Live' : 'Connecting'}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <AdminNotificationBell
              variant="desktop"
              items={notifications}
              unreadCount={unreadAlertsCount}
              soundMuted={soundMuted}
              onToggleSoundMuted={onToggleSoundMuted}
              onMarkAllSeen={onMarkAlertsSeen}
              onSelectNotification={onSelectNotification}
            />

            <ThemeToggleButton size="touch" testId="admin-top-theme-toggle" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-label="Admin profile and logout menu"
                data-testid="admin-profile-menu-button"
                className="min-h-[44px] flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] shadow-xs transition-colors cursor-pointer text-left"
              >
                <div className="w-7 h-7 rounded-full bg-[var(--brand-primary)] border border-[var(--brand-gold)]/65 text-white flex items-center justify-center text-xs font-bold uppercase shrink-0">
                  {adminDisplayName.slice(0, 2)}
                </div>
                <div className="text-left hidden sm:block">
                  <p className="text-xs font-bold text-[var(--text-primary)] leading-tight">
                    {adminDisplayName}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)] font-mono truncate max-w-[140px]">
                    {adminEmail || 'admin'}
                  </p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setProfileMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 vb-card rounded-2xl shadow-xl py-1.5 z-30 divide-y divide-[var(--border-subtle)]"
                  >
                    <div className="px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-[#15803D] dark:text-[#86EFAC]" aria-hidden="true" />
                        <span>Approved Admin Session</span>
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5 truncate">
                        {adminEmail}
                      </p>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onBackToStore();
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] flex items-center gap-2 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                        <span>View Storefront</span>
                      </button>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void onSignOut();
                        }}
                        data-testid="admin-logout-menuitem"
                        className="w-full min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[var(--brand-accent-ink)] hover:bg-[var(--brand-surface-tint)] flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {isOffline && (
          <div
            role="status"
            data-testid="admin-offline-banner"
            className="bg-amber-500/15 border-b border-amber-500/40 px-4 sm:px-6 lg:px-8 py-3 flex items-start sm:items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="font-semibold">Real-time updates offline:</strong> Check your internet connection. Incoming customer orders and live chat messages will resume automatically once reconnected.
            </p>
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--chrome-dark)] border-t border-[var(--brand-gold)]/25 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badgeCount = getBadgeCount(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`admin-mobile-nav-${item.id}`}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[var(--brand-gold-light)]' : 'text-white/75'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-none">{item.mobileLabel}</span>
                {badgeCount > 0 && (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--brand-cream)] text-[var(--chrome-dark)] text-[10px] font-mono font-bold inline-flex items-center justify-center">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
