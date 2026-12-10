'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play, Sliders, Split } from 'lucide-react';
import {
  runBacktest,
  runParameterGridSearch,
  runWalkForwardAnalysis,
  type BacktestStrategy,
  type GridSearchResultRow,
  type WalkForwardFold,
} from '@/lib/backtestEngine';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency } from '@/lib/format';
import type { Timeframe } from '@/types/trading';
import { cn } from '@/lib/utils';

type OptTab = 'trades' | 'grid-search' | 'walk-forward';

const STRATEGIES: Array<{ id: BacktestStrategy; label: string; ruleSummary: string }> = [
  {
    id: 'ema_crossover',
    label: 'EMA Trend Crossover',
    ruleSummary: 'Enter on Fast EMA crossing Slow EMA with fixed R:R SL/TP stops.',
  },
  {
    id: 'smc_bos_pullback',
    label: 'SMC BOS Continuation',
    ruleSummary: 'Enter Break of Structure displacement aligned with institutional EMA filter.',
  },
  {
    id: 'rsi_mean_reversion',
    label: 'RSI Exhaustion Reversal',
    ruleSummary: 'Fade RSI(14) extremes (<34 / >66) on opposing candle confirmation.',
  },
  {
    id: 'breakout_compression',
    label: '10-Bar Compression Breakout',
    ruleSummary: 'Enter directional expansion breaking 10-bar high/low volatility range.',
  },
];

export function BacktestView() {
  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [symbol, setSymbol] = useState('XAUUSD');
  const [timeframe, setTimeframe] = useState<Timeframe>('1H');
  const [strategy, setStrategy] = useState<BacktestStrategy>('smc_bos_pullback');
  const [startDate, setStartDate] = useState('2026-09-01');
  const [endDate, setEndDate] = useState('2026-12-10');
  const [initialCapital, setInitialCapital] = useState(100000);
  const [riskPerTradePct, setRiskPerTradePct] = useState(1.0);
  const [stopLossPips, setStopLossPips] = useState(120);
  const [takeProfitPips, setTakeProfitPips] = useState(280);
  const [fastPeriod, setFastPeriod] = useState(14);
  const [slowPeriod, setSlowPeriod] = useState(42);
  const [activeTab, setActiveTab] = useState<OptTab>('trades');
  const [gridRows, setGridRows] = useState<GridSearchResultRow[]>([]);
  const [wfFolds, setWfFolds] = useState<WalkForwardFold[]>([]);

  const inputPayload = useMemo(
    () => ({
      symbol,
      timeframe,
      strategy,
      startDate,
      endDate,
      initialCapital,
      riskPerTradePct,
      stopLossPips,
      takeProfitPips,
      fastPeriod,
      slowPeriod,
    }),
    [
      symbol,
      timeframe,
      strategy,
      startDate,
      endDate,
      initialCapital,
      riskPerTradePct,
      stopLossPips,
      takeProfitPips,
      fastPeriod,
      slowPeriod,
    ]
  );

  const result = useMemo(() => runBacktest(inputPayload), [inputPayload]);

  const handleGridSearch = () => {
    setGridRows(runParameterGridSearch(inputPayload));
    setActiveTab('grid-search');
  };

  const handleWalkForward = () => {
    setWfFolds(runWalkForwardAnalysis(inputPayload));
    setActiveTab('walk-forward');
  };

  const applyBestRow = (row: GridSearchResultRow) => {
    setFastPeriod(row.fastPeriod);
    setSlowPeriod(row.slowPeriod);
    setStopLossPips(row.stopLossPips);
    setTakeProfitPips(row.takeProfitPips);
    setActiveTab('trades');
  };

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const axisColor = isDark ? '#94A3B8' : '#475569';
  const activeRule = STRATEGIES.find((s) => s.id === strategy);

  return (
    <div className="space-y-6">
      {/* Strategy Builder & Inputs */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Backtest Simulator, Grid Search &amp; Walk-Forward Lab
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeRule?.ruleSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGridSearch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors"
            >
              <Sliders className="h-3.5 w-3.5 text-[#FFD700]" />
              <span>Optimize Grid Search</span>
            </button>
            <button
              type="button"
              onClick={handleWalkForward}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-1.5 text-xs font-semibold text-[#090B0E] transition-colors"
            >
              <Split className="h-3.5 w-3.5" />
              <span>Walk-Forward Analysis</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Symbol</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="XAUUSD">XAUUSD</option>
              <option value="EURUSD">EURUSD</option>
              <option value="GBPUSD">GBPUSD</option>
              <option value="USDJPY">USDJPY</option>
              <option value="XAGUSD">XAGUSD</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Timeframe</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as Timeframe)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            >
              <option value="15m">15m</option>
              <option value="1H">1H</option>
              <option value="4H">4H</option>
              <option value="1D">1D</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block text-[11px] text-slate-500 mb-1">Strategy Rule Set</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as BacktestStrategy)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-medium text-slate-900 dark:text-slate-100"
            >
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Capital ($)</label>
            <input
              type="number"
              step="5000"
              min="1000"
              value={initialCapital}
              onChange={(e) => setInitialCapital(Math.max(1000, Number(e.target.value) || 10000))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Risk / Trade (%)</label>
            <input
              type="number"
              step="0.25"
              min="0.1"
              max="5"
              value={riskPerTradePct}
              onChange={(e) => setRiskPerTradePct(Math.min(5, Math.max(0.1, Number(e.target.value) || 1)))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Fast EMA Period</label>
            <input
              type="number"
              min="5"
              max="50"
              value={fastPeriod}
              onChange={(e) => setFastPeriod(Math.max(5, Number(e.target.value) || 14))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Slow EMA Period</label>
            <input
              type="number"
              min="15"
              max="200"
              value={slowPeriod}
              onChange={(e) => setSlowPeriod(Math.max(15, Number(e.target.value) || 42))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Stop Loss (pips)</label>
            <input
              type="number"
              step="10"
              min="20"
              value={stopLossPips}
              onChange={(e) => setStopLossPips(Math.max(20, Number(e.target.value) || 120))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Take Profit (pips)</label>
            <input
              type="number"
              step="10"
              min="40"
              value={takeProfitPips}
              onChange={(e) => setTakeProfitPips(Math.max(40, Number(e.target.value) || 280))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </section>

      {/* Performance KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 font-mono tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Total Return</div>
          <div className={cn('mt-1 text-sm font-semibold', result.totalReturnPct >= 0 ? 'text-emerald-500' : 'text-red-500')}>
            {result.totalReturnPct >= 0 ? '+' : ''}
            {result.totalReturnPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Final Equity</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatCurrency(result.finalEquity)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Win Rate</div>
          <div className="mt-1 text-sm font-semibold text-[#D97706] dark:text-[#FFD700]">
            {result.winRatePct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Profit Factor</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {result.profitFactor.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Max Drawdown</div>
          <div className="mt-1 text-sm font-semibold text-red-500">
            -{result.maxDrawdownPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Sharpe Ratio</div>
          <div className="mt-1 text-sm font-semibold text-emerald-500">
            {result.sharpeRatio.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Total Trades</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {result.totalTrades} ({result.winningTrades}W / {result.losingTrades}L)
          </div>
        </div>
      </div>

      {/* Equity Curve Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Backtest Equity Curve vs. Buy &amp; Hold Benchmark
            </h2>
            <p className="text-slate-500 dark:text-slate-400">
              Expectancy: {formatCurrency(result.expectancyUsd, true)} per trade · Avg Win {formatCurrency(result.avgWinUsd)} · Avg Loss -{formatCurrency(result.avgLossUsd)}
            </p>
          </div>
        </div>

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={result.equityCurve} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="btEqFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFD700" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#FFD700" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" stroke={axisColor} tick={{ fontSize: 10 }} minTickGap={28} />
              <YAxis
                stroke={axisColor}
                tick={{ fontSize: 10 }}
                tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                domain={['auto', 'auto']}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#14171F' : '#FFFFFF',
                  borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Area type="monotone" dataKey="equity" stroke="#FFD700" strokeWidth={2.2} fill="url(#btEqFill)" name="Strategy Equity" />
              <Line type="monotone" dataKey="benchmark" stroke="#64748B" strokeWidth={1.4} dot={false} strokeDasharray="4 4" name="Buy & Hold" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Bottom Tabs: Trade List | Grid Search Optimization | Walk-Forward Analysis */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430]">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#0D1016] p-1 border border-slate-200 dark:border-[#1E2430]">
            {(
              [
                { id: 'trades', label: `Trade List (${result.trades.length})` },
                { id: 'grid-search', label: 'Grid Search Optimization' },
                { id: 'walk-forward', label: 'Walk-Forward Analysis' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'grid-search' && gridRows.length === 0) handleGridSearch();
                  else if (tab.id === 'walk-forward' && wfFolds.length === 0) handleWalkForward();
                  else setActiveTab(tab.id);
                }}
                className={cn(
                  'px-3 py-1 rounded text-xs font-medium transition-colors',
                  activeTab === tab.id
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'trades' && (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 dark:bg-[#0D1016] border-b border-slate-200 dark:border-[#1E2430] text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-3">Side</th>
                  <th className="py-2.5 px-3">Entry Time</th>
                  <th className="py-2.5 px-3">Exit Time</th>
                  <th className="py-2.5 px-3 text-right">Entry</th>
                  <th className="py-2.5 px-3 text-right">Exit</th>
                  <th className="py-2.5 px-3 text-right">Lots</th>
                  <th className="py-2.5 px-3 text-right">R</th>
                  <th className="py-2.5 px-4 text-right">P&amp;L ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430] font-mono tabular-nums">
                {result.trades.slice(0, 60).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-[#141820]">
                    <td className="py-2 px-4 text-slate-500">{t.id}</td>
                    <td className={cn('py-2 px-3 font-semibold', t.side === 'BUY' ? 'text-emerald-500' : 'text-red-500')}>
                      {t.side}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{t.entryTime}</td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{t.exitTime}</td>
                    <td className="py-2 px-3 text-right">{t.entryPrice}</td>
                    <td className="py-2 px-3 text-right">{t.exitPrice}</td>
                    <td className="py-2 px-3 text-right">{t.lots.toFixed(2)}</td>
                    <td className={cn('py-2 px-3 text-right', t.rMultiple >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                      {t.rMultiple >= 0 ? '+' : ''}
                      {t.rMultiple}R
                    </td>
                    <td className={cn('py-2 px-4 text-right font-semibold', t.pnlUsd >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                      {formatCurrency(t.pnlUsd, true)} ({t.exitReason})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'grid-search' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0D1016] border-b border-slate-200 dark:border-[#1E2430] text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-3">Fast / Slow EMA</th>
                  <th className="py-2.5 px-3">SL / TP (pips)</th>
                  <th className="py-2.5 px-3 text-right">Return</th>
                  <th className="py-2.5 px-3 text-right">Win Rate</th>
                  <th className="py-2.5 px-3 text-right">Profit Factor</th>
                  <th className="py-2.5 px-3 text-right">Max DD</th>
                  <th className="py-2.5 px-3 text-right">Sharpe</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430] font-mono tabular-nums">
                {gridRows.map((row) => (
                  <tr key={row.rank} className="hover:bg-slate-50 dark:hover:bg-[#141820]">
                    <td className="py-2.5 px-4 font-semibold text-[#D97706] dark:text-[#FFD700]">#{row.rank}</td>
                    <td className="py-2.5 px-3">
                      {row.fastPeriod} / {row.slowPeriod}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.stopLossPips} / {row.takeProfitPips}
                    </td>
                    <td className={cn('py-2.5 px-3 text-right font-semibold', row.totalReturnPct >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                      {row.totalReturnPct >= 0 ? '+' : ''}
                      {row.totalReturnPct}%
                    </td>
                    <td className="py-2.5 px-3 text-right">{row.winRatePct}%</td>
                    <td className="py-2.5 px-3 text-right">{row.profitFactor}</td>
                    <td className="py-2.5 px-3 text-right text-red-500">-{row.maxDrawdownPct}%</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{row.sharpeRatio}</td>
                    <td className="py-2.5 px-4 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => applyBestRow(row)}
                        className="inline-flex items-center gap-1 rounded bg-[#FFD700] hover:bg-[#FFC400] px-2.5 py-1 text-[11px] font-semibold text-[#090B0E]"
                      >
                        <Play className="h-3 w-3" />
                        <span>Apply</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'walk-forward' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0D1016] border-b border-slate-200 dark:border-[#1E2430] text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Fold</th>
                  <th className="py-2.5 px-3">In-Sample Window</th>
                  <th className="py-2.5 px-3">Out-of-Sample Window</th>
                  <th className="py-2.5 px-3">Optimal SL / TP</th>
                  <th className="py-2.5 px-3 text-right">IS Return</th>
                  <th className="py-2.5 px-3 text-right">OOS Return</th>
                  <th className="py-2.5 px-3 text-right">OOS WR</th>
                  <th className="py-2.5 px-3 text-right">OOS Sharpe</th>
                  <th className="py-2.5 px-4 text-right">WFE Stability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430] font-mono tabular-nums">
                {wfFolds.map((f) => (
                  <tr key={f.fold} className="hover:bg-slate-50 dark:hover:bg-[#141820]">
                    <td className="py-2.5 px-4 font-semibold text-[#D97706] dark:text-[#FFD700]">Fold {f.fold}</td>
                    <td className="py-2.5 px-3">{f.inSampleWindow}</td>
                    <td className="py-2.5 px-3">{f.outOfSampleWindow}</td>
                    <td className="py-2.5 px-3">
                      {f.bestStopLossPips} / {f.bestTakeProfitPips}
                    </td>
                    <td className="py-2.5 px-3 text-right">{f.inSampleReturnPct}%</td>
                    <td className={cn('py-2.5 px-3 text-right font-semibold', f.outOfSampleReturnPct >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                      {f.outOfSampleReturnPct >= 0 ? '+' : ''}
                      {f.outOfSampleReturnPct}%
                    </td>
                    <td className="py-2.5 px-3 text-right">{f.outOfSampleWinRatePct}%</td>
                    <td className="py-2.5 px-3 text-right">{f.outOfSampleSharpe}</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-emerald-500">{f.efficiencyPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
