'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

interface DepthRow {
  bidPrice: number;
  bidVolume: number;
  bidIntensity: number;
  askPrice: number;
  askVolume: number;
  askIntensity: number;
}

export function OrderBookHeatmap() {
  const quote = useTradingStore((s) => s.quote);
  const placeOrder = useTradingStore((s) => s.placeOrder);

  const [lotSize, setLotSize] = useState<number>(0.5);
  const [feedback, setFeedback] = useState<string | null>(null);

  const rows: DepthRow[] = useMemo(() => {
    const levels = 12;
    const rawBids: Array<{ price: number; vol: number }> = [];
    const rawAsks: Array<{ price: number; vol: number }> = [];

    for (let i = 0; i < levels; i++) {
      const step = i * 0.25;
      const bidPrice = Number((quote.bid - step).toFixed(2));
      const askPrice = Number((quote.ask + step).toFixed(2));

      // Deterministic pseudo-random liquidity pools clustered around round levels
      const bidSeed = Math.abs(Math.sin(bidPrice * 13.7 + i * 2.1));
      const askSeed = Math.abs(Math.cos(askPrice * 11.3 + i * 1.9));
      const roundBoostBid = Math.abs(bidPrice % 5) < 0.4 ? 1.8 : 1.0;
      const roundBoostAsk = Math.abs(askPrice % 5) < 0.4 ? 1.8 : 1.0;

      const bidVol = Math.round((120 + bidSeed * 680) * roundBoostBid);
      const askVol = Math.round((120 + askSeed * 680) * roundBoostAsk);

      rawBids.push({ price: bidPrice, vol: bidVol });
      rawAsks.push({ price: askPrice, vol: askVol });
    }

    const maxVol = Math.max(
      1,
      ...rawBids.map((b) => b.vol),
      ...rawAsks.map((a) => a.vol)
    );

    return rawBids.map((b, idx) => ({
      bidPrice: b.price,
      bidVolume: b.vol,
      bidIntensity: b.vol / maxVol,
      askPrice: rawAsks[idx].price,
      askVolume: rawAsks[idx].vol,
      askIntensity: rawAsks[idx].vol / maxVol,
    }));
  }, [quote.bid, quote.ask]);

  const handlePlaceLimit = (side: 'BUY' | 'SELL', price: number) => {
    const res = placeOrder({
      side,
      type: 'LIMIT',
      volumeLots: lotSize,
      limitPrice: price,
    });
    setFeedback(res.message);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <Card
      title="DOM Liquidity & Order Book Heatmap"
      subtitle="Click any bid or ask price tier to route an instant limit order"
      action={
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Size:</span>
          {[0.25, 0.5, 1.0].map((lots) => (
            <button
              key={lots}
              type="button"
              onClick={() => setLotSize(lots)}
              className={cn(
                'px-2 py-1 rounded-md font-mono text-xs font-medium transition-colors',
                lotSize === lots
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'border border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-slate-300'
              )}
            >
              {lots.toFixed(2)}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-3">
        {/* Column Labels */}
        <div className="grid grid-cols-12 text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
          <div className="col-span-5 text-left">Bid Depth (oz) · Click to BUY</div>
          <div className="col-span-2 text-center">Spread</div>
          <div className="col-span-5 text-right">Click to SELL · Ask Depth (oz)</div>
        </div>

        {/* Depth Ladder */}
        <div className="space-y-1">
          {rows.map((row) => {
            const bidPool = row.bidIntensity >= 0.72;
            const askPool = row.askIntensity >= 0.72;

            return (
              <div
                key={`${row.bidPrice}-${row.askPrice}`}
                className="grid grid-cols-12 items-center gap-1.5 font-mono text-xs tabular-nums"
              >
                {/* Left: Bids (Green) */}
                <button
                  type="button"
                  onClick={() => handlePlaceLimit('BUY', row.bidPrice)}
                  aria-label={`Place Buy Limit at $${formatPrice(row.bidPrice)}`}
                  className={cn(
                    'col-span-5 relative h-7 rounded-md overflow-hidden border transition-colors text-left px-2 flex items-center justify-between',
                    bidPool
                      ? 'border-[#FFD700]/70 hover:border-[#FFD700]'
                      : 'border-slate-200/70 dark:border-[#1E2430] hover:border-emerald-500/60'
                  )}
                  style={{
                    backgroundColor: `rgba(16, 185, 129, ${(0.08 + row.bidIntensity * 0.24).toFixed(2)})`,
                  }}
                >
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.round(row.bidIntensity * 100)}%` }}
                    transition={{ duration: 0.25 }}
                    className="absolute inset-y-0 right-0 bg-emerald-500/35 pointer-events-none"
                  />
                  <span className="relative z-10 inline-flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200">
                    {bidPool && (
                      <Flame className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
                    )}
                    {row.bidVolume}
                  </span>
                  <span className="relative z-10 font-semibold text-emerald-700 dark:text-emerald-300">
                    {formatPrice(row.bidPrice)}
                  </span>
                </button>

                {/* Center: Spread */}
                <div className="col-span-2 text-center text-[10px] text-slate-500 dark:text-slate-400">
                  ${(row.askPrice - row.bidPrice).toFixed(2)}
                </div>

                {/* Right: Asks (Red) */}
                <button
                  type="button"
                  onClick={() => handlePlaceLimit('SELL', row.askPrice)}
                  aria-label={`Place Sell Limit at $${formatPrice(row.askPrice)}`}
                  className={cn(
                    'col-span-5 relative h-7 rounded-md overflow-hidden border transition-colors text-right px-2 flex items-center justify-between',
                    askPool
                      ? 'border-[#FFD700]/70 hover:border-[#FFD700]'
                      : 'border-slate-200/70 dark:border-[#1E2430] hover:border-red-500/60'
                  )}
                  style={{
                    backgroundColor: `rgba(239, 68, 68, ${(0.08 + row.askIntensity * 0.24).toFixed(2)})`,
                  }}
                >
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.round(row.askIntensity * 100)}%` }}
                    transition={{ duration: 0.25 }}
                    className="absolute inset-y-0 left-0 bg-red-500/35 pointer-events-none"
                  />
                  <span className="relative z-10 font-semibold text-red-700 dark:text-red-300">
                    {formatPrice(row.askPrice)}
                  </span>
                  <span className="relative z-10 inline-flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-200">
                    {row.askVolume}
                    {askPool && (
                      <Flame className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer Legend & Live Order Feedback */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
              Liquidity Pool (&gt;72% concentration)
            </span>
          </div>
          {feedback && (
            <span role="status" className="text-emerald-600 dark:text-emerald-400 font-medium">
              {feedback}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
