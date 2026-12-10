'use client';

import { memo, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Bot,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Cpu,
  CreditCard,
  GraduationCap,
  History,
  LayoutDashboard,
  Radio,
  Scale,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { useAuth } from '@/contexts/AuthContext';
import { prefetchRoute } from '@/lib/routePrefetch';
import type { NavRoute } from '@/types/trading';
import { cn } from '@/lib/utils';

export interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName?: string;
  subscriptionLabel?: string;
  openPositionsCount?: number;
}

const AVATAR_SRC = '/src/assets/images/avatar_trader_profile_1796931596065.jpg';

const NAV_ITEMS: Array<{
  id: NavRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'terminal', label: 'Trading', icon: TrendingUp },
  { id: 'signals', label: 'Signals', icon: Zap },
  { id: 'copy-trading', label: 'Copy Trading', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'analysis', label: 'AI Analysis', icon: BrainCircuit },
  { id: 'risk-analysis', label: 'Risk Lab', icon: Scale },
  { id: 'backtest', label: 'Backtester', icon: History },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
  { id: 'livestream', label: 'Live Stream', icon: Radio },
  { id: 'chat', label: 'Trading Chat', icon: Bot },
  { id: 'pricing', label: 'Plans & Billing', icon: CreditCard },
  { id: 'courses', label: 'Courses', icon: GraduationCap },
  { id: 'indicators', label: 'Indicators', icon: Cpu },
  { id: 'merch', label: 'Merch Store', icon: ShoppingBag },
  { id: 'docs', label: 'Docs & Guides', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar = memo(function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userName = 'Sergiu Murgescu',
  subscriptionLabel = 'Elite',
  openPositionsCount = 0,
}: SidebarProps) {
  const { user, isAuthenticated } = useAuth();

  const effectiveUserName = user?.name ?? userName;
  const effectiveSubscription = user?.subscription
    ? user.subscription.charAt(0).toUpperCase() + user.subscription.slice(1)
    : subscriptionLabel;
  const effectiveRoleLabel = isAuthenticated && user ? user.role : '96% Funding Rate';

  const navItems =
    user?.role === 'admin'
      ? [...NAV_ITEMS, { id: 'admin' as NavRoute, label: 'Admin RBAC', icon: Shield }]
      : NAV_ITEMS;

  const handleSelect = useCallback(
    (route: NavRoute) => {
      onNavigate(route);
      onCloseMobile();
    },
    [onNavigate, onCloseMobile]
  );

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0D0F13] border-r border-slate-200 dark:border-[#242424]">
        <div>
          {/* Gold Gradient Brand Logo Header */}
          <div className="flex h-16 items-center justify-between px-3.5 border-b border-slate-200 dark:border-[#242424]">
            <button
              type="button"
              onClick={() => handleSelect('overview')}
              aria-label="AurumDesk Home"
              className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700] rounded-lg"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFD700] to-[#FFA500] text-[#090B0E] font-mono text-xs font-bold tracking-tight shadow-sm">
                Au
              </span>
              {!isCompact && (
                <span className="text-base font-semibold tracking-tight bg-gradient-to-r from-[#FFD700] to-[#FFA500] bg-clip-text text-transparent whitespace-nowrap">
                  AurumDesk
                </span>
              )}
            </button>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation drawer"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label="Dashboard Navigation"
            className="p-2.5 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeRoute === item.id ||
                (item.id === 'copy-trading' &&
                  (activeRoute === 'trader-profile' ||
                    activeRoute === 'copy-trades' ||
                    activeRoute === 'apply-trader' ||
                    activeRoute === 'trader-dashboard')) ||
                (item.id === 'pricing' &&
                  (activeRoute === 'subscription' ||
                    activeRoute === 'checkout' ||
                    activeRoute === 'billing' ||
                    activeRoute === 'affiliate')) ||
                (item.id === 'livestream' &&
                  activeRoute === 'livestream-schedule');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  onMouseEnter={() => prefetchRoute(item.id)}
                  onFocus={() => prefetchRoute(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={isCompact ? item.label : undefined}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 py-2.5 rounded-r-lg text-sm font-medium transition-colors whitespace-nowrap',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
                    isCompact ? 'px-2.5 justify-center' : 'px-3',
                    isActive
                      ? 'border-l-2 border-[#FFD700] bg-[#FFD700]/10 text-[#B45309] dark:text-[#FFD700]'
                      : 'border-l-2 border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive
                          ? 'text-[#D97706] dark:text-[#FFD700]'
                          : 'text-slate-400 dark:text-slate-500'
                      )}
                      aria-hidden="true"
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCompact && item.id === 'terminal' && openPositionsCount > 0 && (
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {openPositionsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Profile Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-[#242424]">
          <button
            type="button"
            onClick={() => handleSelect(isAuthenticated ? 'settings' : 'login')}
            title={
              isCompact
                ? `${effectiveUserName} · ${effectiveSubscription}`
                : undefined
            }
            className={cn(
              'w-full flex items-center gap-3 rounded-lg p-1.5 text-left hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
              isCompact && 'justify-center'
            )}
          >
            <OptimizedImage
              src={user?.avatar || AVATAR_SRC}
              alt={`${effectiveUserName} avatar`}
              width={32}
              height={32}
              sizes="32px"
              priority
              className="h-8 w-8 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-[#2a2a2a]"
              fallback={
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFD700]/20 font-mono text-xs font-semibold text-[#FFD700]">
                  {effectiveUserName.slice(0, 2).toUpperCase()}
                </span>
              }
            />

            {!isCompact && (
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {effectiveUserName}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-[#D97706] dark:text-[#FFD700]">
                    {effectiveSubscription}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{effectiveRoleLabel}</span>
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Animated Collapsible Sidebar (240px <-> 64px) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 64 : 240 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="hidden lg:block shrink-0 overflow-hidden"
      >
        <div className="sticky top-0 h-screen">{renderSidebarBody(false)}</div>
      </motion.aside>

      {/* Mobile Slide-In Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[240px] h-full"
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
});
