import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Calendar,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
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

  // Collapse automatically into icon-rail mode on tablet widths (768px-1023px), expandable on lg+
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    label: string;
    top: number;
  } | null>(null);

  const navRef = useRef<HTMLElement | null>(null);
  const navItemRefs = useRef<Partial<Record<AdminSection, HTMLButtonElement | null>>>({});
  const [indicatorRect, setIndicatorRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ top: 0, left: 0, width: 0, height: 0, ready: false });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleViewportChange = (e: MediaQueryListEvent) => {
      setSidebarCollapsed(!e.matches);
    };
    mq.addEventListener('change', handleViewportChange);
    return () => mq.removeEventListener('change', handleViewportChange);
  }, []);

  const syncIndicator = useCallback(() => {
    const activeButton = navItemRefs.current[activeSection];
    if (!activeButton) return;
    setIndicatorRect({
      top: activeButton.offsetTop,
      left: activeButton.offsetLeft,
      width: activeButton.offsetWidth,
      height: activeButton.offsetHeight,
      ready: activeButton.offsetHeight > 0 && activeButton.offsetWidth > 0,
    });
  }, [activeSection]);

  useLayoutEffect(() => {
    syncIndicator();
    // Re-sync after sidebar width transition completes (~260ms)
    const timerId = window.setTimeout(syncIndicator, 270);
    return () => window.clearTimeout(timerId);
  }, [syncIndicator, sidebarCollapsed]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !navRef.current) return;
    const observer = new ResizeObserver(() => {
      syncIndicator();
    });
    observer.observe(navRef.current);
    return () => observer.disconnect();
  }, [syncIndicator]);

  useEffect(() => {
    if (!sidebarCollapsed) {
      setHoveredTooltip(null);
    }
  }, [sidebarCollapsed]);

  const showCollapsedTooltip = (el: HTMLElement, label: string) => {
    if (!sidebarCollapsed) return;
    const rect = el.getBoundingClientRect();
    setHoveredTooltip({
      label,
      top: rect.top + rect.height / 2,
    });
  };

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
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col md:flex-row transition-colors duration-200 overflow-x-clip"
      data-testid="admin-shell"
    >
      {/* Desktop & Tablet Left Sidebar (icon rail on tablet, full width on desktop, smooth width transition) */}
      <aside
        aria-label="Admin Navigation"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 bg-[var(--chrome-dark)] text-white border-r border-[var(--brand-gold)]/20 z-30 transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div
          className={`py-4 border-b border-[var(--brand-gold)]/20 flex items-center justify-between gap-2 transition-[padding] duration-250 ${
            sidebarCollapsed ? 'pl-4 pr-3 flex-col gap-3' : 'pl-5 pr-3.5'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <BrandEmblem variant="compact" />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white leading-tight truncate">
                  Victoria Butcheries
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--brand-gold-light)] mt-0.5 truncate">
                  Operations Portal
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
            data-testid="admin-sidebar-collapse-toggle"
            className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full text-white/70 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-[0.95]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav
          ref={navRef}
          className={`relative flex-1 py-5 space-y-1.5 overflow-y-auto transition-[padding] duration-250 ${
            sidebarCollapsed ? 'pl-3.5 pr-3.5' : 'pl-5 pr-4'
          }`}
        >
          {/* Sliding active burgundy indicator with thin gold edge */}
          {indicatorRect.ready && (
            <div
              aria-hidden="true"
              className="absolute top-0 z-0 rounded-full bg-[var(--brand-primary)] border border-[var(--brand-gold)]/75 shadow-sm pointer-events-none transition-[transform,width,height] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                left: `${indicatorRect.left}px`,
                width: `${indicatorRect.width}px`,
                height: `${indicatorRect.height}px`,
                transform: `translate3d(0, ${indicatorRect.top}px, 0)`,
              }}
            />
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badgeCount = getBadgeCount(item.id);
            const isUnreadMessageAlert = item.id === 'messages' && badgeCount > 0;

            return (
              <button
                key={item.id}
                ref={(el) => {
                  navItemRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => onSelectSection(item.id)}
                onMouseEnter={(e) => showCollapsedTooltip(e.currentTarget, item.label)}
                onMouseLeave={() => setHoveredTooltip(null)}
                onFocus={(e) => showCollapsedTooltip(e.currentTarget, item.label)}
                onBlur={() => setHoveredTooltip(null)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                data-testid={`admin-nav-${item.id}`}
                className={`relative z-10 w-full min-h-[44px] rounded-full text-sm font-semibold flex items-center transition-colors duration-200 cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold-light)] ${
                  sidebarCollapsed
                    ? 'justify-center px-2 py-2.5'
                    : 'justify-between gap-2 px-4 py-2.5'
                } ${
                  isActive
                    ? indicatorRect.ready
                      ? 'text-white'
                      : 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/65 shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className={`flex items-center min-w-0 ${
                    sidebarCollapsed ? 'justify-center' : 'gap-3'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors duration-200 ${
                      isActive ? 'text-[var(--brand-gold-light)]' : 'text-white/75'
                    }`}
                    aria-hidden="true"
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>

                {badgeCount > 0 && !sidebarCollapsed && (
                  <span
                    data-testid={`admin-badge-${item.id}`}
                    className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-mono tabular-nums font-bold inline-flex items-center justify-center shrink-0 ${
                      isUnreadMessageAlert
                        ? 'bg-[#DC2626] text-white border border-white/25 admin-unread-badge-pulse'
                        : isActive
                        ? 'bg-[var(--brand-cream)] text-[var(--chrome-dark)]'
                        : 'bg-[var(--brand-primary)] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}

                {badgeCount > 0 && sidebarCollapsed && (
                  <span
                    data-testid={`admin-badge-${item.id}`}
                    className={`absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono tabular-nums font-bold inline-flex items-center justify-center ${
                      isUnreadMessageAlert
                        ? 'bg-[#DC2626] text-white admin-unread-badge-pulse'
                        : 'bg-[var(--brand-cream)] text-[var(--chrome-dark)]'
                    }`}
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div
          className={`py-4 border-t border-[var(--brand-gold)]/20 space-y-2.5 bg-black/25 transition-[padding] duration-250 ${
            sidebarCollapsed ? 'pl-3.5 pr-3.5' : 'pl-5 pr-4'
          }`}
        >
          <button
            type="button"
            onClick={onBackToStore}
            onMouseEnter={(e) => showCollapsedTooltip(e.currentTarget, 'View Storefront')}
            onMouseLeave={() => setHoveredTooltip(null)}
            onFocus={(e) => showCollapsedTooltip(e.currentTarget, 'View Storefront')}
            onBlur={() => setHoveredTooltip(null)}
            aria-label="View Storefront"
            className={`w-full min-h-[44px] rounded-full border border-[var(--brand-gold)] text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.97] ${
              sidebarCollapsed ? 'px-2' : 'px-3 py-2'
            }`}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span>View Storefront</span>}
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            onMouseEnter={(e) => showCollapsedTooltip(e.currentTarget, 'Sign Out')}
            onMouseLeave={() => setHoveredTooltip(null)}
            onFocus={(e) => showCollapsedTooltip(e.currentTarget, 'Sign Out')}
            onBlur={() => setHoveredTooltip(null)}
            aria-label="Sign Out"
            data-testid="admin-signout-desktop"
            className={`w-full min-h-[44px] rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.97] ${
              sidebarCollapsed ? 'px-2' : 'px-3 py-2'
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Fixed tooltip for collapsed icon rail (never clipped by scroll containers) */}
      {sidebarCollapsed && hoveredTooltip && (
        <div
          role="tooltip"
          style={{ top: `${hoveredTooltip.top}px` }}
          className="hidden md:block fixed left-[88px] -translate-y-1/2 z-50 px-3 py-1.5 rounded-lg bg-[#1A1514] text-white border border-[var(--brand-gold)]/55 text-xs font-semibold whitespace-nowrap shadow-xl pointer-events-none"
        >
          {hoveredTooltip.label}
        </div>
      )}

      {/* Mobile Compact Top Header (< md) */}
      <header className="md:hidden sticky top-0 z-30 bg-[var(--chrome-dark)] text-white border-b border-[var(--brand-gold)]/25">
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
                        isLiveConnected ? 'bg-[#4ADE80] admin-live-dot-pulse' : 'bg-amber-300'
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
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[var(--brand-gold)]/40 inline-flex items-center justify-center text-white hover:bg-white/10 cursor-pointer active:scale-[0.96]"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Sign out"
              data-testid="admin-signout-mobile"
              className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-white/10 text-xs font-semibold text-white hover:bg-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.96]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          sidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
        }`}
      >
        {/* Desktop & Tablet Sticky Top Bar */}
        <header className="hidden md:flex sticky top-0 z-20 bg-[var(--bg-canvas)]/92 backdrop-blur-md border-b border-[var(--border-subtle)] px-6 xl:px-8 h-16 items-center justify-between gap-4 transition-colors duration-200">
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
              className={`ml-2 min-h-[32px] px-3 py-1 rounded-full border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-200 ${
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
                      isLiveConnected
                        ? 'bg-[#16A34A] dark:bg-[#4ADE80] admin-live-dot-pulse'
                        : 'bg-amber-500'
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
                className="min-h-[44px] flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--brand-gold)]/70 shadow-xs transition-colors cursor-pointer text-left active:scale-[0.98]"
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
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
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
                    className="admin-section-enter absolute right-0 mt-2 w-56 vb-admin-card rounded-2xl shadow-xl py-1.5 z-30 divide-y divide-[var(--border-subtle)]"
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

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12">
          <div key={activeSection} className="admin-section-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--chrome-dark)] border-t border-[var(--brand-gold)]/25 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badgeCount = getBadgeCount(item.id);
            const isUnreadMessageAlert = item.id === 'messages' && badgeCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`admin-mobile-nav-${item.id}`}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors duration-200 cursor-pointer active:scale-[0.96] ${
                  isActive
                    ? 'bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? 'text-[var(--brand-gold-light)]' : 'text-white/75'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-none">{item.mobileLabel}</span>
                {badgeCount > 0 && (
                  <span
                    className={`absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-bold inline-flex items-center justify-center ${
                      isUnreadMessageAlert
                        ? 'bg-[#DC2626] text-white admin-unread-badge-pulse'
                        : 'bg-[var(--brand-cream)] text-[var(--chrome-dark)]'
                    }`}
                  >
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

