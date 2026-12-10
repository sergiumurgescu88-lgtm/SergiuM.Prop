'use client';

import {
  Suspense,
  lazy,
  useCallback,
  useState,
  type ComponentType,
} from 'react';
import { motion } from 'framer-motion';
import type { BillingCycle } from '@/lib/billingPlans';
import type { SubscriptionTier } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission } from '@/lib/rbac';
import { RoleRestrictedNotice } from '@/components/auth/RoleGuard';
import { AccountOverview } from '@/components/widgets/AccountOverview';
import { LivePrice } from '@/components/widgets/LivePrice';
import { ActivePositions } from '@/components/widgets/ActivePositions';
import { RecentSignals } from '@/components/widgets/RecentSignals';
import { QuickTrade } from '@/components/widgets/QuickTrade';
import { PnLGauge } from '@/components/realtime/PnLGauge';
import { ResponsiveList } from '@/components/lists/ResponsiveList';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculatePositionPnl,
  formatCurrency,
  formatLots,
  formatPrice,
} from '@/lib/format';
import type { NavRoute } from '@/types/trading';
import { cn } from '@/lib/utils';

function lazyNamed<TProps>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string
) {
  return lazy(async () => {
    const mod = await loader();
    return {
      default: mod[exportName] as ComponentType<TProps>,
    };
  });
}

// Heavy charting & terminal visualization chunks (loaded on demand)
const TradingViewChart = lazyNamed<{ height?: number }>(
  () => import('@/components/charts/TradingViewChart'),
  'TradingViewChart'
);
const PerformanceChart = lazyNamed(
  () => import('@/components/widgets/PerformanceChart'),
  'PerformanceChart'
);
const CorrelationMatrix = lazyNamed(
  () => import('@/components/charts/CorrelationMatrix'),
  'CorrelationMatrix'
);
const DistributionChart = lazyNamed(
  () => import('@/components/charts/DistributionChart'),
  'DistributionChart'
);
const EquityCurveChart = lazyNamed(
  () => import('@/components/charts/EquityCurveChart'),
  'EquityCurveChart'
);
const PerformanceHeatmap = lazyNamed(
  () => import('@/components/charts/PerformanceHeatmap'),
  'PerformanceHeatmap'
);

const CorrelationScatter = lazyNamed(
  () => import('@/components/visualizations/CorrelationScatter'),
  'CorrelationScatter'
);
const DrawdownAnalysis = lazyNamed(
  () => import('@/components/visualizations/DrawdownAnalysis'),
  'DrawdownAnalysis'
);
const HourlyDistribution = lazyNamed(
  () => import('@/components/visualizations/HourlyDistribution'),
  'HourlyDistribution'
);
const MarketStructure = lazyNamed(
  () => import('@/components/visualizations/MarketStructure'),
  'MarketStructure'
);
const MonteCarlo = lazyNamed(
  () => import('@/components/visualizations/MonteCarlo'),
  'MonteCarlo'
);
const OrderBookHeatmap = lazyNamed(
  () => import('@/components/visualizations/OrderBookHeatmap'),
  'OrderBookHeatmap'
);
const RiskRewardVisualizer = lazyNamed(
  () => import('@/components/visualizations/RiskRewardVisualizer'),
  'RiskRewardVisualizer'
);
const VolumeProfile = lazyNamed(
  () => import('@/components/visualizations/VolumeProfile'),
  'VolumeProfile'
);

const DepthChart = lazyNamed(
  () => import('@/components/realtime/DepthChart'),
  'DepthChart'
);
const OrderFlow = lazyNamed(
  () => import('@/components/realtime/OrderFlow'),
  'OrderFlow'
);
const MarketDepthCard = lazyNamed(
  () => import('@/components/dashboard/MarketDepthCard'),
  'MarketDepthCard'
);
const PerformanceAnalytics = lazyNamed(
  () => import('@/components/dashboard/PerformanceAnalytics'),
  'PerformanceAnalytics'
);
const MacroCalendarPanel = lazyNamed(
  () => import('@/components/dashboard/MacroCalendarPanel'),
  'MacroCalendarPanel'
);
const SettingsPanel = lazyNamed(
  () => import('@/components/dashboard/SettingsPanel'),
  'SettingsPanel'
);
const CopyTradingPanel = lazyNamed(
  () => import('@/components/dashboard/CopyTradingPanel'),
  'CopyTradingPanel'
);
const LivestreamPanel = lazyNamed(
  () => import('@/components/dashboard/LivestreamPanel'),
  'LivestreamPanel'
);
const StreamSchedule = lazyNamed<{ onNavigateStudio?: () => void }>(
  () => import('@/components/livestream/StreamSchedule'),
  'StreamSchedule'
);
const ChatWorkspace = lazyNamed(
  () => import('@/components/chat/ChatWorkspace'),
  'ChatWorkspace'
);

const PositionsTable = lazyNamed(
  () => import('@/components/tables/PositionsTable'),
  'PositionsTable'
);
const TradeHistoryTable = lazyNamed(
  () => import('@/components/tables/TradeHistoryTable'),
  'TradeHistoryTable'
);
const SignalsTable = lazyNamed(
  () => import('@/components/tables/SignalsTable'),
  'SignalsTable'
);
const CopyTradersTable = lazyNamed(
  () => import('@/components/tables/CopyTradersTable'),
  'CopyTradersTable'
);

// Route-level feature modules (split into separate chunks per page)
const MarketAnalysisView = lazyNamed(
  () => import('@/components/analysis/MarketAnalysisView'),
  'MarketAnalysisView'
);
const RiskAnalysisView = lazyNamed(
  () => import('@/components/analysis/RiskAnalysisView'),
  'RiskAnalysisView'
);
const BacktestView = lazyNamed(
  () => import('@/components/analysis/BacktestView'),
  'BacktestView'
);
const InsightsDashboardView = lazyNamed(
  () => import('@/components/analysis/InsightsDashboardView'),
  'InsightsDashboardView'
);

const ExpertTradersDirectoryView = lazyNamed<{
  onViewProfile: (traderId: string) => void;
  onOpenMyCopyTrades: () => void;
  onOpenApplyTrader: () => void;
  onOpenTraderDashboard: () => void;
}>(
  () => import('@/components/copy-trading/ExpertTradersDirectoryView'),
  'ExpertTradersDirectoryView'
);
const TraderProfileView = lazyNamed<{
  traderId: string;
  onBack?: () => void;
  onCopyStarted?: () => void;
}>(
  () => import('@/components/copy-trading/TraderProfileView'),
  'TraderProfileView'
);
const MyCopyTradesView = lazyNamed<{
  onOpenTraderProfile: (traderId: string) => void;
  onBrowseTraders: () => void;
}>(
  () => import('@/components/copy-trading/MyCopyTradesView'),
  'MyCopyTradesView'
);
const TraderApplicationView = lazyNamed(
  () => import('@/components/copy-trading/TraderApplicationView'),
  'TraderApplicationView'
);
const TraderDashboardView = lazyNamed(
  () => import('@/components/copy-trading/TraderDashboardView'),
  'TraderDashboardView'
);

const PricingView = lazyNamed<{
  onSelectPlan: (plan: SubscriptionTier, cycle: BillingCycle) => void;
  onOpenBillingPortal: () => void;
  onOpenAffiliate: () => void;
  onOpenCourses: () => void;
  onOpenMerch: () => void;
  onOpenIndicators: () => void;
}>(() => import('@/components/billing/PricingView'), 'PricingView');
const CheckoutView = lazyNamed<{
  initialPlan: SubscriptionTier;
  initialCycle: BillingCycle;
  onBackToPricing: () => void;
  onOpenBillingPortal: () => void;
}>(() => import('@/components/billing/CheckoutView'), 'CheckoutView');
const BillingPortalView = lazyNamed<{
  onGoToCheckout: (plan: SubscriptionTier, cycle: BillingCycle) => void;
  onGoToPricing: () => void;
}>(() => import('@/components/billing/BillingPortalView'), 'BillingPortalView');
const AffiliateView = lazyNamed(
  () => import('@/components/billing/AffiliateView'),
  'AffiliateView'
);
const CommissionModelPanel = lazyNamed(
  () => import('@/components/billing/CommissionModelPanel'),
  'CommissionModelPanel'
);

const CoursesView = lazyNamed(
  () => import('@/components/monetization/CoursesView'),
  'CoursesView'
);
const IndicatorsView = lazyNamed(
  () => import('@/components/monetization/IndicatorsView'),
  'IndicatorsView'
);
const MerchView = lazyNamed(
  () => import('@/components/monetization/MerchView'),
  'MerchView'
);
const DocumentationView = lazyNamed(
  () => import('@/components/docs/DocumentationView'),
  'DocumentationView'
);

const LoginView = lazyNamed<{
  onSuccess?: () => void;
  onNavigateRegister?: () => void;
  onNavigateForgot?: () => void;
}>(() => import('@/components/auth/LoginView'), 'LoginView');
const RegisterView = lazyNamed<{
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}>(() => import('@/components/auth/RegisterView'), 'RegisterView');
const ForgotPasswordView = lazyNamed<{
  onNavigateLogin?: () => void;
}>(() => import('@/components/auth/ForgotPasswordView'), 'ForgotPasswordView');
const AdminUsersPanel = lazyNamed<{
  onOpenLogin?: () => void;
}>(() => import('@/components/auth/AdminUsersPanel'), 'AdminUsersPanel');

function PanelSkeleton({ height = 320 }: { height?: number }) {
  return (
    <div
      style={{ minHeight: `${height}px` }}
      aria-busy="true"
      className="w-full animate-pulse rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white/60 dark:bg-[#12151B]"
    />
  );
}

interface DashboardOverviewProps {
  routeOverride?: NavRoute;
}

type TerminalLabTab = 'volume-profile' | 'market-structure' | 'risk-reward';
type DepthTab = 'heatmap' | 'ladder';

export function DashboardOverview({ routeOverride }: DashboardOverviewProps) {
  const storeRoute = useTradingStore((s) => s.activeRoute);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const positions = useTradingStore((s) => s.positions);
  const closePosition = useTradingStore((s) => s.closePosition);
  const { user, isAuthenticated } = useAuth();
  const [listMode, setListMode] = useState<'table' | 'cards'>('table');
  const [terminalLabTab, setTerminalLabTab] =
    useState<TerminalLabTab>('volume-profile');
  const [depthTab, setDepthTab] = useState<DepthTab>('heatmap');
  const [checkoutSelection, setCheckoutSelection] = useState<{
    plan: SubscriptionTier;
    cycle: BillingCycle;
  }>({ plan: 'pro', cycle: 'monthly' });
  const [selectedTraderId, setSelectedTraderId] = useState('elena-rostova');
  const activeRoute = routeOverride ?? storeRoute;
  const canPlaceTrades = !isAuthenticated || hasPermission(user, 'trade:place');
  const canViewSignals = !isAuthenticated || hasPermission(user, 'signals:view');

  const handleOpenLogin = useCallback(() => setActiveRoute('login'), [setActiveRoute]);
  const handleSelectPlan = useCallback(
    (plan: SubscriptionTier, cycle: BillingCycle) => {
      setCheckoutSelection({ plan, cycle });
      setActiveRoute('checkout');
    },
    [setActiveRoute]
  );

  return (
    <motion.div
      key={activeRoute}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6"
    >
      {activeRoute === 'overview' && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-7 flex flex-col gap-6">
              <LivePrice />
              <Suspense fallback={<PanelSkeleton height={480} />}>
                <TradingViewChart height={410} />
              </Suspense>
            </div>

            <div className="xl:col-span-5 flex flex-col gap-6">
              <AccountOverview />
              <QuickTrade />
            </div>
          </div>

          <ActivePositions />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">
              <Suspense fallback={<PanelSkeleton height={340} />}>
                <PerformanceChart />
              </Suspense>
            </div>
            <div className="xl:col-span-3">
              <PnLGauge />
            </div>
            <div className="xl:col-span-4">
              <RecentSignals />
            </div>
          </div>
        </>
      )}

      {activeRoute === 'terminal' && (
        <>
          <LivePrice />
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 space-y-6">
              <Suspense fallback={<PanelSkeleton height={580} />}>
                <TradingViewChart height={520} />
              </Suspense>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Execution &amp; Structure Lab
                  </span>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-1 border border-slate-200 dark:border-[#2a2a2a]">
                    {(
                      [
                        { id: 'volume-profile', label: 'Volume Profile' },
                        { id: 'market-structure', label: 'Market Structure (SMC)' },
                        { id: 'risk-reward', label: 'Risk / Reward Planner' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTerminalLabTab(tab.id)}
                        className={cn(
                          'px-2.5 py-1 rounded text-xs font-medium transition-colors',
                          terminalLabTab === tab.id
                            ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Suspense fallback={<PanelSkeleton height={300} />}>
                  {terminalLabTab === 'volume-profile' && <VolumeProfile />}
                  {terminalLabTab === 'market-structure' && <MarketStructure />}
                  {terminalLabTab === 'risk-reward' && <RiskRewardVisualizer />}
                </Suspense>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <Suspense fallback={<PanelSkeleton height={280} />}>
                  <DepthChart />
                </Suspense>
                <Suspense fallback={<PanelSkeleton height={280} />}>
                  <OrderFlow />
                </Suspense>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Position View Mode
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-1 border border-slate-200 dark:border-[#2a2a2a]">
                  <button
                    type="button"
                    onClick={() => setListMode('table')}
                    className={cn(
                      'px-2.5 py-1 rounded text-xs font-medium transition-colors',
                      listMode === 'table'
                        ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    Data Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setListMode('cards')}
                    className={cn(
                      'px-2.5 py-1 rounded text-xs font-medium transition-colors',
                      listMode === 'cards'
                        ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    Swipe Cards
                  </button>
                </div>
              </div>

              {listMode === 'table' ? (
                <Suspense fallback={<PanelSkeleton height={260} />}>
                  <PositionsTable />
                </Suspense>
              ) : (
                <ResponsiveList
                  items={positions}
                  onDelete={(pos) => closePosition(pos.id)}
                  renderItem={(pos) => {
                    const net =
                      calculatePositionPnl(
                        pos.side,
                        pos.entryPrice,
                        pos.currentPrice,
                        pos.volumeLots
                      ) +
                      pos.swap +
                      pos.commission;
                    return (
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {pos.symbol} ·{' '}
                            <span
                              className={
                                pos.side === 'BUY'
                                  ? 'text-emerald-500'
                                  : 'text-red-500'
                              }
                            >
                              {pos.side}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {formatLots(pos.volumeLots)} lots @ $
                            {formatPrice(pos.entryPrice)}
                          </div>
                        </div>
                        <div
                          className={cn(
                            'font-mono font-semibold tabular-nums',
                            net >= 0 ? 'text-emerald-500' : 'text-red-500'
                          )}
                        >
                          {formatCurrency(net, true)}
                        </div>
                      </div>
                    );
                  }}
                />
              )}
            </div>

            <div className="xl:col-span-4 space-y-6">
              {canPlaceTrades ? (
                <QuickTrade />
              ) : (
                <RoleRestrictedNotice
                  requiredRole="trader"
                  onOpenAuth={handleOpenLogin}
                />
              )}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Liquidity View
                  </span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-1 border border-slate-200 dark:border-[#2a2a2a]">
                    <button
                      type="button"
                      onClick={() => setDepthTab('heatmap')}
                      className={cn(
                        'px-2.5 py-1 rounded text-xs font-medium transition-colors',
                        depthTab === 'heatmap'
                          ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      DOM Heatmap
                    </button>
                    <button
                      type="button"
                      onClick={() => setDepthTab('ladder')}
                      className={cn(
                        'px-2.5 py-1 rounded text-xs font-medium transition-colors',
                        depthTab === 'ladder'
                          ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      Depth Ladder
                    </button>
                  </div>
                </div>
                <Suspense fallback={<PanelSkeleton height={340} />}>
                  {depthTab === 'heatmap' ? (
                    <OrderBookHeatmap />
                  ) : (
                    <MarketDepthCard />
                  )}
                </Suspense>
              </div>
            </div>
          </div>
        </>
      )}

      {activeRoute === 'signals' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          {canViewSignals ? (
            <SignalsTable />
          ) : (
            <RoleRestrictedNotice
              requiredRole="trader"
              onOpenAuth={handleOpenLogin}
            />
          )}
          <MacroCalendarPanel />
        </Suspense>
      )}

      {activeRoute === 'copy-trading' && (
        <Suspense fallback={<PanelSkeleton height={560} />}>
          <ExpertTradersDirectoryView
            onViewProfile={(id) => {
              setSelectedTraderId(id);
              setActiveRoute('trader-profile');
            }}
            onOpenMyCopyTrades={() => setActiveRoute('copy-trades')}
            onOpenApplyTrader={() => setActiveRoute('apply-trader')}
            onOpenTraderDashboard={() => setActiveRoute('trader-dashboard')}
          />
          <CopyTradersTable />
          <CopyTradingPanel />
          <CommissionModelPanel />
        </Suspense>
      )}

      {activeRoute === 'trader-profile' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <TraderProfileView
            traderId={selectedTraderId}
            onBack={() => setActiveRoute('copy-trading')}
            onCopyStarted={() => setActiveRoute('copy-trades')}
          />
        </Suspense>
      )}

      {activeRoute === 'copy-trades' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <MyCopyTradesView
            onOpenTraderProfile={(id) => {
              setSelectedTraderId(id);
              setActiveRoute('trader-profile');
            }}
            onBrowseTraders={() => setActiveRoute('copy-trading')}
          />
        </Suspense>
      )}

      {activeRoute === 'apply-trader' && (
        <Suspense fallback={<PanelSkeleton height={480} />}>
          <TraderApplicationView />
        </Suspense>
      )}

      {activeRoute === 'trader-dashboard' && (
        <Suspense fallback={<PanelSkeleton height={480} />}>
          <TraderDashboardView />
        </Suspense>
      )}

      {activeRoute === 'positions' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <PositionsTable />
          <TradeHistoryTable />
        </Suspense>
      )}

      {activeRoute === 'analytics' && (
        <Suspense fallback={<PanelSkeleton height={620} />}>
          <EquityCurveChart />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
            <DrawdownAnalysis />
            <HourlyDistribution />
          </div>
          <PerformanceHeatmap />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
            <DistributionChart />
            <CorrelationMatrix />
          </div>
          <CorrelationScatter />
          <MonteCarlo />
          <TradeHistoryTable />
          <PerformanceAnalytics />
        </Suspense>
      )}

      {activeRoute === 'analysis' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <MarketAnalysisView />
        </Suspense>
      )}

      {activeRoute === 'risk-analysis' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <RiskAnalysisView />
        </Suspense>
      )}

      {activeRoute === 'backtest' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <BacktestView />
        </Suspense>
      )}

      {activeRoute === 'insights' && (
        <Suspense fallback={<PanelSkeleton height={520} />}>
          <InsightsDashboardView />
        </Suspense>
      )}

      {activeRoute === 'calendar' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <MacroCalendarPanel />
        </Suspense>
      )}

      {activeRoute === 'livestream' && (
        <Suspense fallback={<PanelSkeleton height={560} />}>
          <LivestreamPanel />
        </Suspense>
      )}

      {activeRoute === 'livestream-schedule' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <StreamSchedule onNavigateStudio={() => setActiveRoute('livestream')} />
        </Suspense>
      )}

      {activeRoute === 'chat' && (
        <Suspense fallback={<PanelSkeleton height={560} />}>
          <ChatWorkspace />
        </Suspense>
      )}

      {activeRoute === 'settings' && (
        <Suspense fallback={<PanelSkeleton height={480} />}>
          <SettingsPanel />
        </Suspense>
      )}

      {(activeRoute === 'pricing' || activeRoute === 'subscription') && (
        <Suspense fallback={<PanelSkeleton height={540} />}>
          <PricingView
            onSelectPlan={handleSelectPlan}
            onOpenBillingPortal={() => setActiveRoute('billing')}
            onOpenAffiliate={() => setActiveRoute('affiliate')}
            onOpenCourses={() => setActiveRoute('courses')}
            onOpenMerch={() => setActiveRoute('merch')}
            onOpenIndicators={() => setActiveRoute('indicators')}
          />
        </Suspense>
      )}

      {activeRoute === 'checkout' && (
        <Suspense fallback={<PanelSkeleton height={480} />}>
          <CheckoutView
            initialPlan={checkoutSelection.plan}
            initialCycle={checkoutSelection.cycle}
            onBackToPricing={() => setActiveRoute('pricing')}
            onOpenBillingPortal={() => setActiveRoute('billing')}
          />
        </Suspense>
      )}

      {activeRoute === 'billing' && (
        <Suspense fallback={<PanelSkeleton height={480} />}>
          <BillingPortalView
            onGoToCheckout={handleSelectPlan}
            onGoToPricing={() => setActiveRoute('pricing')}
          />
        </Suspense>
      )}

      {activeRoute === 'affiliate' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <AffiliateView />
        </Suspense>
      )}

      {activeRoute === 'courses' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <CoursesView />
        </Suspense>
      )}

      {activeRoute === 'merch' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <MerchView />
        </Suspense>
      )}

      {activeRoute === 'indicators' && (
        <Suspense fallback={<PanelSkeleton height={460} />}>
          <IndicatorsView />
        </Suspense>
      )}

      {activeRoute === 'docs' && (
        <Suspense fallback={<PanelSkeleton height={580} />}>
          <DocumentationView />
        </Suspense>
      )}

      {activeRoute === 'login' && (
        <div className="py-6">
          <Suspense fallback={<PanelSkeleton height={380} />}>
            <LoginView
              onSuccess={() => setActiveRoute('overview')}
              onNavigateRegister={() => setActiveRoute('register')}
              onNavigateForgot={() => setActiveRoute('forgot-password')}
            />
          </Suspense>
        </div>
      )}

      {activeRoute === 'register' && (
        <div className="py-6">
          <Suspense fallback={<PanelSkeleton height={420} />}>
            <RegisterView
              onSuccess={() => setActiveRoute('overview')}
              onNavigateLogin={handleOpenLogin}
            />
          </Suspense>
        </div>
      )}

      {activeRoute === 'forgot-password' && (
        <div className="py-6">
          <Suspense fallback={<PanelSkeleton height={340} />}>
            <ForgotPasswordView onNavigateLogin={handleOpenLogin} />
          </Suspense>
        </div>
      )}

      {activeRoute === 'admin' && (
        <Suspense fallback={<PanelSkeleton height={440} />}>
          <AdminUsersPanel onOpenLogin={handleOpenLogin} />
        </Suspense>
      )}
    </motion.div>
  );
}
