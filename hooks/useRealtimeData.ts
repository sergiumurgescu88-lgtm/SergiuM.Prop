'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { marketWsClient, type ConnectionState } from '@/lib/websocket';
import { createInitialQuote } from '@/lib/market-engine';
import type { Candle, ChatMessage, Position, Signal, Ticker } from '@/types';
import type { QuoteTick } from '@/types/trading';

export type RealtimeChannel =
  | 'quote'
  | 'ticker'
  | 'candle'
  | 'position'
  | 'signal'
  | 'chat';

export interface RealtimeChannelMap {
  quote: QuoteTick;
  ticker: Ticker;
  candle: Candle;
  position: Position;
  signal: Signal;
  chat: ChatMessage;
}

export interface UseRealtimeDataOptions<T> {
  symbol?: string;
  channel?: RealtimeChannel;
  initialData: T;
  /** Throttle limit in ms (default 100ms = max 10 updates/sec). */
  throttleMs?: number;
  /** Maximum buffered items kept in memory. */
  maxBufferSize?: number;
  wsUrl?: string;
}

export interface UseRealtimeDataResult<T> {
  data: T;
  buffer: T[];
  isConnected: boolean;
  connectionState: ConnectionState;
  lastUpdate: number;
  latencyMs: number;
  error: string | null;
  reconnect: () => void;
}

/**
 * Custom React hook for subscribing to real-time WebSocket trading feeds
 * with message buffering, 10Hz update throttling, and graceful error/reconnect handling.
 */
export function useRealtimeData<T = QuoteTick>({
  symbol = 'XAUUSD',
  channel = 'quote',
  initialData,
  throttleMs = 100,
  maxBufferSize = 50,
  wsUrl,
}: UseRealtimeDataOptions<T>): UseRealtimeDataResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [buffer, setBuffer] = useState<T[]>([]);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    marketWsClient.getState()
  );
  const [lastUpdate, setLastUpdate] = useState<number>(() => Date.now());
  const [latencyMs, setLatencyMs] = useState<number>(
    marketWsClient.getLatencyMs()
  );
  const [error, setError] = useState<string | null>(null);

  const pendingQueueRef = useRef<T[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFlushRef = useRef<number>(0);

  const flushQueue = useCallback(() => {
    flushTimerRef.current = null;
    if (pendingQueueRef.current.length === 0) return;

    const batch = pendingQueueRef.current;
    pendingQueueRef.current = [];
    const latest = batch[batch.length - 1];
    const now = Date.now();
    lastFlushRef.current = now;

    setData(latest);
    setBuffer((prev) => [...prev, ...batch].slice(-maxBufferSize));
    setLastUpdate(now);
    setLatencyMs(marketWsClient.getLatencyMs());
  }, [maxBufferSize]);

  useEffect(() => {
    try {
      marketWsClient.connect(wsUrl);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to connect to stream.'
      );
    }

    const unsubState = marketWsClient.onConnectionStateChange((nextState) => {
      setConnectionState(nextState);
      if (nextState === 'connected') {
        setError(null);
      }
    });

    const enqueue = (payload: unknown) => {
      // Optional symbol filtering for ticker/position/signal feeds
      if (
        symbol &&
        payload &&
        typeof payload === 'object' &&
        'symbol' in payload &&
        typeof (payload as { symbol?: string }).symbol === 'string' &&
        (payload as { symbol?: string }).symbol !== symbol
      ) {
        return;
      }

      pendingQueueRef.current.push(payload as T);
      const elapsed = Date.now() - lastFlushRef.current;
      const safeThrottle = Math.max(100, throttleMs);

      if (elapsed >= safeThrottle) {
        if (flushTimerRef.current) {
          clearTimeout(flushTimerRef.current);
        }
        flushQueue();
      } else if (!flushTimerRef.current) {
        flushTimerRef.current = setTimeout(
          flushQueue,
          safeThrottle - elapsed
        );
      }
    };

    let unsubChannel: () => void;
    if (channel === 'ticker') {
      unsubChannel = marketWsClient.onTickerUpdate(enqueue);
    } else if (channel === 'candle') {
      unsubChannel = marketWsClient.onCandleUpdate(enqueue);
    } else if (channel === 'position') {
      unsubChannel = marketWsClient.onPositionUpdate(enqueue);
    } else if (channel === 'signal') {
      unsubChannel = marketWsClient.onSignalUpdate(enqueue);
    } else if (channel === 'chat') {
      unsubChannel = marketWsClient.onChatMessage(enqueue);
    } else {
      unsubChannel = marketWsClient.subscribe(enqueue);
    }

    return () => {
      unsubState();
      unsubChannel();
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [channel, symbol, throttleMs, wsUrl, flushQueue]);

  const reconnect = useCallback(() => {
    try {
      setError(null);
      marketWsClient.reconnect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconnect failed.');
    }
  }, []);

  return {
    data,
    buffer,
    isConnected: connectionState === 'connected',
    connectionState,
    lastUpdate,
    latencyMs,
    error,
    reconnect,
  };
}

/**
 * Convenience wrapper pre-bound to XAUUSD QuoteTick updates.
 */
export function useRealtimeQuote(symbol = 'XAUUSD') {
  return useRealtimeData<QuoteTick>({
    symbol,
    channel: 'quote',
    initialData: createInitialQuote(),
    throttleMs: 100,
  });
}
