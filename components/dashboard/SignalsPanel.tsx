'use client';

import { useState } from 'react';
import { useSignals } from '@/lib/queryClient';
import { useTradingStore } from '@/hooks/useTradingStore';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export function SignalsPanel() {
  const { data: signals = [], isLoading } = useSignals();
  const placeOrder = useTradingStore((s) => s.placeOrder);
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'AI' | 'manual'>('ALL');
  const [executedId, setExecutedId] = useState<string | null>(null);

  const filtered = signals.filter(
    (s) => sourceFilter === 'ALL' || s.source === sourceFilter
  );

  return (
    <Card
      title="Trade Signals & Setups"
      subtitle="Structured XAUUSD entry, stop-loss, and multi-target take-profit zones"
      action={
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-1 border border-slate-200 dark:border-[#2a2a2a]">
          {(['ALL', 'AI', 'manual'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(src)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                sourceFilter === src
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              {src === 'ALL' ? 'All' : src === 'AI' ? 'Quantitative' : 'Desk'}
            </button>
          ))}
        </div>
      }
    >
      {isLoading ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading active trade setups…
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No signals match the selected source filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((sig) => {
            const isBuy = sig.direction === 'buy';
            const wasCopied = executedId === sig.id;
            return (
              <div
                key={sig.id}
                className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#141414] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {sig.symbol}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span
                      className={cn(
                        'font-semibold',
                        isBuy
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      )}
                    >
                      {isBuy ? 'Long Setup' : 'Short Setup'}
                    </span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#D97706] dark:text-[#FFD700]">
                    {sig.confidence}% confidence
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      Entry
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      ${formatPrice(sig.entryPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      Stop Loss
                    </div>
                    <div className="mt-0.5 font-semibold text-red-600 dark:text-red-400">
                      ${formatPrice(sig.stopLoss)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      TP1 / TP2
                    </div>
                    <div className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatPrice(sig.takeProfit1)} / {formatPrice(sig.takeProfit2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                      TP3 Runner
                    </div>
                    <div className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      ${formatPrice(sig.takeProfit3)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#242424]">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {sig.id} · {sig.source === 'AI' ? 'Quant Engine' : 'Desk Analyst'}
                  </span>
                  <Button
                    variant={wasCopied ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => {
                      placeOrder({
                        side: isBuy ? 'BUY' : 'SELL',
                        type: 'MARKET',
                        volumeLots: 0.5,
                        stopLoss: sig.stopLoss,
                        takeProfit: sig.takeProfit2,
                      });
                      setExecutedId(sig.id);
                    }}
                  >
                    {wasCopied ? 'Executed 0.50 Lots' : 'Copy 0.50 Lots'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
