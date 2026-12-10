'use client';

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import {
  formatCurrency,
  formatPercent,
  formatPrice,
} from '@/lib/format';
import { cn } from '@/lib/utils';

export function KpiStrip() {
  const quote = useTradingStore((s) => s.quote);
  const account = useAccountSummary();

  const isPriceUp = quote.change24h >= 0;
  const isPnlPositive = account.unrealizedPnl >= 0;
  const rangeSpan = Math.max(0.01, quote.high24h - quote.low24h);
  const rangePosition = Math.min(
    100,
    Math.max(0, ((quote.mid - quote.low24h) / rangeSpan) * 100)
  );

  return (
    <section
      aria-label="Key Market and Account Metrics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Spot Gold Quote */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Spot Gold · XAUUSD</span>
          <span className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
            Spread {quote.spread.toFixed(2)}
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            ${formatPrice(quote.mid)}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums',
              isPriceUp
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            )}
          >
            {isPriceUp ? (
              <ArrowUpRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" />
            )}
            {isPriceUp ? '+' : ''}
            {quote.change24h.toFixed(2)} ({formatPercent(quote.changePercent24h)})
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span>Bid {formatPrice(quote.bid)}</span>
          <span>Ask {formatPrice(quote.ask)}</span>
        </div>
      </div>

      {/* Account Equity & Floating PnL */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Account Equity</span>
          <span>Unrealized P&amp;L</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatCurrency(account.equity)}
          </span>
          <span
            className={cn(
              'font-mono text-xs font-semibold tabular-nums',
              isPnlPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            )}
          >
            {formatCurrency(account.unrealizedPnl, true)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span>Balance {formatCurrency(account.balance)}</span>
          <span>{isPnlPositive ? 'Net Profit' : 'Net Drawdown'}</span>
        </div>
      </div>

      {/* Margin Utilization */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Free Margin</span>
          <span className="font-mono tabular-nums">
            Level {account.marginUsed > 0 ? `${account.marginLevel.toFixed(0)}%` : '—'}
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatCurrency(account.freeMargin)}
          </span>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            1:{account.leverage}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span>Used {formatCurrency(account.marginUsed)}</span>
          <span>{account.tier}</span>
        </div>
      </div>

      {/* 24h Spot Range */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>24h Intraday Range</span>
          <span className="font-mono tabular-nums">
            Δ ${(quote.high24h - quote.low24h).toFixed(2)}
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          <span>${formatPrice(quote.low24h)}</span>
          <span>${formatPrice(quote.high24h)}</span>
        </div>
        <div className="mt-3">
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#1E2430] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FFA500] to-[#FFD700] transition-[width] duration-300"
              style={{ width: `${rangePosition}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>24h Low</span>
            <span>Spot Position ({rangePosition.toFixed(0)}%)</span>
            <span>24h High</span>
          </div>
        </div>
      </div>
    </section>
  );
}
