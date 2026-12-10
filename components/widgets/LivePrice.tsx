'use client';

import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PriceFlash } from '@/components/realtime/PriceFlash';
import { marketWsClient, type FeedSource } from '@/lib/websocket';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatPercent, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

const INITIAL_SPARK_HISTORY = [
  3698.4, 3699.2, 3698.9, 3700.1, 3701.3, 3700.8, 3702.0, 3702.7, 3702.1,
  3703.4, 3704.0, 3703.6, 3704.5, 3705.0,
];

export const LivePrice = memo(function LivePrice() {
  const quote = useTradingStore((s) => s.quote);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const [sparkPoints, setSparkPoints] = useState<number[]>(INITIAL_SPARK_HISTORY);
  const [feedSource, setFeedSource] = useState<FeedSource>(
    marketWsClient.getFeedSource()
  );

  useEffect(() => {
    const unsubTick = marketWsClient.onTickerUpdate((ticker) => {
      setSparkPoints((arr) => [...arr.slice(-29), ticker.lastPrice]);
    });
    const unsubSource = marketWsClient.onFeedSourceChange((source) => {
      setFeedSource(source);
    });

    return () => {
      unsubTick();
      unsubSource();
    };
  }, []);

  const isPositive = quote.change24h >= 0;

  // Build normalized SVG sparkline path (last 1 hour window)
  const width = 220;
  const height = 56;
  const { polylinePoints, areaPoints } = useMemo(() => {
    const minVal = Math.min(...sparkPoints);
    const maxVal = Math.max(...sparkPoints);
    const span = Math.max(0.05, maxVal - minVal);
    const coords = sparkPoints.map((val, idx) => {
      const x = (idx / Math.max(1, sparkPoints.length - 1)) * width;
      const y = height - ((val - minVal) / span) * (height - 10) - 5;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const polyline = coords.join(' ');
    return {
      polylinePoints: polyline,
      areaPoints: `0,${height} ${polyline} ${width},${height}`,
    };
  }, [sparkPoints]);

  return (
    <Card
      title="XAUUSD Live Spot"
      subtitle={
        feedSource === 'ctrader'
          ? 'cTrader Open API · Real-time tick stream'
          : 'Spot Reference Feed · Configure cTrader in Settings'
      }
      action={
        <div className="flex items-center gap-2.5">
          {feedSource === 'ctrader' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              cTrader Live
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setActiveRoute('settings')}
              className="text-[11px] font-medium text-[#D97706] dark:text-[#FFD700] hover:underline"
            >
              Connect cTrader
            </button>
          )}
          <div className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Bid {formatPrice(quote.bid)} <span aria-hidden="true">|</span> Ask{' '}
            {formatPrice(quote.ask)}
          </div>
        </div>
      }
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <PriceFlash
            value={quote.mid}
            intensity="medium"
            durationMs={300}
            format={(val) => `$${formatPrice(val)}`}
            className="text-[40px] sm:text-[48px] font-bold leading-none tracking-tight text-slate-900 dark:text-slate-100"
          />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span
              className={cn(
                'inline-flex items-center gap-1 font-mono font-semibold tabular-nums',
                isPositive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              )}
            >
              {isPositive ? (
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              )}
              {isPositive ? '+' : ''}
              ${quote.change24h.toFixed(2)} ({formatPercent(quote.changePercent24h)})
            </span>

            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              24h Range: Low ${formatPrice(quote.low24h)} – High $
              {formatPrice(quote.high24h)}
            </span>
          </div>
        </div>

        {/* 1-Hour Sparkline Mini-Chart */}
        <div className="shrink-0">
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="XAUUSD last 1 hour price sparkline"
            className="overflow-visible"
          >
            <defs>
              <linearGradient id="liveSparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFD700" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FFD700" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={areaPoints} fill="url(#liveSparkFill)" />
            <polyline
              fill="none"
              stroke="#FFD700"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylinePoints}
            />
          </svg>
          <div className="mt-1 flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>-60m</span>
            <span>Spread {quote.spread.toFixed(2)}</span>
            <span>Now</span>
          </div>
        </div>
      </div>
    </Card>
  );
});
