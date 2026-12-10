'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useRealtimeQuote } from '@/hooks/useRealtimeData';
import { formatCurrency, formatPrice } from '@/lib/format';
import type { Trade } from '@/types';
import { cn } from '@/lib/utils';

type SideFilter = 'all' | 'buy' | 'sell';

const MIN_QTY_OPTIONS = [0, 0.5, 1.0, 2.5] as const;

function createSeedTrades(basePrice: number): Trade[] {
  const now = Date.now();
  const list: Trade[] = [];
  for (let i = 18; i >= 1; i--) {
    const seed = Math.abs(Math.sin(i * 4.7));
    const side: 'buy' | 'sell' = seed > 0.46 ? 'buy' : 'sell';
    const qty = Number((0.15 + ((i * 37) % 28) * 0.11).toFixed(2));
    const price = Number(
      (basePrice + (side === 'buy' ? 0.12 : -0.12) + (seed - 0.5) * 0.6).toFixed(2)
    );
    list.push({
      id: `seed-${i}`,
      price,
      quantity: qty,
      side,
      timestamp: now - i * 1400,
    });
  }
  return list;
}

export function OrderFlow() {
  const { data: quote, isConnected } = useRealtimeQuote('XAUUSD');

  const [trades, setTrades] = useState<Trade[]>(() =>
    createSeedTrades(quote.mid)
  );
  const [sideFilter, setSideFilter] = useState<SideFilter>('all');
  const [minQty, setMinQty] = useState<number>(0);
  const [isHoverPaused, setIsHoverPaused] = useState(false);

  const feedRef = useRef<HTMLDivElement | null>(null);
  const prevMidRef = useRef<number>(quote.mid);

  // Append incoming tape trades from throttled live quotes
  useEffect(() => {
    const prevMid = prevMidRef.current;
    if (quote.mid === prevMid && quote.timestamp === 0) return;

    const side: 'buy' | 'sell' =
      quote.mid > prevMid
        ? 'buy'
        : quote.mid < prevMid
        ? 'sell'
        : Math.random() > 0.5
        ? 'buy'
        : 'sell';
    prevMidRef.current = quote.mid;

    const qty = Number((0.1 + Math.pow(Math.random(), 1.6) * 3.4).toFixed(2));
    const execPrice = side === 'buy' ? quote.ask : quote.bid;

    const nextTrade: Trade = {
      id: `tr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      price: execPrice,
      quantity: qty,
      side,
      timestamp: quote.timestamp || Date.now(),
    };

    setTrades((prev) => [...prev.slice(-99), nextTrade]);
  }, [quote.mid, quote.bid, quote.ask, quote.timestamp]);

  const filteredTrades = useMemo(
    () =>
      trades.filter((t) => {
        if (sideFilter !== 'all' && t.side !== sideFilter) return false;
        if (t.quantity < minQty) return false;
        return true;
      }),
    [trades, sideFilter, minQty]
  );

  // Auto-scroll to latest trade unless paused on hover
  useEffect(() => {
    if (isHoverPaused || !feedRef.current) return;
    feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [filteredTrades.length, isHoverPaused]);

  const aggregates = useMemo(() => {
    let buyVol = 0;
    let sellVol = 0;
    for (const t of filteredTrades) {
      if (t.side === 'buy') buyVol += t.quantity;
      else sellVol += t.quantity;
    }
    const total = Math.max(0.01, buyVol + sellVol);
    return {
      buyVol: Number(buyVol.toFixed(2)),
      sellVol: Number(sellVol.toFixed(2)),
      buyPct: (buyVol / total) * 100,
    };
  }, [filteredTrades]);

  return (
    <Card
      title="Live Order Flow"
      subtitle="Time & sales aggressor tape · XAUUSD"
      action={
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {isHoverPaused ? (
            <>
              <Pause className="h-3 w-3 text-amber-500" aria-hidden="true" />
              <span className="text-amber-500">Paused</span>
            </>
          ) : (
            <>
              <Play
                className={cn(
                  'h-3 w-3',
                  isConnected ? 'text-emerald-500' : 'text-slate-400'
                )}
                aria-hidden="true"
              />
              <span>Auto-scroll</span>
            </>
          )}
        </span>
      }
    >
      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
          {(['all', 'buy', 'sell'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setSideFilter(side)}
              className={cn(
                'px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors',
                sideFilter === side
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              {side === 'all' ? 'All Sides' : side.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
          {MIN_QTY_OPTIONS.map((qty) => (
            <button
              key={qty}
              type="button"
              onClick={() => setMinQty(qty)}
              className={cn(
                'px-2 py-1 rounded font-mono text-[11px] tabular-nums transition-colors',
                minQty === qty
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              {qty === 0 ? 'All Lots' : `≥${qty}`}
            </button>
          ))}
        </div>
      </div>

      {/* Aggregate Buy / Sell Pressure Bar */}
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            Buy {aggregates.buyVol.toFixed(2)} lots ({aggregates.buyPct.toFixed(0)}%)
          </span>
          <span className="text-red-600 dark:text-red-400 font-medium">
            Sell {aggregates.sellVol.toFixed(2)} lots (
            {(100 - aggregates.buyPct).toFixed(0)}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-red-500/30 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-[width] duration-300"
            style={{ width: `${aggregates.buyPct}%` }}
          />
        </div>
      </div>

      {/* Column Headers */}
      <div className="mt-3 grid grid-cols-5 text-[11px] font-medium text-slate-500 dark:text-slate-400 pb-1.5 border-b border-slate-200 dark:border-[#1E2430]">
        <span>Time</span>
        <span className="text-right">Price</span>
        <span className="text-right">Lots</span>
        <span className="text-center">Side</span>
        <span className="text-right">Notional</span>
      </div>

      {/* Scrollable Tape */}
      <div
        ref={feedRef}
        onMouseEnter={() => setIsHoverPaused(true)}
        onMouseLeave={() => setIsHoverPaused(false)}
        className="h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-[#181C24]"
      >
        {filteredTrades.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No executions match the current lot filter.
          </div>
        ) : (
          filteredTrades.map((trade) => {
            const isBuy = trade.side === 'buy';
            const notional = trade.price * trade.quantity * 100;
            const timeLabel = new Date(trade.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: false,
            });
            return (
              <div
                key={trade.id}
                className="grid grid-cols-5 items-center py-1.5 text-xs font-mono tabular-nums hover:bg-slate-50 dark:hover:bg-white/[0.03]"
              >
                <span className="text-slate-500 dark:text-slate-400">
                  {timeLabel}
                </span>
                <span
                  className={cn(
                    'text-right font-medium',
                    isBuy
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  {formatPrice(trade.price)}
                </span>
                <span className="text-right text-slate-800 dark:text-slate-200">
                  {trade.quantity.toFixed(2)}
                </span>
                <span
                  className={cn(
                    'text-center font-semibold',
                    isBuy
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  {isBuy ? 'BUY' : 'SELL'}
                </span>
                <span className="text-right text-slate-500 dark:text-slate-400">
                  {formatCurrency(notional, false)}
                </span>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
