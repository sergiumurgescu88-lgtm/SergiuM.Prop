'use client';

import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

type ChartStyle = 'bar' | 'polar';
type MetricKey = 'pnl' | 'winRate';

interface HourBucket {
  hourLabel: string;
  pnl: number;
  winRate: number;
  trades: number;
}

const SYMBOLS = ['All', 'XAUUSD', 'XAGUSD', 'EURUSD'] as const;
const STRATEGIES = [
  'All',
  'London Breakout',
  'NY Momentum',
  'Mean Reversion',
] as const;

function buildHourlyStats(symbol: string, strategy: string): HourBucket[] {
  const symSalt = symbol.charCodeAt(0) + symbol.length * 7;
  const stratSalt = strategy.charCodeAt(0) + strategy.length * 11;

  return Array.from({ length: 24 }, (_, hr) => {
    const isLondon = hr >= 7 && hr <= 11;
    const isNy = hr >= 13 && hr <= 17;
    const isDeadAsian = hr >= 2 && hr <= 5;

    const wave = Math.sin((hr + symSalt) * 0.65) + Math.cos((hr + stratSalt) * 0.4);
    const sessionBias = isLondon ? 480 : isNy ? 620 : isDeadAsian ? -280 : 40;
    const pnl = Number((sessionBias + wave * 340).toFixed(0));
    const winRate = Math.min(
      88,
      Math.max(24, Math.round(52 + (pnl / 1200) * 28))
    );
    const trades = isLondon || isNy ? 14 + (hr % 6) : 3 + (hr % 4);

    return {
      hourLabel: `${String(hr).padStart(2, '0')}:00`,
      pnl,
      winRate,
      trades,
    };
  });
}

export function HourlyDistribution() {
  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [chartStyle, setChartStyle] = useState<ChartStyle>('bar');
  const [metric, setMetric] = useState<MetricKey>('pnl');
  const [symbolFilter, setSymbolFilter] = useState<string>('All');
  const [strategyFilter, setStrategyFilter] = useState<string>('All');

  const data = useMemo(
    () => buildHourlyStats(symbolFilter, strategyFilter),
    [symbolFilter, strategyFilter]
  );

  const { bestHour, worstHour } = useMemo(() => {
    let best = data[0];
    let worst = data[0];
    for (const h of data) {
      if (h.pnl > best.pnl) best = h;
      if (h.pnl < worst.pnl) worst = h;
    }
    return { bestHour: best, worstHour: worst };
  }, [data]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const axisColor = isDark ? '#94A3B8' : '#475569';

  return (
    <Card
      title="Trade Performance by Hour (UTC)"
      subtitle="Session edge attribution across 24-hour bar and polar radar views"
      action={
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(
              [
                { id: 'bar', label: 'Bar' },
                { id: 'polar', label: 'Polar' },
              ] as Array<{ id: ChartStyle; label: string }>
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setChartStyle(v.id)}
                className={cn(
                  'px-2 py-1 rounded-md text-xs font-medium transition-colors',
                  chartStyle === v.id
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(
              [
                { id: 'pnl', label: 'P&L $' },
                { id: 'winRate', label: 'Win %' },
              ] as Array<{ id: MetricKey; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={cn(
                  'px-2 py-1 rounded-md text-xs font-medium transition-colors',
                  metric === m.id
                    ? 'bg-white dark:bg-[#1F2530] text-[#D97706] dark:text-[#FFD700]'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {/* Filters & Best/Worst Callouts */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter hourly chart by symbol"
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#12161E] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            {SYMBOLS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Symbols' : s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter hourly chart by strategy"
            value={strategyFilter}
            onChange={(e) => setStrategyFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#12161E] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            {STRATEGIES.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Strategies' : s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span>
            Best Hour:{' '}
            <strong className="text-emerald-500">
              {bestHour.hourLabel} ({formatCurrency(bestHour.pnl, true)})
            </strong>
          </span>
          <span>
            Worst Hour:{' '}
            <strong className="text-red-500">
              {worstHour.hourLabel} ({formatCurrency(worstHour.pnl, true)})
            </strong>
          </span>
        </div>
      </div>

      {/* Chart Viewport */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {chartStyle === 'bar' ? (
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                stroke={axisColor}
                tick={{ fontSize: 10 }}
                interval={2}
              />
              <YAxis
                stroke={axisColor}
                tick={{ fontSize: 11 }}
                tickFormatter={(v: number) =>
                  metric === 'winRate' ? `${v}%` : `$${v}`
                }
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as HourBucket | undefined;
                  if (!pt) return null;
                  return (
                    <div className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#14171F] p-2.5 shadow-xl text-xs space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {pt.hourLabel} UTC · {pt.trades} trades
                      </div>
                      <div
                        className={cn(
                          'font-mono tabular-nums',
                          pt.pnl >= 0 ? 'text-emerald-500' : 'text-red-500'
                        )}
                      >
                        Net P&amp;L: {formatCurrency(pt.pnl, true)}
                      </div>
                      <div className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                        Win Rate: {pt.winRate}%
                      </div>
                    </div>
                  );
                }}
              />
              <Bar dataKey={metric} radius={[3, 3, 0, 0]}>
                {data.map((entry) => {
                  const profitable = entry.pnl >= 0;
                  return (
                    <Cell
                      key={entry.hourLabel}
                      fill={profitable ? '#10B981' : '#EF4444'}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          ) : (
            <RadarChart cx="50%" cy="50%" outerRadius="74%" data={data}>
              <PolarGrid stroke={gridColor} />
              <PolarAngleAxis
                dataKey="hourLabel"
                tick={{ fill: axisColor, fontSize: 10 }}
              />
              <PolarRadiusAxis
                tick={{ fill: axisColor, fontSize: 9 }}
                axisLine={false}
              />
              <Radar
                name={metric === 'winRate' ? 'Win Rate %' : 'Net P&L ($)'}
                dataKey={metric}
                stroke="#FFD700"
                fill="#FFD700"
                fillOpacity={0.28}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#14171F' : '#FFFFFF',
                  borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
            </RadarChart>
          )}
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
