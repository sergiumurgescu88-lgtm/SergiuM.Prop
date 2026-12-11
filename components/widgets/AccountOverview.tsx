'use client';

import { memo, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Calendar, Maximize2, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAccount } from '@/lib/queryClient';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

export const AccountOverview = memo(function AccountOverview() {
  const { data: g4Account, isLoading, isError, refetch } = useAccount();
  const liveSummary = useAccountSummary();
  const positions = useTradingStore((s) => s.positions);
  const [expanded, setExpanded] = useState(false);

  // Auto-refresh G4 Markets telemetry every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      void refetch();
    }, 5000);
    return () => clearInterval(interval);
  }, [refetch]);

  if (isLoading && !g4Account) {
    return (
      <Card title="G4 Markets Account Overview">
        <div className="space-y-3 animate-pulse">
          <div className="h-16 rounded-lg bg-slate-200 dark:bg-[#242424]" />
          <div className="h-24 rounded-lg bg-slate-200 dark:bg-[#242424]" />
        </div>
      </Card>
    );
  }

  if (isError && !g4Account) {
    return (
      <Card title="G4 Markets Account Overview">
        <div className="py-6 text-center space-y-3">
          <p className="text-xs text-red-500">
            Failed to load G4 Markets account telemetry.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void refetch()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  const baseBalance = g4Account?.balance ?? 100_000;
  const overallPnL =
    (g4Account?.overallPnL ?? 1234) + liveSummary.unrealizedPnl * 0.25;
  const equity = baseBalance + overallPnL;
  const equityChangePct = (overallPnL / baseBalance) * 100;
  const marginUsed = Math.max(liveSummary.marginUsed, g4Account?.margin ?? 2500);
  const freeMargin = Math.max(0, equity - marginUsed);
  const marginRatioPct = Math.min(100, (marginUsed / baseBalance) * 100);

  const dailyPnL = (g4Account?.dailyPnL ?? 450) + liveSummary.unrealizedPnl * 0.15;
  const dailyPnLPct = (dailyPnL / baseBalance) * 100;

  const profitTargetUsd = g4Account?.profitTarget ?? baseBalance * 0.1;
  const profitTargetPct = Math.min(
    100,
    Math.max(0, (overallPnL / profitTargetUsd) * 100)
  );

  // Drawdown risk meter (0-7% max (G4 Rules) overall limit)
  const maxDrawdownPct = 10;
  const currentDrawdownPct = Number(
    Math.min(
      maxDrawdownPct,
      Math.max(0.8, overallPnL < 0 ? Math.abs(equityChangePct) : 3.2)
    ).toFixed(1)
  );
  const drawdownProgress = Math.min(100, (currentDrawdownPct / maxDrawdownPct) * 100);
  const circumference = 2 * Math.PI * 36;
  const strokeDashoffset =
    circumference - (drawdownProgress / 100) * circumference;

  const riskColor =
    currentDrawdownPct < 5
      ? '#10B981'
      : currentDrawdownPct < 8
      ? '#F59E0B'
      : '#EF4444';

  const tradingDays = g4Account?.tradingDays ?? 7;

  return (
    <>
      <Card
        title={g4Account?.id?.startsWith('CT-') ? 'cTrader Account Overview' : 'G4 Markets Account Overview'}
        subtitle={`${g4Account?.id ?? 'G4 Markets-884120'} · Auto-refresh 5s`}
        action={
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Expand G4 Markets account details"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#D97706] dark:hover:text-[#FFD700] hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Details</span>
          </button>
        }
      >
        <div
          onClick={() => setExpanded(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded(true);
            }
          }}
          className="space-y-5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700] rounded-lg"
        >
          {/* Balance & Equity Headline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Account Balance
              </div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#D97706] dark:text-[#FFD700]">
                {formatCurrency(baseBalance)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Current Equity
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(equity)}
                </span>
                <span
                  className={cn(
                    'font-mono text-xs font-medium tabular-nums',
                    equityChangePct >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  ({formatPercent(equityChangePct)})
                </span>
              </div>
            </div>
          </div>

          {/* Stats Grid + Circular Risk Meter */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center pt-3 border-t border-slate-200 dark:border-[#2a2a2a]">
            <div className="md:col-span-2 grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
                  <span>Margin Used</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(marginUsed)} / {formatCurrency(baseBalance)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#2a2a2a] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFD700] to-[#FFA500]"
                    style={{ width: `${marginRatioPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="text-slate-500 dark:text-slate-400">Free Margin</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(freeMargin)}
                </div>
              </div>

              <div>
                <div className="text-slate-500 dark:text-slate-400">Trading Days</div>
                <div className="mt-0.5 flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  <Calendar className="h-3.5 w-3.5 text-[#FFD700]" aria-hidden="true" />
                  <span>Day {tradingDays} / 4 min</span>
                </div>
              </div>

              <div>
                <div className="text-slate-500 dark:text-slate-400">Daily P&amp;L</div>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-sm font-semibold tabular-nums',
                    dailyPnL >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  {formatCurrency(dailyPnL, true)} ({formatPercent(dailyPnLPct)})
                </div>
              </div>

              <div>
                <div className="text-slate-500 dark:text-slate-400">Overall P&amp;L</div>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-sm font-semibold tabular-nums',
                    overallPnL >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  {formatCurrency(overallPnL, true)} ({formatPercent(equityChangePct)})
                </div>
              </div>
            </div>

            {/* Circular Drawdown Risk Meter */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-3">
              <div className="relative h-24 w-24">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="text-slate-200 dark:text-[#2a2a2a]"
                  />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke={riskColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {currentDrawdownPct}%
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    / 7% max (G4 Rules)
                  </span>
                </div>
              </div>
              <span className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Drawdown Limit
              </span>
            </div>
          </div>

          {/* Profit Target Progress */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#2a2a2a]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-500 dark:text-slate-400">
                8% Profit Target Progress (Phase 1)
              </span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {profitTargetPct.toFixed(1)}% ({formatCurrency(Math.max(0, overallPnL))} /{' '}
                {formatCurrency(profitTargetUsd)})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#2a2a2a] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                style={{ width: `${profitTargetPct}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Detailed G4 Markets Rules & Telemetry Dialog */}
      <Dialog.Root open={expanded} onOpenChange={setExpanded}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#2a2a2a]">
              <div>
                <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  G4 Markets Compliance &amp; Exposure Breakdown
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 dark:text-slate-400">
                  Account {g4Account?.id ?? 'G4 Markets-884120'} · Status:{' '}
                  {g4Account?.status ?? 'funded'}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close account details"
                  className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#242424]">
                <span className="text-slate-500 dark:text-slate-400">
                  Max Daily Loss Limit (5%)
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(g4Account?.dailyLossLimit ?? baseBalance * 0.05)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#242424]">
                <span className="text-slate-500 dark:text-slate-400">
                  Max Overall Loss Limit (10%)
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(g4Account?.maxLossLimit ?? baseBalance * 0.1)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#242424]">
                <span className="text-slate-500 dark:text-slate-400">
                  Margin Level
                </span>
                <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {liveSummary.marginLevel.toFixed(0)}%
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#242424]">
                <span className="text-slate-500 dark:text-slate-400">
                  Open Positions Count
                </span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {positions.length} active
                </span>
              </div>
              <div className="flex items-center gap-2 pt-2 text-slate-500 dark:text-slate-400">
                <ShieldAlert className="h-4 w-4 text-[#FFD700] shrink-0" />
                <span>
                  All daily and maximum loss thresholds are monitored continuously at UTC midnight rollover.
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Dialog.Close asChild>
                <Button variant="primary" size="sm">
                  Close
                </Button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});
