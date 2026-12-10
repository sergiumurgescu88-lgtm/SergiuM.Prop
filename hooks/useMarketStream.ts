'use client';

import { useEffect, useMemo } from 'react';
import { marketWsClient } from '@/lib/websocket';
import { generateOrderBook } from '@/lib/market-engine';
import { fetchCTraderAccount } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { useTradingStore } from '@/hooks/useTradingStore';
import type { PendingOrder, Position } from '@/types/trading';

export function useMarketStream() {
  const isStreaming = useTradingStore((s) => s.isStreaming);
  const wsUrl = useTradingStore((s) => s.settings.wsUrl);
  const quote = useTradingStore((s) => s.quote);
  const applyQuoteTick = useTradingStore((s) => s.applyQuoteTick);
  const syncBrokerSnapshot = useTradingStore((s) => s.syncBrokerSnapshot);

  useEffect(() => {
    marketWsClient.connect(wsUrl);
    const unsubscribe = marketWsClient.subscribe((tick) => {
      applyQuoteTick(tick);
    });

    const syncLiveAccount = async () => {
      try {
        const snap = (await fetchCTraderAccount()) as {
          connected: boolean;
          balance: number | null;
          leverage: number;
          positions: Position[];
          pendingOrders: PendingOrder[];
        };
        if (snap.connected) {
          syncBrokerSnapshot({
            balance: snap.balance,
            leverage: snap.leverage,
            positions: snap.positions,
            pendingOrders: snap.pendingOrders,
          });
        }
      } catch {
        // Ignore transient fetch failures
      }
    };

    const unsubSource = marketWsClient.onFeedSourceChange((source) => {
      if (source === 'ctrader') {
        void queryClient.invalidateQueries({ queryKey: ['xauusd', 'candles'] });
        void queryClient.invalidateQueries({ queryKey: ['ftmo', 'account'] });
        void queryClient.invalidateQueries({ queryKey: ['trading', 'positions'] });
        void syncLiveAccount();
      }
    });

    const pollTimer = setInterval(() => {
      if (marketWsClient.getFeedSource() === 'ctrader') {
        void syncLiveAccount();
      }
    }, 10_000);

    return () => {
      unsubscribe();
      unsubSource();
      clearInterval(pollTimer);
    };
  }, [wsUrl, applyQuoteTick, syncBrokerSnapshot]);

  useEffect(() => {
    marketWsClient.setPaused(!isStreaming);
  }, [isStreaming]);

  const orderBook = useMemo(
    () => generateOrderBook(quote.bid, quote.ask),
    [quote.bid, quote.ask]
  );

  return {
    quote,
    orderBook,
    isStreaming,
  };
}
