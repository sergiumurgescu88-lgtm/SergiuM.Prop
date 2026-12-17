'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Minus, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { formatCurrency, formatPrice } from '@/lib/format';
import type { OrderSide } from '@/types/trading';
import { cn } from '@/lib/utils';

const QUICK_STORAGE_KEY = 'aurumdesk_quicktrade_prefs';
const SYMBOLS = ['XAUUSD', 'XAGUSD', 'EURUSD', 'GBPUSD'] as const;

interface StoredPrefs {
  symbol: string;
  lots: number;
  levelMode: 'price' | 'pips';
  slValue: string;
  tpValue: string;
}

export const QuickTrade = memo(function QuickTrade() {
  const quote = useTradingStore((s) => s.quote);
  const placeOrder = useTradingStore((s) => s.placeOrder);
  const account = useAccountSummary();

  const [symbol, setSymbol] = useState<string>('XAUUSD');
  const [lots, setLots] = useState<number>(0.03); // FTMO 10k Phase 1: risc max $45/trade
  const [levelMode, setLevelMode] = useState<'price' | 'pips'>('pips');
  const [slValue, setSlValue] = useState<string>('120');
  const [tpValue, setTpValue] = useState<string>('240');
  const [pendingSide, setPendingSide] = useState<OrderSide | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Restore last used quick trade preferences
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(QUICK_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
      if (parsed.symbol) setSymbol(parsed.symbol);
      if (typeof parsed.lots === 'number' && parsed.lots > 0) setLots(Math.min(parsed.lots, 0.03)); // FTMO cap
      if (parsed.levelMode === 'price' || parsed.levelMode === 'pips') {
        setLevelMode(parsed.levelMode);
      }
      if (typeof parsed.slValue === 'string') setSlValue(parsed.slValue);
      if (typeof parsed.tpValue === 'string') setTpValue(parsed.tpValue);
    } catch {
      // Ignore invalid localStorage data
    }
  }, []);

  // Persist preferences on change
  useEffect(() => {
    try {
      const prefs: StoredPrefs = {
        symbol,
        lots,
        levelMode,
        slValue,
        tpValue,
      };
      window.localStorage.setItem(QUICK_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage failures
    }
  }, [symbol, lots, levelMode, slValue, tpValue]);

  const openConfirmation = useCallback((side: OrderSide) => {
    setPendingSide(side);
  }, []);

  // Keyboard shortcuts: B = Buy, S = Sell (ignored inside input fields or open modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        el?.closest('[role="dialog"]') ||
        document.querySelector('[role="dialog"]') ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        openConfirmation('BUY');
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        openConfirmation('SELL');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openConfirmation]);

  const parsedSl = Number.parseFloat(slValue);
  const parsedTp = Number.parseFloat(tpValue);

  const computeStopLossPrice = (side: OrderSide): number | undefined => {
    if (!Number.isFinite(parsedSl) || parsedSl <= 0) return undefined;
    if (levelMode === 'price') return parsedSl;
    const distance = parsedSl * 0.1; // 1 pip = $0.10 on XAUUSD
    const entry = side === 'BUY' ? quote.ask : quote.bid;
    return Number((side === 'BUY' ? entry - distance : entry + distance).toFixed(2));
  };

  const computeTakeProfitPrice = (side: OrderSide): number | undefined => {
    if (!Number.isFinite(parsedTp) || parsedTp <= 0) return undefined;
    if (levelMode === 'price') return parsedTp;
    const distance = parsedTp * 0.1;
    const entry = side === 'BUY' ? quote.ask : quote.bid;
    return Number((side === 'BUY' ? entry + distance : entry - distance).toFixed(2));
  };

  // Risk calculation in USD based on SL distance
  const slDollarDistance =
    !Number.isFinite(parsedSl) || parsedSl <= 0
      ? 0
      : levelMode === 'pips'
      ? parsedSl * 0.1
      : Math.abs(quote.mid - parsedSl);
  const estimatedRiskUsd = Number((slDollarDistance * lots * 100).toFixed(2));
  const riskPctOfBalance =
    account.balance > 0 ? (estimatedRiskUsd / account.balance) * 100 : 0;

  const handleConfirmOrder = () => {
    if (!pendingSide) return;
    const res = placeOrder({
      side: pendingSide,
      type: 'MARKET',
      volumeLots: lots,
      stopLoss: computeStopLossPrice(pendingSide),
      takeProfit: computeTakeProfitPrice(pendingSide),
    });
    setStatusMessage(res.message);
    setPendingSide(null);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  return (
    <>
      <Card
        title="Quick Trade"
        subtitle="Shortcuts: B = Buy · S = Sell"
        action={
          <select
            aria-label="Quick trade symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="rounded-md border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
          >
            {SYMBOLS.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>
        }
      >
        <div className="space-y-4">
          {/* Large Buy / Sell One-Click Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openConfirmation('SELL')}
              className="rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.99] text-white p-3.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
            >
              <div className="text-[11px] font-medium opacity-90">SELL (S)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                ${formatPrice(quote.bid)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => openConfirmation('BUY')}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white p-3.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
            >
              <div className="text-[11px] font-medium opacity-90">BUY (B)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                ${formatPrice(quote.ask)}
              </div>
            </button>
          </div>

          {/* Lot Size Stepper */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Quantity (Lots)
              </span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {(lots * 100).toFixed(0)} troy oz
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease lots"
                onClick={() =>
                  setLots((prev) => Math.max(0.01, Number((prev - 0.1).toFixed(2))))
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>

              <Input
                aria-label="Order quantity in lots"
                type="number"
                step="0.01"
                min="0.01"
                value={lots.toString()}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val) && val > 0) setLots(val);
                }}
                className="text-center"
              />

              <button
                type="button"
                aria-label="Increase lots"
                onClick={() =>
                  setLots((prev) => Math.min(50, Number((prev + 0.1).toFixed(2))))
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* SL / TP Inputs with Price vs Pips Toggle */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                SL / TP Mode
              </span>
              <div className="flex items-center gap-1 rounded-md bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
                {(['pips', 'price'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLevelMode(mode)}
                    className={cn(
                      'px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-colors',
                      levelMode === mode
                        ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label={`Stop Loss (${levelMode})`}
                type="number"
                step={levelMode === 'pips' ? '1' : '0.01'}
                value={slValue}
                onChange={(e) => setSlValue(e.target.value)}
              />
              <Input
                label={`Take Profit (${levelMode})`}
                type="number"
                step={levelMode === 'pips' ? '1' : '0.01'}
                value={tpValue}
                onChange={(e) => setTpValue(e.target.value)}
              />
            </div>
          </div>

          {/* Risk Calculator Readout */}
          <div className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Calculated SL Risk
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
                {formatCurrency(estimatedRiskUsd)} ({riskPctOfBalance.toFixed(2)}%)
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Pip Value</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(lots * 10)} / pip
              </span>
            </div>
          </div>

          <Button
            variant="primary"
            fullWidth
            onClick={() => openConfirmation('BUY')}
          >
            Confirm Order Details
          </Button>

          {statusMessage && (
            <p
              role="status"
              className="text-xs text-emerald-600 dark:text-emerald-400"
            >
              {statusMessage}
            </p>
          )}
        </div>
      </Card>

      {/* Order Confirmation Modal */}
      <Dialog.Root
        open={pendingSide !== null}
        onOpenChange={(open) => {
          if (!open) setPendingSide(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-6 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Confirm {pendingSide} Market Order · {symbol}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Review execution price, lot size, and risk parameters before routing.
            </Dialog.Description>

            {pendingSide && (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-[#242424]">
                  <span className="text-slate-500">Direction</span>
                  <span
                    className={cn(
                      'font-semibold',
                      pendingSide === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                    )}
                  >
                    {pendingSide === 'BUY' ? 'BUY / LONG' : 'SELL / SHORT'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-[#242424]">
                  <span className="text-slate-500">Estimated Fill</span>
                  <span className="font-mono tabular-nums font-semibold">
                    ${formatPrice(pendingSide === 'BUY' ? quote.ask : quote.bid)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-[#242424]">
                  <span className="text-slate-500">Volume</span>
                  <span className="font-mono tabular-nums">
                    {lots.toFixed(2)} lots ({(lots * 100).toFixed(0)} oz)
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-[#242424]">
                  <span className="text-slate-500">Stop Loss / Take Profit</span>
                  <span className="font-mono tabular-nums">
                    {computeStopLossPrice(pendingSide)
                      ? `$${formatPrice(computeStopLossPrice(pendingSide)!)}`
                      : 'None'}{' '}
                    /{' '}
                    {computeTakeProfitPrice(pendingSide)
                      ? `$${formatPrice(computeTakeProfitPrice(pendingSide)!)}`
                      : 'None'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Estimated Risk</span>
                  <span className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                    {formatCurrency(estimatedRiskUsd)}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPendingSide(null)}
              >
                Cancel
              </Button>
              <Button
                variant={pendingSide === 'SELL' ? 'danger' : 'primary'}
                size="sm"
                onClick={handleConfirmOrder}
              >
                Route {pendingSide} Order
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});
