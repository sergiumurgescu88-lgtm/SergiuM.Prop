import { clientEnv } from '@/lib/env';
import { DEFAULT_FTMO_RULES, type FTMORules } from '@/types';

export interface FeatureFlags {
  copyTrading: boolean;
  aiChat: boolean;
  livestream: boolean;
}

export type FeatureFlagKey = keyof FeatureFlags;

export interface ServiceEndpoints {
  market: {
    ticker: (symbol: string) => string;
    candles: (symbol: string) => string;
    orderBook: (symbol: string) => string;
    trades: (symbol: string) => string;
  };
  trading: {
    positions: string;
    orders: string;
    closePosition: (positionId: string) => string;
    cancelOrder: (orderId: string) => string;
    signals: string;
  };
  ftmo: {
    account: string;
    rules: string;
    riskMetrics: string;
  };
  auth: {
    login: string;
    logout: string;
    refresh: string;
    session: string;
  };
  ai: {
    chat: string;
    analyzeSignal: string;
  };
  livestream: {
    status: string;
    overlay: string;
  };
  system: {
    health: string;
    metrics: string;
  };
}

export interface AppConfig {
  appName: string;
  defaultSymbol: string;
  defaultTimeframe: string;
  contractSizeOz: number;
  apiBaseUrl: string;
  wsBaseUrl: string;
  authBaseUrl: string;
  analyticsId: string;
  requestTimeoutMs: number;
  wsHeartbeatMs: number;
  wsMaxReconnectAttempts: number;
  ftmoRules: FTMORules;
  features: FeatureFlags;
  endpoints: ServiceEndpoints;
}

let runtimeFeatureOverrides: Partial<FeatureFlags> = {};

/**
 * Returns the active feature flags combining environment defaults with runtime overrides.
 */
export function getFeatureFlags(): FeatureFlags {
  return {
    copyTrading:
      runtimeFeatureOverrides.copyTrading ??
      clientEnv.NEXT_PUBLIC_ENABLE_COPY_TRADING,
    aiChat:
      runtimeFeatureOverrides.aiChat ?? clientEnv.NEXT_PUBLIC_ENABLE_AI_CHAT,
    livestream:
      runtimeFeatureOverrides.livestream ??
      clientEnv.NEXT_PUBLIC_ENABLE_LIVESTREAM,
  };
}

/**
 * Toggles a feature flag dynamically at runtime.
 */
export function setFeatureFlag(flag: FeatureFlagKey, enabled: boolean): FeatureFlags {
  runtimeFeatureOverrides = {
    ...runtimeFeatureOverrides,
    [flag]: enabled,
  };
  return getFeatureFlags();
}

/**
 * Clears all runtime feature flag overrides back to environment defaults.
 */
export function resetFeatureFlags(): FeatureFlags {
  runtimeFeatureOverrides = {};
  return getFeatureFlags();
}

export const endpoints: ServiceEndpoints = {
  market: {
    ticker: (symbol: string) => `/markets/${encodeURIComponent(symbol)}/ticker`,
    candles: (symbol: string) => `/markets/${encodeURIComponent(symbol)}/candles`,
    orderBook: (symbol: string) => `/markets/${encodeURIComponent(symbol)}/orderbook`,
    trades: (symbol: string) => `/markets/${encodeURIComponent(symbol)}/trades`,
  },
  trading: {
    positions: '/trading/positions',
    orders: '/trading/orders',
    closePosition: (positionId: string) =>
      `/trading/positions/${encodeURIComponent(positionId)}/close`,
    cancelOrder: (orderId: string) =>
      `/trading/orders/${encodeURIComponent(orderId)}/cancel`,
    signals: '/signals',
  },
  ftmo: {
    account: '/account/ftmo',
    rules: '/account/ftmo/rules',
    riskMetrics: '/account/ftmo/risk',
  },
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    session: '/auth/session',
  },
  ai: {
    chat: '/ai/chat',
    analyzeSignal: '/ai/signals/analyze',
  },
  livestream: {
    status: '/stream/status',
    overlay: '/stream/overlay',
  },
  system: {
    health: '/api/health',
    metrics: '/api/metrics',
  },
};

export const appConfig: AppConfig = {
  appName: 'PropPayouts Dashboard XAUUSD',
  defaultSymbol: 'XAUUSD',
  defaultTimeframe: '15m',
  contractSizeOz: 100,
  apiBaseUrl: clientEnv.NEXT_PUBLIC_API_URL,
  wsBaseUrl: clientEnv.NEXT_PUBLIC_WS_URL,
  authBaseUrl: clientEnv.NEXT_PUBLIC_AUTH_URL,
  analyticsId: clientEnv.NEXT_PUBLIC_GA_ID,
  requestTimeoutMs: 10_000,
  wsHeartbeatMs: 30_000,
  wsMaxReconnectAttempts: 10,
  ftmoRules: DEFAULT_FTMO_RULES,
  get features() {
    return getFeatureFlags();
  },
  endpoints,
};
