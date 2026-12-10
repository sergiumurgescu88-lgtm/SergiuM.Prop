'use client';

import { useMemo } from 'react';
import { useTradingStore } from '@/hooks/useTradingStore';
import { calculatePositionPnl, calculateRequiredMargin } from '@/lib/format';
import type { AccountSummary } from '@/types/trading';

export function useAccountSummary(): AccountSummary {
  const balance = useTradingStore((s) => s.accountBaseBalance);
  const positions = useTradingStore((s) => s.positions);
  const leverage = useTradingStore((s) => s.leverage);
  const tier = useTradingStore((s) => s.accountTier);

  return useMemo(() => {
    let unrealizedPnl = 0;
    let marginUsed = 0;

    for (const pos of positions) {
      const gross = calculatePositionPnl(
        pos.side,
        pos.entryPrice,
        pos.currentPrice,
        pos.volumeLots
      );
      unrealizedPnl += gross + pos.swap + pos.commission;
      marginUsed += calculateRequiredMargin(pos.entryPrice, pos.volumeLots, leverage);
    }

    const equity = balance + unrealizedPnl;
    const freeMargin = Math.max(0, equity - marginUsed);
    const marginLevel = marginUsed > 0 ? (equity / marginUsed) * 100 : 9999;

    return {
      balance,
      equity,
      unrealizedPnl,
      marginUsed,
      freeMargin,
      marginLevel,
      leverage,
      currency: 'USD',
      tier,
      status: marginLevel < 150 ? 'Margin Watch' : 'Active',
    };
  }, [balance, positions, leverage, tier]);
}
