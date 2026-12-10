import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import type {
  ApiResponse,
  Candle,
  FTMOAccount,
  Order,
  OrderType,
  Position,
  Signal,
  Ticker,
  TradeSide,
} from '@/types';
import type {
  CandlePoint,
  MacroEvent,
  OrderSubmitPayload,
  Timeframe,
} from '@/types/trading';
import {
  generateHistoricalCandles,
  INITIAL_POSITIONS,
  INITIAL_SPOT_MID,
  MACRO_EVENTS,
  BASE_SPREAD,
} from '@/lib/market-engine';

/* ============================================================================
 * Custom Error Classes
 * ============================================================================ */

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    code = 'API_ERROR',
    details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class NetworkError extends ApiError {
  constructor(message = 'Network connection failed. Please verify connectivity.') {
    super(message, 0, 'NETWORK_ERROR');
    this.name = 'NetworkError';
  }
}

export class AuthenticationError extends ApiError {
  constructor(message = 'Session expired or unauthorized. Please sign in again.') {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

export class RateLimitError extends ApiError {
  public readonly retryAfterMs?: number;

  constructor(message = 'Rate limit exceeded.', retryAfterMs?: number) {
    super(message, 429, 'RATE_LIMIT_ERROR');
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

export class ValidationError extends ApiError {
  constructor(message = 'Request payload validation failed.', details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

/* ============================================================================
 * Request / Config Types
 * ============================================================================ */

export interface OrderRequest {
  symbol: string;
  type: OrderType;
  side: TradeSide;
  quantity: number;
  price?: number;
  stopLoss?: number;
  takeProfit?: number;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retryCount?: number;
  _tokenRefreshed?: boolean;
}

/* ============================================================================
 * Environment & Token Management
 * ============================================================================ */

const ENV_API_URL =
  (typeof process !== 'undefined' &&
    (process.env?.NEXT_PUBLIC_MARKET_API_URL || process.env?.NEXT_PUBLIC_API_URL)) ||
  '';

const IS_DEMO_FALLBACK_ENV =
  !ENV_API_URL || ENV_API_URL.includes('example-bullion-feed.com');

const CSRF_COOKIE_NAME = 'aurum_csrf_token';
const MAX_RETRY_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 400;

let inMemoryAccessToken: string | null = null;

// Purge any legacy client-stored token keys from earlier builds
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('aurumdesk_access_token');
    window.localStorage.removeItem('aurumdesk_refresh_token');
  } catch {
    // Ignore restricted storage errors
  }
}

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${CSRF_COOKIE_NAME}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

export function buildSecurityHeaders(
  extra?: Record<string, string>
): Record<string, string> {
  const csrf = getCsrfTokenFromCookie();
  return {
    'X-Requested-With': 'AurumDeskClient',
    ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    ...(inMemoryAccessToken
      ? { Authorization: `Bearer ${inMemoryAccessToken}` }
      : {}),
    ...extra,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error: AxiosError): boolean {
  if (!error.response) return true; // Network or timeout failure
  const status = error.response.status;
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

/* ============================================================================
 * Axios Instance & Interceptors (HttpOnly Cookie + In-Memory Token Only)
 * ============================================================================ */

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(instance: AxiosInstance): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const response = await instance.post<{
        token?: string;
        data?: { accessToken?: string };
      }>('/api/v1/auth/refresh', {});
      const nextToken =
        response.data?.token ?? response.data?.data?.accessToken ?? null;
      setInMemoryAccessToken(nextToken);
      return nextToken;
    } catch {
      setInMemoryAccessToken(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: ENV_API_URL || undefined,
  timeout: 10_000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request Interceptor: inject in-memory bearer token, CSRF token, and metadata headers
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getInMemoryAccessToken();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    const csrf = getCsrfTokenFromCookie();
    if (csrf) {
      config.headers.set('X-CSRF-Token', csrf);
    }
    config.headers.set('X-Requested-With', 'AurumDeskClient');
    config.headers.set('X-Client-Platform', 'AurumDesk-Web');
    if (!config.headers.has('X-Request-ID')) {
      config.headers.set(
        'X-Request-ID',
        `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      );
    }
    return config;
  },
  (error) => Promise.reject(new NetworkError(error?.message))
);

// Response Interceptor: 401 token refresh, exponential backoff retry, typed errors
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; error?: string }>) => {
    const originalConfig = error.config as RetryableRequestConfig | undefined;

    // Handle 401 Unauthorized via single-flight token refresh
    if (
      error.response?.status === 401 &&
      originalConfig &&
      !originalConfig._tokenRefreshed &&
      !originalConfig.url?.includes('/auth/refresh')
    ) {
      originalConfig._tokenRefreshed = true;
      const newToken = await refreshAccessToken(apiClient);
      if (newToken) {
        originalConfig.headers.set('Authorization', `Bearer ${newToken}`);
        return apiClient.request(originalConfig);
      }
      return Promise.reject(new AuthenticationError());
    }

    // Retry transient network / 5xx / 429 failures up to MAX_RETRY_ATTEMPTS
    if (originalConfig && isRetryableError(error)) {
      const attempt = originalConfig._retryCount ?? 0;
      if (attempt < MAX_RETRY_ATTEMPTS) {
        originalConfig._retryCount = attempt + 1;
        const jitter = Math.random() * 150;
        const backoffMs = BASE_BACKOFF_MS * Math.pow(2, attempt) + jitter;
        await sleep(backoffMs);
        return apiClient.request(originalConfig);
      }
    }

    return Promise.reject(normalizeAxiosError(error));
  }
);

function normalizeAxiosError(
  error: AxiosError<{ message?: string; error?: string }>
): ApiError {
  if (!error.response) {
    return new NetworkError(error.message || 'Network request failed.');
  }

  const { status, data, headers } = error.response;
  const serverMessage =
    data?.error || data?.message || error.message || 'Unexpected API error.';

  if (status === 401) {
    return new AuthenticationError(serverMessage);
  }
  if (status === 429) {
    const retryAfterHeader = headers?.['retry-after'];
    const retryMs = retryAfterHeader ? Number(retryAfterHeader) * 1000 : undefined;
    return new RateLimitError(serverMessage, retryMs);
  }
  if (status === 400 || status === 422) {
    return new ValidationError(serverMessage, data);
  }

  return new ApiError(serverMessage, status, `HTTP_${status}`, data);
}

/* ============================================================================
 * Domain API Helpers & Fallback Seeds
 * ============================================================================ */

function normalizeTimeframe(tf: string): Timeframe {
  const upper = tf.toUpperCase();
  if (upper === '1M' || tf === '1m') return '1m';
  if (upper === '5M' || tf === '5m') return '5m';
  if (upper === '15M' || tf === '15m') return '15m';
  if (upper === '1H' || tf === '1h') return '1H';
  if (upper === '4H' || tf === '4h') return '4H';
  if (upper === '1D' || tf === '1d') return '1D';
  if (upper === '1W' || tf === '1w') return '1W';
  return '15m';
}

function toCandle(c: CandlePoint): Candle {
  return {
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume,
    timestamp: c.time * 1000,
  };
}

const FALLBACK_SIGNALS: Signal[] = [
  {
    id: 'SIG-1042',
    symbol: 'XAUUSD',
    direction: 'buy',
    entryPrice: 3702.5,
    stopLoss: 3690.0,
    takeProfit1: 3714.0,
    takeProfit2: 3724.5,
    takeProfit3: 3738.0,
    confidence: 84,
    timestamp: '2026-12-10T10:15:00Z',
    source: 'AI',
  },
  {
    id: 'SIG-1039',
    symbol: 'XAUUSD',
    direction: 'sell',
    entryPrice: 3714.8,
    stopLoss: 3722.5,
    takeProfit1: 3702.0,
    takeProfit2: 3693.0,
    takeProfit3: 3682.0,
    confidence: 71,
    timestamp: '2026-12-10T08:30:00Z',
    source: 'manual',
  },
];

/* ============================================================================
 * Primary Typed API Endpoints
 * ============================================================================ */

async function requestWithConfig<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T> | T>(config);
  const body = response.data;
  if (
    body &&
    typeof body === 'object' &&
    'success' in body &&
    'data' in body
  ) {
    const wrapped = body as ApiResponse<T>;
    if (!wrapped.success) {
      throw new ApiError(wrapped.error || 'Request failed', response.status);
    }
    return wrapped.data as T;
  }
  return body as T;
}

export async function getMarketData(symbol = 'XAUUSD'): Promise<Ticker> {
  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<Ticker>({
      method: 'GET',
      url: `/markets/${encodeURIComponent(symbol)}/ticker`,
    });
  }

  if (symbol.toUpperCase() === 'XAUUSD' && typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/market/quote');
      if (res.ok) {
        const data = (await res.json()) as {
          quote?: {
            bid: number;
            ask: number;
            mid: number;
            high24h: number;
            low24h: number;
            changePercent24h: number;
            timestamp: number;
          };
        };
        if (data.quote) {
          return {
            symbol: 'XAUUSD',
            lastPrice: data.quote.mid,
            bid: data.quote.bid,
            ask: data.quote.ask,
            high24h: data.quote.high24h,
            low24h: data.quote.low24h,
            volume24h: 184_920,
            changePercent: data.quote.changePercent24h,
            timestamp: data.quote.timestamp,
          };
        }
      }
    } catch {
      // Fall back to local baseline
    }
  }

  return {
    symbol,
    lastPrice: INITIAL_SPOT_MID,
    bid: Number((INITIAL_SPOT_MID - BASE_SPREAD / 2).toFixed(2)),
    ask: Number((INITIAL_SPOT_MID + BASE_SPREAD / 2).toFixed(2)),
    high24h: 3716.4,
    low24h: 3684.2,
    volume24h: 184_920,
    changePercent: 0.59,
    timestamp: Date.now(),
  };
}

export async function getCandles(
  symbol = 'XAUUSD',
  timeframe = '15m',
  limit = 160
): Promise<Candle[]> {
  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<Candle[]>({
      method: 'GET',
      url: `/markets/${encodeURIComponent(symbol)}/candles`,
      params: { timeframe, limit },
    });
  }

  const tf = normalizeTimeframe(timeframe);
  if (symbol.toUpperCase() === 'XAUUSD' && typeof window !== 'undefined') {
    try {
      const res = await fetch(
        `/api/market/candles?timeframe=${encodeURIComponent(tf)}&count=${limit}`
      );
      if (res.ok) {
        const data = (await res.json()) as { candles?: CandlePoint[] };
        if (Array.isArray(data.candles) && data.candles.length > 0) {
          return data.candles.map(toCandle);
        }
      }
    } catch {
      // Fall back below
    }
  }

  return generateHistoricalCandles(tf, limit).map(toCandle);
}

export async function getAccount(): Promise<FTMOAccount> {
  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<FTMOAccount>({
      method: 'GET',
      url: '/account/ftmo',
    });
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/ctrader/account');
      if (res.ok) {
        const snap = (await res.json()) as {
          connected: boolean;
          accountId: number | null;
          balance: number | null;
          equity: number | null;
          margin: number;
          freeMargin: number;
          marginLevel: number;
        };
        if (snap.connected && snap.balance !== null && snap.equity !== null) {
          const pnl = Number((snap.equity - snap.balance).toFixed(2));
          return {
            id: `CT-${snap.accountId ?? 'DEMO'}`,
            balance: snap.balance,
            equity: snap.equity,
            margin: snap.margin,
            freeMargin: snap.freeMargin,
            marginLevel: snap.marginLevel || 9999,
            dailyPnL: pnl,
            overallPnL: pnl,
            dailyLossLimit: Number((snap.balance * 0.05).toFixed(2)),
            maxLossLimit: Number((snap.balance * 0.1).toFixed(2)),
            profitTarget: Number((snap.balance * 0.1).toFixed(2)),
            tradingDays: 1,
            status: 'funded',
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  return {
    id: 'FTMO-884120',
    balance: 100_000,
    equity: 103_485.4,
    margin: 7_284.1,
    freeMargin: 96_201.3,
    marginLevel: 1420.7,
    dailyPnL: 1_140.25,
    overallPnL: 3_485.4,
    dailyLossLimit: 5_000,
    maxLossLimit: 10_000,
    profitTarget: 10_000,
    tradingDays: 6,
    status: 'funded',
  };
}

export async function getPositions(): Promise<Position[]> {
  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<Position[]>({
      method: 'GET',
      url: '/trading/positions',
    });
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/ctrader/account');
      if (res.ok) {
        const snap = (await res.json()) as {
          connected: boolean;
          leverage: number;
          positions: Array<{
            id: string;
            symbol: string;
            side: 'BUY' | 'SELL';
            entryPrice: number;
            currentPrice: number;
            volumeLots: number;
            stopLoss?: number;
            takeProfit?: number;
            openedAt: string;
          }>;
        };
        if (snap.connected) {
          return snap.positions.map((p) => {
            const dir = p.side === 'BUY' ? 1 : -1;
            const pnl = Number(
              ((p.currentPrice - p.entryPrice) * dir * p.volumeLots * 100).toFixed(2)
            );
            const notional = p.entryPrice * p.volumeLots * 100;
            return {
              id: p.id,
              symbol: p.symbol,
              side: p.side === 'BUY' ? 'buy' : 'sell',
              entryPrice: p.entryPrice,
              currentPrice: p.currentPrice,
              quantity: p.volumeLots,
              leverage: snap.leverage || 30,
              pnl,
              pnlPercent: notional > 0 ? Number(((pnl / notional) * 100).toFixed(2)) : 0,
              stopLoss: p.stopLoss,
              takeProfit: p.takeProfit,
              openedAt: p.openedAt,
            };
          });
        }
      }
    } catch {
      // Fallback below
    }
  }

  return INITIAL_POSITIONS.map((p) => {
    const dir = p.side === 'BUY' ? 1 : -1;
    const pnl = Number(
      ((p.currentPrice - p.entryPrice) * dir * p.volumeLots * 100).toFixed(2)
    );
    const notional = p.entryPrice * p.volumeLots * 100;
    const pnlPercent = notional > 0 ? Number(((pnl / notional) * 100).toFixed(2)) : 0;

    return {
      id: p.id,
      symbol: p.symbol,
      side: p.side === 'BUY' ? 'buy' : 'sell',
      entryPrice: p.entryPrice,
      currentPrice: p.currentPrice,
      quantity: p.volumeLots,
      leverage: 30,
      pnl,
      pnlPercent,
      stopLoss: p.stopLoss,
      takeProfit: p.takeProfit,
      openedAt: p.openedAt,
    };
  });
}

export async function getSignals(): Promise<Signal[]> {
  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<Signal[]>({
      method: 'GET',
      url: '/signals',
    });
  }

  return FALLBACK_SIGNALS;
}

export async function placeOrder(order: OrderRequest): Promise<Order> {
  if (!order.symbol || order.quantity <= 0) {
    throw new ValidationError('Order requires a valid symbol and positive quantity.');
  }

  if (!IS_DEMO_FALLBACK_ENV) {
    return requestWithConfig<Order>({
      method: 'POST',
      url: '/trading/orders',
      data: order,
    });
  }

  const now = new Date().toISOString();
  const isMarket = order.type === 'market';
  return {
    id: `${isMarket ? 'POS' : 'ORD'}-${Math.floor(10000 + Math.random() * 89999)}`,
    symbol: order.symbol,
    type: order.type,
    side: order.side,
    price: order.price ?? INITIAL_SPOT_MID,
    quantity: order.quantity,
    status: isMarket ? 'filled' : 'pending',
    createdAt: now,
    filledAt: isMarket ? now : undefined,
  };
}

export async function closePosition(positionId: string): Promise<void> {
  if (!positionId) {
    throw new ValidationError('Position ID is required.');
  }

  if (!IS_DEMO_FALLBACK_ENV) {
    await requestWithConfig<void>({
      method: 'POST',
      url: `/trading/positions/${encodeURIComponent(positionId)}/close`,
    });
  }
}

/* ============================================================================
 * Dashboard Chart & Macro Adapters (Compatible with existing hooks)
 * ============================================================================ */

export async function fetchHistoricalCandles(
  timeframe: Timeframe,
  anchorPrice?: number
): Promise<CandlePoint[]> {
  if (!IS_DEMO_FALLBACK_ENV) {
    try {
      const candles = await getCandles('XAUUSD', timeframe, 160);
      return candles.map((c) => ({
        time: Math.floor(c.timestamp / 1000),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      }));
    } catch {
      // Fall back to deterministic candle engine when endpoint is unreachable
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(
        `/api/market/candles?timeframe=${encodeURIComponent(timeframe)}&count=160`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candles?: CandlePoint[];
          source?: 'ctrader' | 'fallback';
        };
        if (Array.isArray(data.candles) && data.candles.length > 0) {
          return data.candles;
        }
      }
    } catch {
      // Fall back below
    }
  }

  return generateHistoricalCandles(timeframe, 160, anchorPrice);
}

export async function fetchCTraderStatus() {
  const res = await fetch('/api/ctrader/status');
  if (!res.ok) {
    throw new ApiError('Unable to read cTrader status.', res.status);
  }
  return res.json();
}

export async function fetchCTraderAccount() {
  const res = await fetch('/api/ctrader/account');
  if (!res.ok) {
    throw new ApiError('Unable to fetch cTrader account telemetry.', res.status);
  }
  return res.json();
}

export async function connectCTrader(payload: {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken?: string;
  accountId: number;
  env: 'demo' | 'live';
}) {
  const res = await fetch('/api/v1/ctrader/connect', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as { error?: string; status?: unknown };
  if (!res.ok) {
    throw new ApiError(body.error || 'cTrader connection failed.', res.status);
  }
  return body;
}

export async function disconnectCTrader() {
  const res = await fetch('/api/v1/ctrader/disconnect', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders(),
  });
  if (!res.ok) {
    throw new ApiError('Unable to disconnect cTrader.', res.status);
  }
  return res.json();
}

export async function fetchMacroCalendar(): Promise<MacroEvent[]> {
  if (!IS_DEMO_FALLBACK_ENV) {
    try {
      return await requestWithConfig<MacroEvent[]>({
        method: 'GET',
        url: '/macro/events',
        params: { pair: 'XAUUSD' },
      });
    } catch {
      // Fallback to scheduled macro events
    }
  }

  return MACRO_EVENTS;
}

export async function submitOrderToDesk(
  payload: OrderSubmitPayload
): Promise<{ accepted: boolean; orderId: string }> {
  const placed = await placeOrder({
    symbol: 'XAUUSD',
    type: payload.type.toLowerCase() as OrderType,
    side: payload.side.toLowerCase() as TradeSide,
    quantity: payload.volumeLots,
    price: payload.limitPrice,
    stopLoss: payload.stopLoss,
    takeProfit: payload.takeProfit,
  });

  return {
    accepted: true,
    orderId: placed.id,
  };
}

/* ============================================================================
 * Security, 2FA, IP Whitelist, Trade Confirmation & GDPR Compliance API
 * ========================================================================== */

export interface SecurityStatusSnapshot {
  totpEnabled: boolean;
  mandatory2faRequired: boolean;
  ipWhitelist: string[];
  clientIp: string;
  auditChainValid: boolean;
  auditEntryCount: number;
  authenticated: boolean;
}

export interface SecurityAuditLogRecord {
  id: string;
  sequence: number;
  timestamp: string;
  category: 'auth' | 'trade' | 'security' | 'compliance' | 'admin';
  action: string;
  actorId: string;
  ip: string;
  severity: 'info' | 'warn' | 'critical';
  metadata?: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

export async function fetchSecurityStatus(): Promise<SecurityStatusSnapshot> {
  const res = await fetch('/api/v1/security/status', {
    credentials: 'include',
    headers: buildSecurityHeaders(),
  });
  if (!res.ok) {
    throw new ApiError('Unable to read security status.', res.status);
  }
  return res.json();
}

export async function fetchSecurityLogs(limit = 30): Promise<{
  logs: SecurityAuditLogRecord[];
  chainValid: boolean;
}> {
  const res = await fetch(`/api/v1/security/logs?limit=${limit}`, {
    credentials: 'include',
    headers: buildSecurityHeaders(),
  });
  if (!res.ok) {
    throw new ApiError('Unable to load security audit logs.', res.status);
  }
  return res.json();
}

export async function setupTwoFactorAuth(): Promise<{
  secret: string;
  otpauthUri: string;
}> {
  const res = await fetch('/api/v1/auth/2fa/setup', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
  });
  const body = (await res.json()) as {
    secret?: string;
    otpauthUri?: string;
    error?: string;
  };
  if (!res.ok || !body.secret || !body.otpauthUri) {
    throw new ApiError(body.error || 'Unable to start 2FA setup.', res.status);
  }
  return { secret: body.secret, otpauthUri: body.otpauthUri };
}

export async function verifyTwoFactorSetup(code: string): Promise<{ user: unknown }> {
  const res = await fetch('/api/v1/auth/2fa/verify', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ code }),
  });
  const body = (await res.json()) as { user?: unknown; error?: string };
  if (!res.ok) {
    throw new ApiError(body.error || 'Invalid 2FA verification code.', res.status);
  }
  return { user: body.user };
}

export async function updateTradingIpWhitelist(ips: string[]): Promise<{
  ipWhitelist: string[];
}> {
  const res = await fetch('/api/v1/security/ip-whitelist', {
    method: 'PUT',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ips }),
  });
  const body = (await res.json()) as { ipWhitelist?: string[]; error?: string };
  if (!res.ok || !body.ipWhitelist) {
    throw new ApiError(body.error || 'Unable to update IP whitelist.', res.status);
  }
  return { ipWhitelist: body.ipWhitelist };
}

export async function submitVerifiedOrder(payload: {
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP';
  volumeLots: number;
  price: number;
  stopLoss?: number;
  takeProfit?: number;
  totpCode?: string;
  emailConfirmed?: boolean;
}) {
  const res = await fetch('/api/v1/trading/orders', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const body = (await res.json()) as {
    ok?: boolean;
    requires2FA?: boolean;
    auditId?: string;
    notionalUsd?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new ApiError(body.error || 'Order verification failed.', res.status, 'TRADE_SECURITY', body);
  }
  return body;
}

export async function exportGdprData(): Promise<Record<string, unknown>> {
  const res = await fetch('/api/v1/compliance/export', {
    credentials: 'include',
    headers: buildSecurityHeaders(),
  });
  const body = (await res.json()) as Record<string, unknown> & { error?: string };
  if (!res.ok) {
    throw new ApiError(body.error || 'Unable to export account data.', res.status);
  }
  return body;
}

export async function deleteGdprAccount(confirmation: string): Promise<{ ok: boolean }> {
  const res = await fetch('/api/v1/compliance/account', {
    method: 'DELETE',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ confirmation }),
  });
  const body = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new ApiError(body.error || 'Unable to delete account.', res.status);
  }
  return { ok: true };
}

export async function saveGdprConsent(payload: {
  analytics: boolean;
  preferences: boolean;
}): Promise<void> {
  await fetch('/api/v1/compliance/consent', {
    method: 'POST',
    credentials: 'include',
    headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  }).catch(() => {
    // Non-blocking consent sync
  });
}

