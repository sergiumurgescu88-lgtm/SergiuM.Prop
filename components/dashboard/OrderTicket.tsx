'use client';

import { useState, type FormEvent } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculateRequiredMargin,
  formatCurrency,
  formatPrice,
} from '@/lib/format';
import type { OrderSide, OrderType } from '@/types/trading';
import { cn } from '@/lib/utils';

const LOT_PRESETS = [0.1, 0.5, 1.0, 2.5];

export function OrderTicket() {
  const quote = useTradingStore((s) => s.quote);
  const leverage = useTradingStore((s) => s.leverage);
  const defaultLots = useTradingStore((s) => s.settings.defaultLots);
  const placeOrder = useTradingStore((s) => s.placeOrder);

  const [side, setSide] = useState<OrderSide>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [lotsInput, setLotsInput] = useState<string>(defaultLots.toFixed(2));
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [slInput, setSlInput] = useState<string>('');
  const [tpInput, setTpInput] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const parsedLots = Number.parseFloat(lotsInput) || 0;
  const parsedLimit = Number.parseFloat(limitPriceInput);
  const executionPrice =
    orderType === 'MARKET'
      ? side === 'BUY'
        ? quote.ask
        : quote.bid
      : Number.isFinite(parsedLimit) && parsedLimit > 0
      ? parsedLimit
      : quote.mid;

  const requiredMargin = calculateRequiredMargin(
    executionPrice,
    parsedLots,
    leverage
  );
  const contractOunces = parsedLots * 100;
  const pipValue = parsedLots * 10;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const stopLoss = Number.parseFloat(slInput);
    const takeProfit = Number.parseFloat(tpInput);

    const res = placeOrder({
      side,
      type: orderType,
      volumeLots: parsedLots,
      limitPrice: orderType === 'MARKET' ? undefined : executionPrice,
      stopLoss: Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : undefined,
      takeProfit:
        Number.isFinite(takeProfit) && takeProfit > 0 ? takeProfit : undefined,
    });

    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Order Execution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            XAUUSD · Direct Desk Routing
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#D97706] dark:text-[#FFD700]">
          1:{leverage}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {/* Two-sided Price Buttons (Sell / Buy) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSide('SELL')}
            className={cn(
              'rounded-lg border p-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
              side === 'SELL'
                ? 'border-red-500/60 bg-red-500/12 text-red-600 dark:text-red-400'
                : 'border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0C0F14] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-[#2C3444]'
            )}
          >
            <div className="text-[11px] font-medium">Sell / Short</div>
            <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatPrice(quote.bid)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSide('BUY')}
            className={cn(
              'rounded-lg border p-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
              side === 'BUY'
                ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0C0F14] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-[#2C3444]'
            )}
          >
            <div className="text-[11px] font-medium">Buy / Long</div>
            <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatPrice(quote.ask)}
            </div>
          </button>
        </div>

        {/* Order Type Radix Tabs */}
        <Tabs.Root
          value={orderType}
          onValueChange={(val) => setOrderType(val as OrderType)}
        >
          <Tabs.List className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-[#0B0E12] p-1 border border-slate-200 dark:border-[#1E2430]">
            {(['MARKET', 'LIMIT', 'STOP'] as OrderType[]).map((t) => (
              <Tabs.Trigger
                key={t}
                value={t}
                className={cn(
                  'rounded-md py-1.5 text-xs font-medium transition-colors',
                  orderType === t
                    ? 'bg-white dark:bg-[#191E28] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs.Root>

        {/* Limit / Stop Trigger Price */}
        {orderType !== 'MARKET' && (
          <div>
            <label
              htmlFor="trigger-price"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Trigger Price (USD)
            </label>
            <input
              id="trigger-price"
              type="number"
              step="0.01"
              placeholder={quote.mid.toFixed(2)}
              value={limitPriceInput}
              onChange={(e) => setLimitPriceInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        )}

        {/* Volume (Lots) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="order-lots"
              className="text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Volume (Lots)
            </label>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {contractOunces.toFixed(0)} troy oz
            </span>
          </div>
          <input
            id="order-lots"
            type="number"
            step="0.01"
            min="0.01"
            max="50"
            value={lotsInput}
            onChange={(e) => setLotsInput(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
          />
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {LOT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLotsInput(preset.toFixed(2))}
                className="rounded-md border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] py-1 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-slate-900 dark:hover:text-[#FFD700] transition-colors"
              >
                {preset.toFixed(2)}
              </button>
            ))}
          </div>
        </div>

        {/* Stop Loss & Take Profit */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="stop-loss"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Stop Loss
            </label>
            <input
              id="stop-loss"
              type="number"
              step="0.01"
              placeholder="Optional"
              value={slInput}
              onChange={(e) => setSlInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="take-profit"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Take Profit
            </label>
            <input
              id="take-profit"
              type="number"
              step="0.01"
              placeholder="Optional"
              value={tpInput}
              onChange={(e) => setTpInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        </div>

        {/* Pre-Trade Cost Breakdown */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#1E2430] text-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Required Margin</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
              {formatCurrency(requiredMargin)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span>Value per $0.10 Pip</span>
            <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
              {formatCurrency(pipValue)}
            </span>
          </div>
        </div>

        {/* Submit CTA */}
        <button
          type="submit"
          className={cn(
            'w-full rounded-lg py-2.5 px-4 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
            side === 'BUY'
              ? 'bg-[#FFD700] text-[#090B0E] hover:bg-[#F5B800]'
              : 'bg-red-600 text-white hover:bg-red-500'
          )}
        >
          {orderType === 'MARKET'
            ? `Place ${side === 'BUY' ? 'Buy' : 'Sell'} Market · ${parsedLots.toFixed(2)} Lots`
            : `Submit ${side === 'BUY' ? 'Buy' : 'Sell'} ${orderType} Order`}
        </button>

        {feedback && (
          <p
            role="status"
            className={cn(
              'text-xs leading-snug',
              feedback.ok
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            )}
          >
            {feedback.text}
          </p>
        )}
      </form>
    </section>
  );
}
