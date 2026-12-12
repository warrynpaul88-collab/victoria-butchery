import type { ReactNode } from 'react';
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Package,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { BUSINESS_INFO } from '../lib/butcheryLogic';
import type { AdminSection } from '../types';

interface AdminLayoutProps {
  activeSection: AdminSection;
  adminEmail: string | null;
  newOrdersCount: number;
  unreadMessagesCount: number;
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
];

const SECTION_TITLES: Record<AdminSection, string> = {
  dashboard: 'Dashboard',
  orders: 'Orders',
  messages: 'Messages',
  customers: 'Customers',
  products: 'Products',
};

export function AdminLayout({
  activeSection,
  adminEmail,
  newOrdersCount,
  unreadMessagesCount,
  onSelectSection,
  onBackToStore,
  onSignOut,
  children,
}: AdminLayoutProps) {
  const getBadgeCount = (id: AdminSection): number => {
    if (id === 'orders') return newOrdersCount;
    if (id === 'messages') return unreadMessagesCount;
    return 0;
  };

  return (
    <div
      className="min-h-screen bg-[#F8F4EC] text-[#171412] flex flex-col lg:flex-row"
      data-testid="admin-shell"
    >
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Admin Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#171412] text-[#F8F4EC] border-r border-[#B8935A]/25 z-30"
      >
        {/* Brand Block */}
        <div className="px-6 py-5 border-b border-white/10">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D8C19A]">
            Admin Panel
          </p>
          <p className="mt-1 font-display text-xl font-bold text-white tracking-tight">
            {BUSINESS_INFO.shortName}
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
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
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#6E0F1F] text-white shadow-sm ring-1 ring-[#B8935A]/45'
                    : 'text-[#D8CEC0] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#D8C19A]' : 'text-[#A89E92]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    data-testid={`admin-badge-${item.id}`}
                    className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-mono tabular-nums font-bold inline-flex items-center justify-center ${
                      isActive
                        ? 'bg-[#171412] text-[#D8C19A]'
                        : 'bg-[#6E0F1F] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Account, Storefront Link, Sign Out */}
        <div className="px-4 py-4 border-t border-white/10 space-y-2.5 bg-[#12100E]">
          {adminEmail && (
            <div className="px-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#A89E92]">
                Signed in
              </p>
              <p className="text-xs font-medium text-[#F8F4EC] truncate mt-0.5">
                {adminEmail}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onBackToStore}
            className="w-full min-h-[40px] px-3 py-2 rounded-md border border-white/15 text-xs font-semibold text-[#F8F4EC]/90 hover:bg-white/5 hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#D8C19A]" aria-hidden="true" />
            <span>View Storefront</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            data-testid="admin-signout-desktop"
            className="w-full min-h-[40px] px-3 py-2 rounded-md bg-white/10 text-xs font-semibold text-white hover:bg-[#6E0F1F] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#171412] text-white border-b border-[#B8935A]/30">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#D8C19A] leading-none">
              {BUSINESS_INFO.shortName}
            </p>
            <h1 className="font-display text-lg font-bold text-white truncate mt-0.5">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToStore}
              aria-label="View public storefront"
              className="w-9 h-9 rounded-md border border-white/15 inline-flex items-center justify-center text-[#F8F4EC] hover:bg-white/10 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              data-testid="admin-signout-mobile"
              className="min-h-[36px] px-3 rounded-md bg-white/10 text-xs font-semibold text-white hover:bg-[#6E0F1F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (Charcoal, <= 64px height, >= 44px touch targets) */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#171412] border-t border-[#B8935A]/35 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1">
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
                className={`relative min-h-[48px] rounded-md flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#6E0F1F] text-white'
                    : 'text-[#C8BEB0] hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#D8C19A]' : 'text-[#A89E92]'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-none">{item.mobileLabel}</span>
                {badgeCount > 0 && (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B8935A] text-[#171412] text-[10px] font-mono font-bold inline-flex items-center justify-center">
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
