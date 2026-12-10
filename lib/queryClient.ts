'use client';

import { QueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  getAccount,
  getCandles,
  getMarketData,
  getPositions,
  getSignals,
} from '@/lib/api';
import type { NavRoute } from '@/types/trading';

/**
 * Shared TanStack Query configuration tuned for real-time WebSocket trading:
 * - `staleTime: 2m` + `gcTime: 10m` avoids redundant REST re-fetches
 * - `refetchOnWindowFocus: false` prevents tab-switch storms while WebSocket stays live
 * - `placeholderData` keeps previous frames visible during timeframe/symbol changes
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 120,
        gcTime: 1000 * 60 * 10,
        retry: 2,
        refetchOnWindowFocus: false,
        refetchOnReconnect: 'always',
      },
    },
  });
}

export const queryClient = createQueryClient();

export const QUERY_KEYS = {
  ticker: (symbol: string) => ['market', 'ticker', symbol] as const,
  candles: (symbol: string, timeframe: string, limit: number) =>
    ['market', 'candles', symbol, timeframe, limit] as const,
  account: ['ftmo', 'account'] as const,
  positions: ['trading', 'positions'] as const,
  signals: ['trading', 'signals'] as const,
  copyTraders: ['copy-trading', 'traders'] as const,
  tradeHistoryPage: (pageSize: number) =>
    ['trading', 'history', 'infinite', pageSize] as const,
};

const prefetchedRouteDataAt = new Map<string, number>();

/**
 * Warm React Query cache on sidebar/nav hover or focus before route mount.
 */
export function prefetchRouteData(route: NavRoute): void {
  const now = Date.now();
  const last = prefetchedRouteDataAt.get(route) ?? 0;
  if (now - last < 30_000) return;
  prefetchedRouteDataAt.set(route, now);

  if (route === 'overview' || route === 'terminal') {
    void queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.candles('XAUUSD', '15m', 160),
      queryFn: () => getCandles('XAUUSD', '15m', 160),
      staleTime: 15_000,
    });
    void queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.positions,
      queryFn: () => getPositions(),
      staleTime: 30_000,
    });
  }

  if (route === 'signals') {
    void queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.signals,
      queryFn: () => getSignals(),
      staleTime: 30_000,
    });
  }

  if (route === 'copy-trading') {
    void queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.copyTraders,
      queryFn: async () => {
        const res = await fetch('/api/copy-trading/traders');
        if (!res.ok) return { traders: [] };
        return res.json();
      },
      staleTime: 120_000,
    });
  }

  if (route === 'analytics' || route === 'positions') {
    void queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.account,
      queryFn: () => getAccount(),
      staleTime: 60_000,
    });
  }
}

/**
 * Fetch and cache top-of-book & 24h market summary for a symbol.
 */
export function useTicker(symbol = 'XAUUSD') {
  return useQuery({
    queryKey: QUERY_KEYS.ticker(symbol),
    queryFn: () => getMarketData(symbol),
    enabled: Boolean(symbol),
  });
}

/**
 * Fetch and cache OHLCV candlestick bars for a symbol and timeframe.
 */
export function useCandles(
  symbol = 'XAUUSD',
  timeframe = '15m',
  limit = 160
) {
  return useQuery({
    queryKey: QUERY_KEYS.candles(symbol, timeframe, limit),
    queryFn: () => getCandles(symbol, timeframe, limit),
    enabled: Boolean(symbol && timeframe),
  });
}

/**
 * Fetch and cache FTMO evaluation/funded account balance, equity, and limits.
 */
export function useAccount() {
  return useQuery({
    queryKey: QUERY_KEYS.account,
    queryFn: () => getAccount(),
  });
}

/**
 * Fetch and cache currently open trading positions.
 */
export function usePositions() {
  return useQuery({
    queryKey: QUERY_KEYS.positions,
    queryFn: () => getPositions(),
  });
}

/**
 * Fetch and cache active AI and manual trading signals.
 */
export function useSignals() {
  return useQuery({
    queryKey: QUERY_KEYS.signals,
    queryFn: () => getSignals(),
  });
}

/**
 * Cursor-paginated infinite scrolling query over a client or API trade dataset.
 */
export function useInfiniteTradeDataset<T>(items: T[], pageSize = 20) {
  return useInfiniteQuery({
    queryKey: [...QUERY_KEYS.tradeHistoryPage(pageSize), items.length],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const start = pageParam * pageSize;
      const slice = items.slice(start, start + pageSize);
      return {
        rows: slice,
        nextCursor: start + pageSize < items.length ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 60_000,
  });
}
