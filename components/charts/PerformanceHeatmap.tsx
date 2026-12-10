'use client';

import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

interface DayCell {
  date: string;
  month: number;
  day: number;
  pnl: number | null;
  trades: number;
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function buildYearCells(year: number): DayCell[] {
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31));
  const cells: DayCell[] = [];

  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    const iso = d.toISOString().slice(0, 10);
    const seed =
      year * 31 + d.getUTCMonth() * 37 + d.getUTCDate() * 17;

    if (dow === 0 || dow === 6) {
      cells.push({
        date: iso,
        month: d.getUTCMonth(),
        day: d.getUTCDate(),
        pnl: null,
        trades: 0,
      });
      continue;
    }

    const r = Math.sin(seed * 12.9898) * 43758.5453;
    const norm = r - Math.floor(r);
    if (norm < 0.14) {
      // No trades taken that session
      cells.push({
        date: iso,
        month: d.getUTCMonth(),
        day: d.getUTCDate(),
        pnl: null,
        trades: 0,
      });
      continue;
    }

    const rawPnl = (norm - 0.38) * 2900;
    const pnl = Number(rawPnl.toFixed(2));
    const trades = 1 + Math.floor(norm * 5);

    cells.push({
      date: iso,
      month: d.getUTCMonth(),
      day: d.getUTCDate(),
      pnl,
      trades,
    });
  }

  return cells;
}

function getHeatColor(pnl: number | null): string {
  if (pnl === null) {
    return 'bg-slate-100 dark:bg-[#171B23] border-slate-200/70 dark:border-[#1E2430]';
  }
  if (pnl >= 1200) return 'bg-emerald-500 border-emerald-400';
  if (pnl >= 550) return 'bg-emerald-500/70 border-emerald-500/60';
  if (pnl > 0) return 'bg-emerald-500/35 border-emerald-500/40';
  if (pnl <= -900) return 'bg-red-500 border-red-400';
  if (pnl <= -400) return 'bg-red-500/70 border-red-500/60';
  return 'bg-red-500/35 border-red-500/40';
}

export function PerformanceHeatmap() {
  const [year, setYear] = useState<2026 | 2025>(2026);
  const [hoveredCell, setHoveredCell] = useState<DayCell | null>(null);

  const cells = useMemo(() => buildYearCells(year), [year]);

  const summary = useMemo(() => {
    const active = cells.filter((c) => c.pnl !== null) as Array<
      DayCell & { pnl: number }
    >;
    if (active.length === 0) {
      return { best: 0, worst: 0, avg: 0, winDays: 0, lossDays: 0 };
    }
    let best = -Infinity;
    let worst = Infinity;
    let sum = 0;
    let winDays = 0;
    let lossDays = 0;

    for (const c of active) {
      sum += c.pnl;
      if (c.pnl > best) best = c.pnl;
      if (c.pnl < worst) worst = c.pnl;
      if (c.pnl >= 0) winDays += 1;
      else lossDays += 1;
    }

    return {
      best,
      worst,
      avg: sum / active.length,
      winDays,
      lossDays,
    };
  }, [cells]);

  const monthsGrouped = useMemo(() => {
    return MONTHS.map((label, mIdx) => ({
      label,
      days: cells.filter((c) => c.month === mIdx),
    }));
  }, [cells]);

  return (
    <Card
      title="Daily P&L Calendar Heatmap"
      subtitle="Session intensity by net realized profit and loss"
      action={
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
          {([2026, 2025] as const).map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              className={cn(
                'px-2.5 py-1 rounded-md font-mono text-xs font-medium transition-colors',
                year === y
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              {y}
            </button>
          ))}
        </div>
      }
    >
      {/* Summary Strip */}
      <div className="mb-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Best Day</div>
          <div className="mt-0.5 font-semibold text-emerald-500">
            {formatCurrency(summary.best, true)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Worst Day</div>
          <div className="mt-0.5 font-semibold text-red-500">
            {formatCurrency(summary.worst, true)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Average Daily</div>
          <div
            className={cn(
              'mt-0.5 font-semibold',
              summary.avg >= 0 ? 'text-emerald-500' : 'text-red-500'
            )}
          >
            {formatCurrency(summary.avg, true)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Win / Loss Days</div>
          <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {summary.winDays}W / {summary.lossDays}L
          </div>
        </div>
      </div>

      {/* 12-Month Calendar Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
        {monthsGrouped.map((m) => (
          <div
            key={m.label}
            className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50/50 dark:bg-[#0D1016] p-2.5"
          >
            <div className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {m.label}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {m.days.map((cell) => (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHoveredCell(cell)}
                  onFocus={() => setHoveredCell(cell)}
                  onMouseLeave={() => setHoveredCell(null)}
                  aria-label={`${cell.date}: ${
                    cell.pnl !== null
                      ? `${formatCurrency(cell.pnl, true)}, ${cell.trades} trades`
                      : 'No trades'
                  }`}
                  className={cn(
                    'h-3.5 w-full rounded-[2px] border transition-transform hover:scale-125 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FFD700]',
                    getHeatColor(cell.pnl)
                  )}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Legend & Active Cell Tooltip Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="min-h-5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {hoveredCell ? (
            <span>
              {hoveredCell.date} ·{' '}
              {hoveredCell.pnl !== null ? (
                <>
                  <strong
                    className={
                      hoveredCell.pnl >= 0 ? 'text-emerald-500' : 'text-red-500'
                    }
                  >
                    {formatCurrency(hoveredCell.pnl, true)}
                  </strong>{' '}
                  · {hoveredCell.trades} trade{hoveredCell.trades === 1 ? '' : 's'}
                </>
              ) : (
                <span className="text-slate-400">No session executions</span>
              )}
            </span>
          ) : (
            <span className="font-sans text-slate-500 dark:text-slate-400">
              Hover any day tile to inspect date, realized P&amp;L, and trade count
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span>Loss</span>
          <span className="h-2.5 w-2.5 rounded-[2px] bg-red-500" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-red-500/40" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-200 dark:bg-[#171B23]" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/40" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500" />
          <span>Profit</span>
        </div>
      </div>
    </Card>
  );
}
