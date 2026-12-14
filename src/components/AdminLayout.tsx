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
  orders: 'Orders Workspace',
  messages: 'Live Messages',
  customers: 'Customer Directory',
  products: 'Products & Cuts',
};

function formatAdminDisplayName(email: string | null): string {
  if (!email) return 'Admin Staff';
  const prefix = email.split('@')[0];
  // Convert dot or underscore or hyphen to spaces and capitalize
  return prefix
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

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
      className="min-h-screen bg-[#F8F4EC] text-[#171412] flex flex-col lg:flex-row"
      data-testid="admin-shell"
    >
      {/* Desktop Left Charcoal Sidebar (#171412) with Gold Icons & Victoria Butcheries Logo */}
      <aside
        aria-label="Admin Navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#111111] text-white border-r border-[#C9CDD2]/30 z-30"
      >
        {/* Brand Block with Logo */}
        <div className="px-5 py-4 border-b border-white/10 space-y-2">
          <div className="bg-white px-2 py-1.5 rounded-lg shadow-xs inline-block">
            <img
              src="/logo.jpeg"
              alt="Victoria Butcheries Limited logo"
              className="h-9 w-auto max-w-[150px] object-contain"
            />
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9CDD2]">
            Operations Portal
          </p>
        </div>

        {/* Navigation Links with Steel Icons & Badges */}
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
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#E31E24] text-white shadow-sm ring-1 ring-[#C9CDD2]/45'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-white' : 'text-[#C9CDD2]'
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
                        ? 'bg-[#111111] text-[#C9CDD2]'
                        : 'bg-[#E31E24] text-white'
                    }`}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Quick View Storefront & Sign Out */}
        <div className="px-4 py-4 border-t border-white/10 space-y-2 bg-[#12100E]">
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full min-h-[40px] px-3 py-2 rounded-md border border-white/15 text-xs font-semibold text-white/90 hover:bg-white/5 hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#C9CDD2]" aria-hidden="true" />
            <span>View Storefront</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            data-testid="admin-signout-desktop"
            className="w-full min-h-[40px] px-3 py-2 rounded-md bg-white/10 text-xs font-semibold text-white hover:bg-[#E31E24] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-[#C9CDD2]" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#111111] text-white border-b border-[#C9CDD2]/30">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2">
            <div className="bg-white px-2 py-1 rounded shadow-xs">
              <img
                src="/logo.jpeg"
                alt="Victoria Butcheries Limited logo"
                className="h-6 w-auto max-w-[100px] object-contain"
              />
            </div>
            <h1 className="font-display text-sm font-bold text-white truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToStore}
              aria-label="View public storefront"
              className="w-9 h-9 rounded-md border border-white/15 inline-flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-[#C9CDD2]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              data-testid="admin-signout-mobile"
              className="min-h-[36px] px-3 rounded-md bg-white/10 text-xs font-semibold text-white hover:bg-[#E31E24] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#C9CDD2]" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col">
        {/* "Today" Header with Admin Name and Logout Menu (Desktop & Tablet) */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-[#F8F4EC]/95 backdrop-blur-md border-b border-[#E5DCCD] px-8 h-16 items-center justify-between gap-4">
          {/* Today Date Indicator */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white border border-[#E5DCCD] flex items-center justify-center text-[#6E0F1F] shadow-xs">
              <Calendar className="w-4 h-4 text-[#B8935A]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#756A5F] leading-none">
                Today
              </p>
              <p className="font-display text-sm font-bold text-[#171412] mt-0.5">
                {todayFormatted}
              </p>
            </div>
          </div>

          {/* Admin Profile & Logout Dropdown Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-label="Admin profile and logout menu"
              data-testid="admin-profile-menu-button"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white border border-[#E5DCCD] hover:border-[#B8935A] shadow-xs transition-colors cursor-pointer text-left"
            >
              <div className="w-7 h-7 rounded-full bg-[#6E0F1F] text-white flex items-center justify-center text-xs font-bold uppercase">
                {adminDisplayName.slice(0, 2)}
              </div>
              <div className="text-left hidden sm:block">
                <p className="text-xs font-bold text-[#171412] leading-tight">
                  {adminDisplayName}
                </p>
                <p className="text-[10px] text-[#756A5F] font-mono truncate max-w-[140px]">
                  {adminEmail || 'admin'}
                </p>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#756A5F] transition-transform ${
                  profileMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {/* Profile Dropdown Menu */}
            {profileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setProfileMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white border border-[#E5DCCD] shadow-lg py-1.5 z-30 divide-y divide-[#EFE8DC] animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold text-[#171412] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                      <span>Approved Admin Session</span>
                    </p>
                    <p className="text-[10px] text-[#756A5F] font-mono mt-0.5 truncate">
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
                      className="w-full px-3.5 py-2 text-xs font-medium text-[#171412] hover:bg-[#F8F4EC] flex items-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#B8935A]" aria-hidden="true" />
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
                      className="w-full px-3.5 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Main Content Area: pb-28 ensures mobile bottom nav never covers content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Charcoal, <= 64px height, >= 44px touch targets) */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111111] border-t border-[#C9CDD2]/30 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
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
                    ? 'bg-[#E31E24] text-white'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#C9CDD2]'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-none">{item.mobileLabel}</span>
                {badgeCount > 0 && (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C9CDD2] text-[#111111] text-[10px] font-mono font-bold inline-flex items-center justify-center">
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
