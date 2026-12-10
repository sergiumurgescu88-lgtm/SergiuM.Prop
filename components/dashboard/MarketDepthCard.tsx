'use client';

import { useMarketStream } from '@/hooks/useMarketStream';
import { formatPrice } from '@/lib/format';

export function MarketDepthCard() {
  const { quote, orderBook } = useMarketStream();

  const maxDepth = Math.max(
    ...orderBook.asks.map((a) => a.totalOz),
    ...orderBook.bids.map((b) => b.totalOz),
    1
  );

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Liquidity Depth
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aggregated L2 · Troy Oz
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          Mid ${formatPrice(quote.mid)}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 text-[11px] text-slate-500 dark:text-slate-400 pb-1.5">
        <span>Price (USD)</span>
        <span className="text-right">Size (oz)</span>
        <span className="text-right">Cum. (oz)</span>
      </div>

      {/* Asks */}
      <div className="space-y-0.5">
        {orderBook.asks.map((level) => {
          const widthPct = Math.min(100, (level.totalOz / maxDepth) * 100);
          return (
            <div
              key={`ask-${level.price}`}
              className="relative grid grid-cols-3 items-center py-1 px-1.5 rounded text-xs font-mono tabular-nums overflow-hidden"
            >
              <div
                className="absolute inset-y-0 right-0 bg-red-500/10 pointer-events-none"
                style={{ width: `${widthPct}%` }}
              />
              <span className="relative text-red-600 dark:text-red-400">
                {formatPrice(level.price)}
              </span>
              <span className="relative text-right text-slate-700 dark:text-slate-300">
                {level.sizeOz}
              </span>
              <span className="relative text-right text-slate-500 dark:text-slate-400">
                {level.totalOz}
              </span>
            </div>
          );
        })}
      </div>

      {/* Spread Divider */}
      <div className="my-2 flex items-center justify-between px-2 py-1.5 rounded-md bg-slate-50 dark:bg-[#151A22] border border-slate-200 dark:border-[#1E2430] font-mono text-xs tabular-nums">
        <span className="text-slate-500 dark:text-slate-400">Spread</span>
        <span className="font-semibold text-[#D97706] dark:text-[#FFD700]">
          ${quote.spread.toFixed(2)} ({(quote.spread * 10).toFixed(1)} pips)
        </span>
      </div>

      {/* Bids */}
      <div className="space-y-0.5">
        {orderBook.bids.map((level) => {
          const widthPct = Math.min(100, (level.totalOz / maxDepth) * 100);
          return (
            <div
              key={`bid-${level.price}`}
              className="relative grid grid-cols-3 items-center py-1 px-1.5 rounded text-xs font-mono tabular-nums overflow-hidden"
            >
              <div
                className="absolute inset-y-0 right-0 bg-emerald-500/10 pointer-events-none"
                style={{ width: `${widthPct}%` }}
              />
              <span className="relative text-emerald-600 dark:text-emerald-400">
                {formatPrice(level.price)}
              </span>
              <span className="relative text-right text-slate-700 dark:text-slate-300">
                {level.sizeOz}
              </span>
              <span className="relative text-right text-slate-500 dark:text-slate-400">
                {level.totalOz}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
