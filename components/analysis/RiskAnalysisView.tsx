'use client';

import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { runMonteCarloSimulation } from '@/lib/backtestEngine';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

export function RiskAnalysisView() {
  const account = useAccountSummary();
  const quote = useTradingStore((s) => s.quote);
  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [symbol, setSymbol] = useState('XAUUSD');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [entryPrice, setEntryPrice] = useState(quote.mid || 3705.0);
  const [stopLoss, setStopLoss] = useState(3692.0);
  const [takeProfit, setTakeProfit] = useState(3732.0);
  const [lotSize, setLotSize] = useState(0.8);
  const [accountBalance, setAccountBalance] = useState(Math.round(account.balance));
  const [accountEquity, setAccountEquity] = useState(Math.round(account.equity));
  const [winRatePct, setWinRatePct] = useState(54);
  const [numTrades, setNumTrades] = useState(100);
  const [seedNonce, setSeedNonce] = useState(1);

  const sim = useMemo(
    () =>
      runMonteCarloSimulation({
        symbol,
        side,
        entryPrice,
        stopLoss,
        takeProfit,
        lotSize,
        accountBalance,
        accountEquity,
        winRatePct,
        numTrades,
        simulations: 1000,
        seedNonce,
      }),
    [
      symbol,
      side,
      entryPrice,
      stopLoss,
      takeProfit,
      lotSize,
      accountBalance,
      accountEquity,
      winRatePct,
      numTrades,
      seedNonce,
    ]
  );

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const axisColor = isDark ? '#94A3B8' : '#475569';

  const handleSymbolChange = (nextSym: string) => {
    setSymbol(nextSym);
    if (nextSym === 'XAUUSD') {
      setEntryPrice(3705.0);
      setStopLoss(3692.0);
      setTakeProfit(3732.0);
    } else if (nextSym === 'EURUSD') {
      setEntryPrice(1.0542);
      setStopLoss(1.0502);
      setTakeProfit(1.0632);
    } else if (nextSym === 'GBPUSD') {
      setEntryPrice(1.2748);
      setStopLoss(1.2700);
      setTakeProfit(1.2856);
    } else if (nextSym === 'USDJPY') {
      setEntryPrice(151.84);
      setStopLoss(151.24);
      setTakeProfit(153.20);
    } else {
      setEntryPrice(31.64);
      setStopLoss(31.14);
      setTakeProfit(32.74);
    }
  };

  return (
    <div className="space-y-6">
      {/* Parameter Input Card */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Quantitative Risk &amp; Monte Carlo Simulator (1,000 Trades)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Validate exact dollar risk, breakeven win rate, FTMO drawdown breach odds, and 1,000-path equity distribution
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSeedNonce((n) => n + 1)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-2 text-xs font-semibold text-[#090B0E] transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Re-Run 1,000 Simulations</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Symbol</label>
            <select
              value={symbol}
              onChange={(e) => handleSymbolChange(e.target.value)}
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
            <label className="block text-[11px] text-slate-500 mb-1">Direction</label>
            <select
              value={side}
              onChange={(e) => setSide(e.target.value as 'BUY' | 'SELL')}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="BUY">BUY / LONG</option>
              <option value="SELL">SELL / SHORT</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Entry Price</label>
            <input
              type="number"
              step="0.01"
              value={entryPrice}
              onChange={(e) => setEntryPrice(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Stop Loss</label>
            <input
              type="number"
              step="0.01"
              value={stopLoss}
              onChange={(e) => setStopLoss(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Take Profit</label>
            <input
              type="number"
              step="0.01"
              value={takeProfit}
              onChange={(e) => setTakeProfit(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Lot Size</label>
            <input
              type="number"
              step="0.05"
              min="0.01"
              value={lotSize}
              onChange={(e) => setLotSize(Math.max(0.01, Number(e.target.value) || 0.1))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Win Rate (%)</label>
            <input
              type="number"
              min="5"
              max="95"
              value={winRatePct}
              onChange={(e) => setWinRatePct(Math.min(95, Math.max(5, Number(e.target.value) || 50)))}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Account Equity ($)</label>
            <input
              type="number"
              step="500"
              min="1000"
              value={accountEquity}
              onChange={(e) => {
                const v = Math.max(1000, Number(e.target.value) || 10000);
                setAccountEquity(v);
                setAccountBalance(v);
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2.5 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            {sim.riskPct <= 1.0 ? (
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            )}
            <span>
              {sim.riskPct <= 1.0
                ? 'FTMO Per-Trade Discipline Compliant (≤ 1.00% risk)'
                : `Elevated Risk (${sim.riskPct}% > 1.00% target). Consider scaling lot size down.`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span>Simulation Trades:</span>
            <select
              value={numTrades}
              onChange={(e) => setNumTrades(Number(e.target.value))}
              className="rounded border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100"
            >
              <option value={50}>50 Trades</option>
              <option value={100}>100 Trades</option>
              <option value={150}>150 Trades</option>
              <option value={200}>200 Trades</option>
            </select>
          </div>
        </div>
      </section>

      {/* Core Output Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3 font-mono tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Risk ($)</div>
          <div className="mt-1 text-sm font-semibold text-red-500">
            {formatCurrency(sim.riskAmountUsd)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Risk (% Account)</div>
          <div className={cn('mt-1 text-sm font-semibold', sim.riskPct > 1.5 ? 'text-red-500' : 'text-slate-900 dark:text-slate-100')}>
            {sim.riskPct.toFixed(2)}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">R:R Ratio</div>
          <div className="mt-1 text-sm font-semibold text-[#D97706] dark:text-[#FFD700]">
            1 : {sim.riskRewardRatio.toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Breakeven WR</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {sim.breakevenWinRatePct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Prob. of Profit</div>
          <div className="mt-1 text-sm font-semibold text-emerald-500">
            {sim.probabilityOfProfitPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Prob. of Loss</div>
          <div className="mt-1 text-sm font-semibold text-red-400">
            {sim.probabilityOfLossPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">Median Final</div>
          <div className="mt-1 text-sm font-semibold text-[#D97706] dark:text-[#FFD700]">
            {formatCurrency(sim.medianFinalEquity)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-3">
          <div className="font-sans text-[11px] text-slate-500">10% DD Breach</div>
          <div className="mt-1 text-sm font-semibold text-red-500">
            {sim.probTotal10PctBreachPct}%
          </div>
        </div>
      </div>

      {/* Charts: Equity Cone + Risk/Reward + Drawdown Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Monte Carlo Equity Curve Simulation (1,000 Paths)
              </h2>
              <p className="text-slate-500 dark:text-slate-400">
                P10, P50 (Median), and P90 bands across {sim.numTrades} sequential trades
              </p>
            </div>
            <span className="font-mono text-slate-500 tabular-nums">
              P90: {formatCurrency(sim.p90FinalEquity)}
            </span>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.equityPaths} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="trade" stroke={axisColor} tick={{ fontSize: 11 }} />
                <YAxis
                  stroke={axisColor}
                  tick={{ fontSize: 11 }}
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
                <ReferenceLine y={accountEquity} stroke="#64748B" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="p90" stroke="none" fill="rgba(16, 185, 129, 0.12)" name="P90" />
                <Line type="monotone" dataKey="sample1" stroke="rgba(148,163,184,0.38)" strokeWidth={1} dot={false} name="Path A" />
                <Line type="monotone" dataKey="sample2" stroke="rgba(148,163,184,0.28)" strokeWidth={1} dot={false} name="Path B" />
                <Line type="monotone" dataKey="p10" stroke="#EF4444" strokeWidth={1.5} dot={false} name="P10 Floor" />
                <Line type="monotone" dataKey="p50" stroke="#FFD700" strokeWidth={2.5} dot={false} name="Median (P50)" />
                <Line type="monotone" dataKey="p90" stroke="#10B981" strokeWidth={1.75} dot={false} name="P90 Ceiling" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="xl:col-span-5 space-y-6">
          {/* Risk / Reward Payoff Chart */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Trade Payoff &amp; Expectancy Profile
            </h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sim.riskRewardComparison} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke={axisColor} tick={{ fontSize: 10 }} />
                  <YAxis stroke={axisColor} tick={{ fontSize: 10 }} tickFormatter={(v: number) => `$${v}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#14171F' : '#FFFFFF',
                      borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine y={0} stroke={axisColor} />
                  <Bar dataKey="amountUsd" name="USD Impact" radius={[4, 4, 0, 0]}>
                    {sim.riskRewardComparison.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={
                          entry.kind === 'risk'
                            ? '#EF4444'
                            : entry.kind === 'reward'
                            ? '#10B981'
                            : '#FFD700'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Drawdown Distribution */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Max Drawdown Distribution
              </h2>
              <span className="font-mono text-slate-500">P95 Max DD: {sim.p95MaxDrawdownPct}%</span>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sim.drawdownDistribution} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bucket" stroke={axisColor} tick={{ fontSize: 10 }} />
                  <YAxis stroke={axisColor} tick={{ fontSize: 10 }} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#14171F' : '#FFFFFF',
                      borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="pct" name="% of Runs" radius={[4, 4, 0, 0]}>
                    {sim.drawdownDistribution.map((b) => (
                      <Cell key={b.bucket} fill={b.severe ? '#EF4444' : '#38BDF8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
