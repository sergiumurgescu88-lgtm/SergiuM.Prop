'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EQUITY_CURVE_DATA } from '@/lib/market-engine';
import { formatCurrency } from '@/lib/format';
import { useTradingStore } from '@/hooks/useTradingStore';

export function PerformanceAnalytics() {
  const theme = useTradingStore((s) => s.theme);
  const tradeHistory = useTradingStore((s) => s.tradeHistory);

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const axisColor = isDark ? '#64748B' : '#475569';

  const realizedSum = tradeHistory.reduce(
    (sum, item) => sum + (item.realizedPnl ?? 0),
    0
  );
  const wins = tradeHistory.filter((t) => (t.realizedPnl ?? 0) > 0).length;
  const winRate =
    tradeHistory.length > 0 ? Math.round((wins / tradeHistory.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Attribution Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Closed Realized P&amp;L
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatCurrency(realizedSum, true)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Win Rate ({tradeHistory.length} trades)
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {winRate}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Profit Factor
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
            2.41
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Max Intraday Drawdown
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            -1.48%
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="flex items-center justify-between pb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Equity Curve vs Spot Benchmark
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                14-day cumulative USD equity performance
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#FFD700]" />
                Desk Equity
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-slate-500" />
                Spot Index
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={EQUITY_CURVE_DATA}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="goldEquityGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFD700" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#FFD700" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={axisColor}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisColor}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  domain={['dataMin - 1500', 'dataMax + 1500']}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#12161E' : '#FFFFFF',
                    borderColor: isDark ? '#242B38' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="benchmark"
                  stroke="#64748B"
                  strokeWidth={1.5}
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke="#FFD700"
                  strokeWidth={2}
                  fill="url(#goldEquityGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4">
          <div className="pb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily Net P&amp;L
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Session realized variance (USD)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={EQUITY_CURVE_DATA}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={axisColor}
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisColor}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#12161E' : '#FFFFFF',
                    borderColor: isDark ? '#242B38' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="dailyPnl" radius={[4, 4, 0, 0]}>
                  {EQUITY_CURVE_DATA.map((entry) => (
                    <Cell
                      key={entry.date}
                      fill={entry.dailyPnl >= 0 ? '#10B981' : '#EF4444'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
