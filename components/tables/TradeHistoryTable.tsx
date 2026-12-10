'use client';

import { useMemo, useState } from 'react';
import { format, intervalToDuration } from 'date-fns';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as LineChartIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useDataTable } from '@/hooks/useDataTable';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency, formatLots, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export type TradeOutcome = 'Win' | 'Loss' | 'Break-even';

export interface HistoryTradeRow {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  duration: string;
  status: TradeOutcome;
  strategyId: string;
  notes: string;
  closedAt: string;
}

const STRATEGIES = ['AI-Momentum', 'London-Breakout', 'CPI-Fade'];

function computeDuration(startIso: string, endIso?: string): string {
  try {
    const d = intervalToDuration({
      start: new Date(startIso),
      end: endIso ? new Date(endIso) : new Date(),
    });
    if (d.days && d.days > 0) return `${d.days}d ${d.hours ?? 0}h`;
    if (d.hours && d.hours > 0) return `${d.hours}h ${d.minutes ?? 0}m`;
    return `${d.minutes ?? 0}m`;
  } catch {
    return '2h 15m';
  }
}

export function TradeHistoryTable() {
  const rawHistory = useTradingStore((s) => s.tradeHistory);
  const theme = useTradingStore((s) => s.theme);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showEquityChart, setShowEquityChart] = useState(false);

  const historyRows: HistoryTradeRow[] = useMemo(() => {
    return rawHistory.map((item, idx) => {
      const pnl = item.realizedPnl ?? 0;
      const status: TradeOutcome =
        pnl > 1 ? 'Win' : pnl < -1 ? 'Loss' : 'Break-even';
      return {
        id: item.id,
        symbol: item.symbol,
        side: item.side,
        entryPrice: item.entryPrice,
        exitPrice: item.currentPrice,
        quantity: item.volumeLots,
        pnl,
        duration: computeDuration(item.openedAt, item.closedAt),
        status,
        strategyId: STRATEGIES[idx % STRATEGIES.length],
        notes:
          status === 'Win'
            ? 'Target hit cleanly on NY overlap impulse'
            : 'Stopped at invalidation level',
        closedAt: item.closedAt ?? item.openedAt,
      };
    });
  }, [rawHistory]);

  const table = useDataTable<HistoryTradeRow>({
    data: historyRows,
    initialSortKey: 'closedAt',
    initialSortDirection: 'desc',
    initialPageSize: 10,
    filterPredicate: (row, filters) => {
      if (
        filters.symbol &&
        filters.symbol !== 'ALL' &&
        row.symbol !== filters.symbol
      ) {
        return false;
      }
      if (
        filters.outcome &&
        filters.outcome !== 'ALL' &&
        row.status !== filters.outcome
      ) {
        return false;
      }
      if (
        filters.strategy &&
        filters.strategy !== 'ALL' &&
        row.strategyId !== filters.strategy
      ) {
        return false;
      }
      const rowTime = new Date(row.closedAt).getTime();
      if (dateFrom && rowTime < new Date(dateFrom).getTime()) return false;
      if (dateTo && rowTime > new Date(dateTo + 'T23:59:59Z').getTime()) {
        return false;
      }
      return true;
    },
    sortValueGetter: (row, key) => {
      if (key === 'closedAt') return new Date(row.closedAt).getTime();
      if (key === 'pnl') return row.pnl;
      return row.id;
    },
  });

  // Compute statistics over filtered rows
  const stats = useMemo(() => {
    const rows = table.filteredRows;
    const wins = rows.filter((r) => r.pnl > 0);
    const losses = rows.filter((r) => r.pnl < 0);
    const grossProfit = wins.reduce((s, r) => s + r.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((s, r) => s + r.pnl, 0));

    const winRate = rows.length > 0 ? (wins.length / rows.length) * 100 : 0;
    const avgWin = wins.length > 0 ? grossProfit / wins.length : 0;
    const avgLoss = losses.length > 0 ? -(grossLoss / losses.length) : 0;
    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 9.99 : 0;
    const largestWin =
      wins.length > 0 ? Math.max(...wins.map((w) => w.pnl)) : 0;
    const largestLoss =
      losses.length > 0 ? Math.min(...losses.map((l) => l.pnl)) : 0;

    return {
      total: rows.length,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      largestWin,
      largestLoss,
    };
  }, [table.filteredRows]);

  // Cumulative equity curve of filtered trades
  const filteredEquityData = useMemo(() => {
    const chronological = [...table.filteredRows].sort(
      (a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime()
    );
    let running = 50_000;
    return chronological.map((row) => {
      running += row.pnl;
      return {
        label: format(new Date(row.closedAt), 'MMM dd HH:mm'),
        equity: Number(running.toFixed(2)),
        pnl: row.pnl,
      };
    });
  }, [table.filteredRows]);

  const isDark = theme === 'dark';

  return (
    <Card
      noPadding
      title="Trade History & Execution Journal"
      subtitle="Filtered closed trade statistics and cumulative equity curve"
      action={
        <Button
          variant={showEquityChart ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setShowEquityChart((v) => !v)}
          leftIcon={<LineChartIcon className="h-3.5 w-3.5" />}
        >
          {showEquityChart ? 'Hide Equity Curve' : 'Show Equity Curve'}
        </Button>
      }
    >
      {/* Summary Statistics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 px-6 py-4 border-b border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#141414] text-xs">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Total Trades</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Win Rate</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.winRate.toFixed(1)}%
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">
            Avg Win / Loss
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">
              {formatCurrency(stats.avgWin, true)}
            </span>{' '}
            /{' '}
            <span className="text-red-600 dark:text-red-400">
              {formatCurrency(stats.avgLoss)}
            </span>
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">
            Profit Factor
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
            {stats.profitFactor.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">
            Largest Win / Loss
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">
              {formatCurrency(stats.largestWin, true)}
            </span>{' '}
            /{' '}
            <span className="text-red-600 dark:text-red-400">
              {formatCurrency(stats.largestLoss)}
            </span>
          </div>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2.5 px-6 py-3.5 border-b border-slate-200 dark:border-[#2a2a2a]">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400">From</span>
          <input
            type="date"
            aria-label="Filter from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-200"
          />
          <span className="text-slate-500 dark:text-slate-400">To</span>
          <input
            type="date"
            aria-label="Filter to date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-200"
          />
        </div>

        <select
          aria-label="Filter history by symbol"
          value={table.filters.symbol ?? 'ALL'}
          onChange={(e) => table.filter('symbol', e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Symbols</option>
          <option value="XAUUSD">XAUUSD</option>
        </select>

        <select
          aria-label="Filter history by outcome"
          value={table.filters.outcome ?? 'ALL'}
          onChange={(e) => table.filter('outcome', e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Outcomes</option>
          <option value="Win">Win</option>
          <option value="Loss">Loss</option>
          <option value="Break-even">Break-even</option>
        </select>

        <select
          aria-label="Filter history by strategy"
          value={table.filters.strategy ?? 'ALL'}
          onChange={(e) => table.filter('strategy', e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All Strategies</option>
          {STRATEGIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <div className="w-44 ml-auto">
          <Input
            aria-label="Search trade history"
            placeholder="Search ID or notes..."
            value={table.searchQuery}
            onChange={(e) => table.setSearchQuery(e.target.value)}
            className="py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Collapsible Equity Curve of Filtered Trades */}
      {showEquityChart && (
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#2a2a2a]">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filteredEquityData}>
                <defs>
                  <linearGradient id="histEqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFD700" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#FFD700" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke={
                    isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)'
                  }
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke="#64748B"
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748B"
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#1a1a1a' : '#FFFFFF',
                    borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke="#FFD700"
                  strokeWidth={2}
                  fill="url(#histEqGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* History Table */}
      <div className="overflow-x-auto">
        {table.paginatedRows.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No historical trades match the selected filters.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-6">Trade ID</th>
                <th className="py-2.5 px-3">Symbol</th>
                <th className="py-2.5 px-3">Side</th>
                <th className="py-2.5 px-3 text-right">Entry / Exit</th>
                <th className="py-2.5 px-3 text-right">Lots</th>
                <th className="py-2.5 px-3 text-right">P&amp;L</th>
                <th className="py-2.5 px-3 text-right">Duration</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Strategy</th>
                <th className="py-2.5 px-6">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#242424] text-xs">
              {table.paginatedRows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-3 px-6 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.id}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">
                    {row.symbol}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        'font-semibold',
                        row.side === 'BUY'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      )}
                    >
                      {row.side}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    ${formatPrice(row.entryPrice)} → ${formatPrice(row.exitPrice)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatLots(row.quantity)}
                  </td>
                  <td
                    className={cn(
                      'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                      row.pnl >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {formatCurrency(row.pnl, true)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {row.duration}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={cn(
                        'font-medium',
                        row.status === 'Win'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : row.status === 'Loss'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-500'
                      )}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#D97706] dark:text-[#FFD700] whitespace-nowrap">
                    {row.strategyId}
                  </td>
                  <td className="py-3 px-6 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                    {row.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
