'use client';

import { memo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PriceFlash } from '@/components/realtime/PriceFlash';
import { useAccount } from '@/lib/queryClient';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

type GaugeMode = 'live' | 'warn82' | 'crit95';

export const PnLGauge = memo(function PnLGauge() {
  const { data: ftmoAccount } = useAccount();
  const liveSummary = useAccountSummary();
  const [mode, setMode] = useState<GaugeMode>('live');

  const balance = ftmoAccount?.balance ?? 50_000;
  const dailyLossLimitUsd = ftmoAccount?.dailyLossLimit ?? balance * 0.05;

  const liveDailyPnl =
    (ftmoAccount?.dailyPnL ?? 450) + liveSummary.unrealizedPnl * 0.15;

  const displayedDailyPnl =
    mode === 'warn82'
      ? -Number((dailyLossLimitUsd * 0.82).toFixed(2))
      : mode === 'crit95'
      ? -Number((dailyLossLimitUsd * 0.95).toFixed(2))
      : Number(liveDailyPnl.toFixed(2));

  const dailyPctOfBalance = (displayedDailyPnl / balance) * 100;

  // Compute progress toward daily loss limit (0% -> 100%) or positive profit buffer
  const lossUsedUsd = displayedDailyPnl < 0 ? Math.abs(displayedDailyPnl) : 0;
  const limitUtilizationPct = Math.min(
    100,
    (lossUsedUsd / dailyLossLimitUsd) * 100
  );

  // When positive P&L, show green positive arc proportional to daily profit target (half of 5% = $1,250)
  const profitProgressPct =
    displayedDailyPnl >= 0
      ? Math.min(100, (displayedDailyPnl / (dailyLossLimitUsd * 0.5)) * 100)
      : limitUtilizationPct;

  const isWarning = limitUtilizationPct >= 80;
  const isNearLimit = limitUtilizationPct >= 55 && limitUtilizationPct < 80;

  const strokeColor =
    displayedDailyPnl >= 0
      ? '#10B981'
      : isWarning
      ? '#EF4444'
      : isNearLimit
      ? '#F59E0B'
      : '#10B981';

  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (Math.max(4, profitProgressPct) / 100) * circumference;

  return (
    <Card
      title="Live Daily P&L Gauge"
      subtitle={`Daily Loss Limit: ${formatCurrency(dailyLossLimitUsd)} (5%)`}
      action={
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
          {(
            [
              { id: 'live', label: 'Live' },
              { id: 'warn82', label: '82%' },
              { id: 'crit95', label: '95%' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={cn(
                'px-2 py-0.5 rounded text-[11px] font-medium transition-colors',
                mode === item.id
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-col items-center py-2">
        <div className="relative h-48 w-48">
          <svg className="h-48 w-48 -rotate-90" viewBox="0 0 176 176">
            <circle
              cx="88"
              cy="88"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-slate-200 dark:text-[#232936]"
            />
            {/* 80% Risk Limit Threshold Tick */}
            <circle
              cx="88"
              cy="88"
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset,stroke] duration-300 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Daily P&amp;L
            </span>
            <PriceFlash
              value={displayedDailyPnl}
              intensity="subtle"
              durationMs={300}
              format={(val) => formatCurrency(val, true)}
              className={cn(
                'mt-0.5 text-lg font-bold tracking-tight',
                displayedDailyPnl >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : isWarning
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-amber-600 dark:text-amber-400'
              )}
            />
            <span
              className={cn(
                'mt-0.5 font-mono text-xs font-medium tabular-nums',
                displayedDailyPnl >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-500'
              )}
            >
              {formatPercent(dailyPctOfBalance)}
            </span>
          </div>
        </div>

        <div className="mt-3 w-full grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-[#1E2430] text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Daily Limit Used
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {limitUtilizationPct.toFixed(1)}% / 100%
            </div>
          </div>
          <div className="text-right">
            <div className="text-slate-500 dark:text-slate-400">
              Remaining Buffer
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(Math.max(0, dailyLossLimitUsd - lossUsedUsd))}
            </div>
          </div>
        </div>

        {isWarning && (
          <div
            role="alert"
            className="mt-3 w-full flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Daily drawdown reached {limitUtilizationPct.toFixed(0)}% of the 5%
              limit (80% warning threshold exceeded).
            </span>
          </div>
        )}
      </div>
    </Card>
  );
});
