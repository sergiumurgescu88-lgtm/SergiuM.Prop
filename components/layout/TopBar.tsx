'use client';

import { Suspense, lazy, memo, useCallback, useEffect, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  BellPlus,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CreditCard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type { AccountSummary, NavRoute } from '@/types/trading';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { ConnectionStatus } from '@/components/realtime/ConnectionStatus';
import { PriceFlash } from '@/components/realtime/PriceFlash';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAuth } from '@/contexts/AuthContext';
import { useAppStore } from '@/lib/store';
import { marketWsClient } from '@/lib/websocket';
import { prefetchModals } from '@/lib/routePrefetch';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

const PlaceOrderModal = lazy(() =>
  import('@/components/modals/PlaceOrderModal').then((m) => ({
    default: m.PlaceOrderModal,
  }))
);
const AlertModal = lazy(() =>
  import('@/components/modals/AlertModal').then((m) => ({
    default: m.AlertModal,
  }))
);

export interface TopBarProps {
  activeRoute: NavRoute;
  account: AccountSummary;
  onOpenMobileMenu: () => void;
  onLogout?: () => void;
}

const ROUTE_LABELS: Record<NavRoute, string> = {
  overview: 'Dashboard',
  terminal: 'Trading',
  signals: 'Signals',
  'copy-trading': 'Copy Trading',
  'trader-profile': 'Trader Profile',
  'copy-trades': 'My Copy Trades',
  'apply-trader': 'Become a Trader',
  'trader-dashboard': 'Trader Desk',
  positions: 'Positions',
  analytics: 'Analytics',
  analysis: 'AI Market Analysis',
  'risk-analysis': 'Risk & Monte Carlo',
  backtest: 'Backtest Simulator',
  insights: 'AI Daily Insights',
  calendar: 'Macro Calendar',
  livestream: 'Live Stream',
  'livestream-schedule': 'Stream Schedule',
  chat: 'Trading Assistant',
  settings: 'Settings',
  pricing: 'Pricing Plans',
  subscription: 'Subscription & Monetization',
  checkout: 'Checkout',
  billing: 'Billing Portal',
  affiliate: 'Affiliate Program',
  courses: 'Trading Courses',
  merch: 'Merch Store',
  indicators: 'Premium Indicators',
  docs: 'Documentation',
  login: 'Sign In',
  register: 'Create Account',
  'forgot-password': 'Reset Password',
  admin: 'Admin RBAC',
};

interface SymbolInstrument {
  symbol: string;
  name: string;
  basePrice: number;
  decimals: number;
}

const SYMBOLS: SymbolInstrument[] = [
  { symbol: 'XAUUSD', name: 'Spot Gold / USD', basePrice: 3705.0, decimals: 2 },
  { symbol: 'EURUSD', name: 'Euro / US Dollar', basePrice: 1.0542, decimals: 4 },
  { symbol: 'GBPUSD', name: 'British Pound / USD', basePrice: 1.2748, decimals: 4 },
  { symbol: 'USDJPY', name: 'US Dollar / Yen', basePrice: 151.84, decimals: 2 },
  { symbol: 'XAGUSD', name: 'Spot Silver / USD', basePrice: 31.64, decimals: 2 },
];

const AVATAR_SRC = '/src/assets/images/avatar_trader_profile_1796931596065.jpg';

export const TopBar = memo(function TopBar({
  activeRoute,
  account,
  onOpenMobileMenu,
  onLogout,
}: TopBarProps) {
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderModalMounted, setOrderModalMounted] = useState(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertModalMounted, setAlertModalMounted] = useState(false);

  const quote = useTradingStore((s) => s.quote);
  const theme = useTradingStore((s) => s.theme);
  const toggleTheme = useTradingStore((s) => s.toggleTheme);
  const notifications = useTradingStore((s) => s.notifications);
  const markNotificationRead = useTradingStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useTradingStore(
    (s) => s.markAllNotificationsRead
  );
  const clearNotifications = useTradingStore((s) => s.clearNotifications);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);

  const { user, isAuthenticated, logout } = useAuth();
  const currentSymbol = useAppStore((s) => s.currentSymbol);
  const setSymbol = useAppStore((s) => s.setSymbol);
  const setAppTheme = useAppStore((s) => s.setTheme);
  const setConnectionStatus = useAppStore((s) => s.setConnectionStatus);

  useEffect(() => {
    const unsub = marketWsClient.onConnectionStateChange((nextState) => {
      setConnectionStatus(nextState === 'connected');
    });
    return () => unsub();
  }, [setConnectionStatus]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getLiveSymbolPrice = (item: SymbolInstrument): string => {
    if (item.symbol === 'XAUUSD') {
      return `$${formatPrice(quote.mid)}`;
    }
    const deltaRatio = (quote.mid - 3705.0) / 3705.0;
    const derived = item.basePrice * (1 + deltaRatio * 0.12);
    return derived.toFixed(item.decimals);
  };

  const activeInstrument =
    SYMBOLS.find((s) => s.symbol === currentSymbol) ?? SYMBOLS[0];

  const handleThemeSwitch = useCallback(() => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    setAppTheme(nextTheme);
  }, [theme, toggleTheme, setAppTheme]);

  const handleLogout = useCallback(async () => {
    await logout();
    onLogout?.();
  }, [logout, onLogout]);

  const openOrderModal = useCallback(() => {
    setOrderModalMounted(true);
    setOrderModalOpen(true);
  }, []);

  const openAlertModal = useCallback(() => {
    setAlertModalMounted(true);
    setAlertModalOpen(true);
  }, []);

  const getNumericSymbolPrice = (item: SymbolInstrument): number => {
    if (item.symbol === 'XAUUSD') {
      return quote.mid;
    }
    const deltaRatio = (quote.mid - 3705.0) / 3705.0;
    return Number((item.basePrice * (1 + deltaRatio * 0.12)).toFixed(item.decimals));
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-[#242424] bg-white/90 dark:bg-[#0D0F13]/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 min-h-16">
        {/* Left: Mobile Trigger & Breadcrumb Navigation */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-sm min-w-0"
          >
            <button
              type="button"
              onClick={() => setActiveRoute('overview')}
              className="hidden sm:inline text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
            >
              AurumDesk
            </button>
            <ChevronRight
              className="hidden sm:inline h-3.5 w-3.5 text-slate-400 dark:text-slate-600 shrink-0"
              aria-hidden="true"
            />
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {ROUTE_LABELS[activeRoute]}
            </span>
          </nav>
        </div>

        {/* Center: Symbol Selector Dropdown with Live Price */}
        <div className="order-3 sm:order-2 w-full sm:w-auto flex justify-start sm:justify-center">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Select trading symbol"
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-1.5 text-xs hover:border-[#FFD700]/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
              >
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeInstrument.symbol}
                </span>
                <PriceFlash
                  value={getNumericSymbolPrice(activeInstrument)}
                  intensity="subtle"
                  durationMs={300}
                  format={() => getLiveSymbolPrice(activeInstrument)}
                  className="font-semibold text-[#D97706] dark:text-[#FFD700]"
                />
                <ChevronDown
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="center"
                sideOffset={8}
                className="z-50 w-64 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-1.5 shadow-2xl"
              >
                {SYMBOLS.map((item) => {
                  const selected = item.symbol === currentSymbol;
                  return (
                    <DropdownMenu.Item
                      key={item.symbol}
                      onSelect={() => setSymbol(item.symbol)}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-xs cursor-pointer outline-none transition-colors',
                        selected
                          ? 'bg-[#FFD700]/12 text-[#B45309] dark:text-[#FFD700]'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Check
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            selected ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        <div className="truncate">
                          <div className="font-semibold">{item.symbol}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {item.name}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono font-medium tabular-nums">
                        {getLiveSymbolPrice(item)}
                      </span>
                    </DropdownMenu.Item>
                  );
                })}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>

        {/* Right: Connection Status, Notifications, Theme Toggle, User Dropdown */}
        <div className="order-2 sm:order-3 flex items-center gap-2 sm:gap-3 shrink-0">
          {/* WebSocket Connection Telemetry */}
          <div className="hidden md:block">
            <ConnectionStatus />
          </div>

          {/* Quick New Order */}
          <button
            type="button"
            onClick={openOrderModal}
            onMouseEnter={prefetchModals}
            onFocus={prefetchModals}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-2.5 py-1.5 text-xs font-semibold text-[#090B0E] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Order</span>
          </button>

          {/* Price Alerts Manager */}
          <button
            type="button"
            onClick={openAlertModal}
            onMouseEnter={prefetchModals}
            onFocus={prefetchModals}
            aria-label="Manage price alerts"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
          >
            <BellPlus className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Notifications Bell */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-[#3b3b3b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFD700] px-1 font-mono text-[10px] font-bold text-[#090B0E] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-80 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-2 shadow-2xl"
              >
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-200 dark:border-[#2a2a2a]">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Notifications ({unreadCount})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-slate-500 hover:text-[#D97706] dark:text-slate-400 dark:hover:text-[#FFD700] flex items-center gap-1"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Read all
                    </button>
                    <button
                      type="button"
                      onClick={clearNotifications}
                      aria-label="Clear all notifications"
                      className="text-[11px] text-slate-500 hover:text-red-500 dark:text-slate-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto py-1 space-y-1">
                  {notifications.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      No new desk notifications.
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <DropdownMenu.Item
                        key={item.id}
                        onSelect={() => markNotificationRead(item.id)}
                        className={cn(
                          'flex flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left outline-none cursor-pointer transition-colors',
                          item.read
                            ? 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                            : 'bg-[#FFD700]/10 hover:bg-[#FFD700]/15'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {item.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.detail}
                        </p>
                      </DropdownMenu.Item>
                    ))
                  )}
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={handleThemeSwitch}
            aria-label={
              theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-[#3b3b3b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FFD700]" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {/* User Avatar Dropdown (Profile, Settings, Logout) */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Open user account menu"
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] p-1 pr-2 hover:border-slate-300 dark:hover:border-[#3b3b3b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
              >
                <OptimizedImage
                  src={user?.avatar || AVATAR_SRC}
                  alt="User avatar"
                  width={28}
                  height={28}
                  sizes="28px"
                  priority
                  className="h-7 w-7 rounded-md object-cover"
                  fallback={
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#FFD700]/20 text-xs font-semibold text-[#FFD700]">
                      ST
                    </span>
                  }
                />
                <ChevronDown
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="z-50 w-56 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-1.5 shadow-2xl text-xs"
              >
                <div className="px-2.5 py-2 border-b border-slate-200 dark:border-[#2a2a2a]">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {user?.name ?? 'Guest Preview'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAuthenticated && user
                      ? `${user.role} · ${user.subscription} plan`
                      : `${account.tier} · 1:${account.leverage}`}
                  </div>
                </div>

                <div className="py-1 space-y-0.5">
                  {!isAuthenticated ? (
                    <>
                      <DropdownMenu.Item
                        onSelect={() => setActiveRoute('login')}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[#B45309] dark:text-[#FFD700] font-medium hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                      >
                        <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sign In</span>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        onSelect={() => setActiveRoute('register')}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Create Account</span>
                      </DropdownMenu.Item>
                    </>
                  ) : (
                    <DropdownMenu.Item
                      onSelect={() => setActiveRoute('overview')}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                    >
                      <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Workspace Overview</span>
                    </DropdownMenu.Item>
                  )}

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('copy-trades')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>My Copy Trades</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('trader-dashboard')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Trader Desk</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('pricing')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" aria-hidden="true" />
                    <span>Upgrade Plans</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('billing')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Billing &amp; Invoices</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('affiliate')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Affiliate Program</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('admin')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>RBAC &amp; Users</span>
                  </DropdownMenu.Item>

                  <DropdownMenu.Item
                    onSelect={() => setActiveRoute('settings')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer outline-none"
                  >
                    <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Settings</span>
                  </DropdownMenu.Item>

                  {isAuthenticated && (
                    <>
                      <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-[#2a2a2a]" />

                      <DropdownMenu.Item
                        onSelect={() => void handleLogout()}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer outline-none"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Logout</span>
                      </DropdownMenu.Item>
                    </>
                  )}
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>

      {orderModalMounted && (
        <Suspense fallback={null}>
          <PlaceOrderModal open={orderModalOpen} onOpenChange={setOrderModalOpen} />
        </Suspense>
      )}
      {alertModalMounted && (
        <Suspense fallback={null}>
          <AlertModal open={alertModalOpen} onOpenChange={setAlertModalOpen} />
        </Suspense>
      )}
    </header>
  );
});
