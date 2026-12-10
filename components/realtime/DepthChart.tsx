'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { useRealtimeQuote } from '@/hooks/useRealtimeData';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

interface DepthPoint {
  price: number;
  priceLabel: string;
  bidCum: number | null;
  askCum: number | null;
}

const LOT_PRESETS = [0.25, 0.5, 1.0] as const;

export function DepthChart() {
  const { data: quote } = useRealtimeQuote('XAUUSD');
  const placeOrder = useTradingStore((s) => s.placeOrder);
  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [lotSize, setLotSize] = useState<number>(0.5);
  const [feedback, setFeedback] = useState<string | null>(null);

  const depthData: DepthPoint[] = useMemo(() => {
    const levels = 12;
    const bids: DepthPoint[] = [];
    const asks: DepthPoint[] = [];

    let cumBid = 0;
    for (let i = 0; i < levels; i++) {
      const price = Number((quote.bid - i * 0.35).toFixed(2));
      const seed = Math.abs(Math.sin(price * 7.3 + i));
      const size = Math.round(140 + seed * 480 + i * 22);
      cumBid += size;
      bids.unshift({
        price,
        priceLabel: price.toFixed(2),
        bidCum: cumBid,
        askCum: null,
      });
    }

    // Spread gap center marker
    const midPoint: DepthPoint = {
      price: Number(quote.mid.toFixed(2)),
      priceLabel: quote.mid.toFixed(2),
      bidCum: null,
      askCum: null,
    };

    let cumAsk = 0;
    for (let i = 0; i < levels; i++) {
      const price = Number((quote.ask + i * 0.35).toFixed(2));
      const seed = Math.abs(Math.cos(price * 6.9 + i));
      const size = Math.round(140 + seed * 480 + i * 22);
      cumAsk += size;
      asks.push({
        price,
        priceLabel: price.toFixed(2),
        bidCum: null,
        askCum: cumAsk,
      });
    }

    return [...bids, midPoint, ...asks];
  }, [quote.bid, quote.ask, quote.mid]);

  const handleChartClick = (state: { activeLabel?: string | number } | null) => {
    if (!state?.activeLabel) return;
    const targetPrice = Number(state.activeLabel);
    if (!Number.isFinite(targetPrice)) return;

    const side = targetPrice <= quote.mid ? 'BUY' : 'SELL';
    const result = placeOrder({
      side,
      type: 'LIMIT',
      volumeLots: lotSize,
      limitPrice: targetPrice,
    });
    setFeedback(result.message);
    setTimeout(() => setFeedback(null), 3200);
  };

  return (
    <Card
      title="Market Depth Chart"
      subtitle="Cumulative bid/ask liquidity · Click curve to place limit order"
      action={
        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">Spread</span>
          <span className="font-semibold text-[#D97706] dark:text-[#FFD700]">
            ${quote.spread.toFixed(2)} ({(quote.spread * 10).toFixed(1)} pips)
          </span>
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div className="flex items-center gap-4 text-xs">
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            Bids (Left) · ${formatPrice(quote.bid)}
          </span>
          <span className="text-red-600 dark:text-red-400 font-medium">
            Asks (Right) · ${formatPrice(quote.ask)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Order Lots:</span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
            {LOT_PRESETS.map((lots) => (
              <button
                key={lots}
                type="button"
                onClick={() => setLotSize(lots)}
                className={cn(
                  'px-2 py-0.5 rounded font-mono text-[11px] tabular-nums transition-colors',
                  lotSize === lots
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {lots.toFixed(2)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="mt-2.5 rounded-lg border border-[#FFD700]/40 bg-[#FFD700]/10 px-3 py-1.5 text-xs font-medium text-[#B45309] dark:text-[#FFD700]"
        >
          {feedback}
        </div>
      )}

      <div className="mt-3 h-64 w-full cursor-crosshair">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={depthData}
            onClick={handleChartClick}
            margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="depthBidFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.42} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.04} />
              </linearGradient>
              <linearGradient id="depthAskFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#EF4444" stopOpacity={0.42} />
                <stop offset="95%" stopColor="#EF4444" stopOpacity={0.04} />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke={isDark ? '#1E2430' : '#E2E8F0'}
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="priceLabel"
              tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={26}
            />
            <YAxis
              tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}k`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? '#12151C' : '#FFFFFF',
                borderColor: isDark ? '#2A3140' : '#E2E8F0',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              formatter={(value, name) => [
                `${Number(value ?? 0).toLocaleString()} oz`,
                name === 'bidCum' ? 'Cumulative Bids' : 'Cumulative Asks',
              ]}
              labelFormatter={(label) => `Price: $${label} (Click to Limit)`}
            />
            <ReferenceLine
              x={quote.mid.toFixed(2)}
              stroke="#FFD700"
              strokeDasharray="4 4"
            />
            <Area
              type="stepAfter"
              dataKey="bidCum"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#depthBidFill)"
              connectNulls={false}
              isAnimationActive={false}
            />
            <Area
              type="stepBefore"
              dataKey="askCum"
              stroke="#EF4444"
              strokeWidth={2}
              fill="url(#depthAskFill)"
              connectNulls={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
