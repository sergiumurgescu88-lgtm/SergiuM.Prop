import type { NavRoute } from '@/types/trading';
import { prefetchRouteData } from '@/lib/queryClient';

const prefetchedChunks = new Set<NavRoute>();

export const ROUTE_CHUNK_PRELOADERS: Partial<Record<NavRoute, Array<() => Promise<unknown>>>> = {
  overview: [
    () => import('@/components/charts/TradingViewChart'),
    () => import('@/components/widgets/PerformanceChart'),
  ],
  terminal: [
    () => import('@/components/charts/TradingViewChart'),
    () => import('@/components/visualizations/VolumeProfile'),
    () => import('@/components/realtime/DepthChart'),
    () => import('@/components/realtime/OrderFlow'),
    () => import('@/components/tables/PositionsTable'),
  ],
  signals: [
    () => import('@/components/tables/SignalsTable'),
    () => import('@/components/dashboard/MacroCalendarPanel'),
  ],
  'copy-trading': [
    () => import('@/components/copy-trading/ExpertTradersDirectoryView'),
    () => import('@/components/tables/CopyTradersTable'),
    () => import('@/components/dashboard/CopyTradingPanel'),
  ],
  'trader-profile': [
    () => import('@/components/copy-trading/TraderProfileView'),
  ],
  'copy-trades': [
    () => import('@/components/copy-trading/MyCopyTradesView'),
  ],
  'apply-trader': [
    () => import('@/components/copy-trading/TraderApplicationView'),
  ],
  'trader-dashboard': [
    () => import('@/components/copy-trading/TraderDashboardView'),
  ],
  positions: [
    () => import('@/components/tables/PositionsTable'),
    () => import('@/components/tables/TradeHistoryTable'),
  ],
  analytics: [
    () => import('@/components/charts/EquityCurveChart'),
    () => import('@/components/charts/PerformanceHeatmap'),
    () => import('@/components/charts/DistributionChart'),
    () => import('@/components/charts/CorrelationMatrix'),
    () => import('@/components/visualizations/DrawdownAnalysis'),
    () => import('@/components/visualizations/HourlyDistribution'),
    () => import('@/components/visualizations/CorrelationScatter'),
    () => import('@/components/visualizations/MonteCarlo'),
    () => import('@/components/dashboard/PerformanceAnalytics'),
  ],
  analysis: [() => import('@/components/analysis/MarketAnalysisView')],
  'risk-analysis': [() => import('@/components/analysis/RiskAnalysisView')],
  backtest: [() => import('@/components/analysis/BacktestView')],
  insights: [() => import('@/components/analysis/InsightsDashboardView')],
  calendar: [() => import('@/components/dashboard/MacroCalendarPanel')],
  livestream: [() => import('@/components/dashboard/LivestreamPanel')],
  'livestream-schedule': [
    () => import('@/components/livestream/StreamSchedule'),
  ],
  chat: [() => import('@/components/chat/ChatWorkspace')],
  settings: [() => import('@/components/dashboard/SettingsPanel')],
  pricing: [() => import('@/components/billing/PricingView')],
  subscription: [() => import('@/components/billing/PricingView')],
  checkout: [() => import('@/components/billing/CheckoutView')],
  billing: [() => import('@/components/billing/BillingPortalView')],
  affiliate: [() => import('@/components/billing/AffiliateView')],
  courses: [() => import('@/components/monetization/CoursesView')],
  merch: [() => import('@/components/monetization/MerchView')],
  indicators: [() => import('@/components/monetization/IndicatorsView')],
  docs: [() => import('@/components/docs/DocumentationView')],
  login: [() => import('@/components/auth/LoginView')],
  register: [() => import('@/components/auth/RegisterView')],
  'forgot-password': [() => import('@/components/auth/ForgotPasswordView')],
  admin: [() => import('@/components/auth/AdminUsersPanel')],
};

/**
 * Prefetch JS route chunks and warm React Query data on hover/focus.
 */
export function prefetchRoute(route: NavRoute): void {
  prefetchRouteData(route);
  if (prefetchedChunks.has(route)) return;
  prefetchedChunks.add(route);
  const loaders = ROUTE_CHUNK_PRELOADERS[route];
  if (!loaders) return;
  for (const load of loaders) {
    void load();
  }
}

export function prefetchModals(): void {
  void import('@/components/modals/PlaceOrderModal');
  void import('@/components/modals/AlertModal');
}
