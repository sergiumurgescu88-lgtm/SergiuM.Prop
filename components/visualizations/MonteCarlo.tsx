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
import { RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency } from '@/lib/format';

interface ConfidencePoint {
  trade: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  band95: [number, number];
  band50: [number, number];
  sampleA: number;
  sampleB: number;
}

const STARTING_EQUITY = 100_000;
const SIM_COUNT = 1_000;

export function MonteCarlo() {
  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [winRatePct, setWinRatePct] = useState(56);
  const [avgWinR, setAvgWinR] = useState(1.8);
  const [avgLossR, setAvgLossR] = useState(1.0);
  const [riskPerTradePct, setRiskPerTradePct] = useState(1.0);
  const [numTrades, setNumTrades] = useState(80);
  const [targetPct, setTargetPct] = useState(10);
  const [seedNonce, setSeedNonce] = useState(1);

  const simulation = useMemo(() => {
    const winProb = Math.min(0.95, Math.max(0.05, winRatePct / 100));
    const riskFrac = Math.min(0.05, Math.max(0.001, riskPerTradePct / 100));
    const steps = Math.min(200, Math.max(10, Math.round(numTrades)));
    const targetEquity = STARTING_EQUITY * (1 + targetPct / 100);
    const maxDrawdownFloor = STARTING_EQUITY * 0.9; // 10% FTMO max loss

    // Deterministic PRNG seeded by nonce + inputs so re-run updates smoothly
    let s =
      (seedNonce * 2654435761 +
        Math.round(winRatePct * 10) +
        steps * 31) >>>
      0;
    const nextRand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const matrix: Float64Array[] = Array.from(
      { length: steps + 1 },
      () => new Float64Array(SIM_COUNT)
    );
    matrix[0].fill(STARTING_EQUITY);

    let targetHitCount = 0;
    let breachCount = 0;
    const finals = new Float64Array(SIM_COUNT);

    for (let sim = 0; sim < SIM_COUNT; sim++) {
      let eq = STARTING_EQUITY;
      let hitTarget = false;
      let breached = false;

      for (let t = 1; t <= steps; t++) {
        const isWin = nextRand() < winProb;
        const rMult = isWin ? avgWinR : -avgLossR;
        eq = Math.max(10_000, eq * (1 + riskFrac * rMult));
        matrix[t][sim] = eq;

        if (eq >= targetEquity) hitTarget = true;
        if (eq <= maxDrawdownFloor) breached = true;
      }

      if (hitTarget) targetHitCount += 1;
      if (breached) breachCount += 1;
      finals[sim] = eq;
    }

    const chartPoints: ConfidencePoint[] = [];
    for (let t = 0; t <= steps; t++) {
      const sorted = Array.from(matrix[t]).sort((a, b) => a - b);
      const p5 = Math.round(sorted[Math.floor(SIM_COUNT * 0.05)]);
      const p25 = Math.round(sorted[Math.floor(SIM_COUNT * 0.25)]);
      const p50 = Math.round(sorted[Math.floor(SIM_COUNT * 0.5)]);
      const p75 = Math.round(sorted[Math.floor(SIM_COUNT * 0.75)]);
      const p95 = Math.round(sorted[Math.floor(SIM_COUNT * 0.95)]);

      chartPoints.push({
        trade: t,
        p5,
        p25,
        p50,
        p75,
        p95,
        band95: [p5, p95],
        band50: [p25, p75],
        sampleA: Math.round(matrix[t][0]),
        sampleB: Math.round(matrix[t][1]),
      });
    }

    const sortedFinals = Array.from(finals).sort((a, b) => a - b);
    const medianFinal = sortedFinals[Math.floor(SIM_COUNT * 0.5)];
    const p90Final = sortedFinals[Math.floor(SIM_COUNT * 0.9)];
    const p5Final = sortedFinals[Math.floor(SIM_COUNT * 0.05)];

    // Terminal outcome histogram buckets
    const bucketEdges = [85, 95, 100, 105, 110, 115, 120, 130];
    const distBins = bucketEdges.map((kFloor, idx) => {
      const kCeil = bucketEdges[idx + 1] ?? 999;
      const count = sortedFinals.filter(
        (v) => v >= kFloor * 1000 && v < kCeil * 1000
      ).length;
      return {
        label: idx === bucketEdges.length - 1 ? `$${kFloor}k+` : `$${kFloor}k`,
        count,
        profitable: kFloor >= 100,
      };
    });

    return {
      chartPoints,
      distBins,
      targetProbability: Number(((targetHitCount / SIM_COUNT) * 100).toFixed(1)),
      breachProbability: Number(((breachCount / SIM_COUNT) * 100).toFixed(1)),
      medianFinal,
      p90Final,
      p5Final,
      targetEquity,
    };
  }, [
    winRatePct,
    avgWinR,
    avgLossR,
    riskPerTradePct,
    numTrades,
    targetPct,
    seedNonce,
  ]);

  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const axisColor = isDark ? '#94A3B8' : '#475569';

  return (
    <Card
      title="Monte Carlo Risk Engine (1,000 Simulations)"
      subtitle="Projected equity cones (50% / 90% / 95% confidence bands) and FTMO target hit probability"
      action={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSeedNonce((n) => n + 1)}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Re-Run 1,000 Paths
        </Button>
      }
    >
      {/* Parameter Controls */}
      <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Input
          label="Win Rate (%)"
          type="number"
          step="1"
          min="5"
          max="95"
          value={winRatePct.toString()}
          onChange={(e) => setWinRatePct(Number(e.target.value) || 50)}
        />
        <Input
          label="Avg Win (R)"
          type="number"
          step="0.1"
          min="0.2"
          value={avgWinR.toString()}
          onChange={(e) => setAvgWinR(Number(e.target.value) || 1.5)}
        />
        <Input
          label="Avg Loss (R)"
          type="number"
          step="0.1"
          min="0.2"
          value={avgLossR.toString()}
          onChange={(e) => setAvgLossR(Number(e.target.value) || 1.0)}
        />
        <Input
          label="Risk / Trade (%)"
          type="number"
          step="0.1"
          min="0.1"
          max="5"
          value={riskPerTradePct.toString()}
          onChange={(e) => setRiskPerTradePct(Number(e.target.value) || 1.0)}
        />
        <Input
          label="Trades Horizon"
          type="number"
          step="5"
          min="10"
          max="200"
          value={numTrades.toString()}
          onChange={(e) => setNumTrades(Number(e.target.value) || 80)}
        />
        <Input
          label="Target Profit (%)"
          type="number"
          step="1"
          min="1"
          max="50"
          value={targetPct.toString()}
          onChange={(e) => setTargetPct(Number(e.target.value) || 10)}
        />
      </div>

      {/* Simulation Outcome Strip */}
      <div className="mb-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono tabular-nums">
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Target Hit Prob.</div>
          <div className="mt-0.5 text-sm font-semibold text-emerald-500">
            {simulation.targetProbability}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">10% DD Breach Risk</div>
          <div className="mt-0.5 text-sm font-semibold text-red-500">
            {simulation.breachProbability}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Median Outcome</div>
          <div className="mt-0.5 text-sm font-semibold text-[#D97706] dark:text-[#FFD700]">
            {formatCurrency(simulation.medianFinal)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">90th Percentile</div>
          <div className="mt-0.5 text-sm font-semibold text-emerald-500">
            {formatCurrency(simulation.p90Final)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">5th Percentile</div>
          <div className="mt-0.5 text-sm font-semibold text-red-400">
            {formatCurrency(simulation.p5Final)}
          </div>
        </div>
      </div>

      {/* Equity Cone + Terminal Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={simulation.chartPoints}
              margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="trade"
                stroke={axisColor}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                stroke={axisColor}
                tick={{ fontSize: 11 }}
                tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                domain={['auto', 'auto']}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as ConfidencePoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#14171F] p-2.5 shadow-xl text-xs space-y-1 font-mono tabular-nums">
                      <div className="font-sans font-semibold text-slate-900 dark:text-slate-100">
                        Trade #{pt.trade}
                      </div>
                      <div className="text-emerald-500">95th Pct: {formatCurrency(pt.p95)}</div>
                      <div className="text-[#D97706] dark:text-[#FFD700]">Median: {formatCurrency(pt.p50)}</div>
                      <div className="text-red-400">5th Pct: {formatCurrency(pt.p5)}</div>
                    </div>
                  );
                }}
              />
              <ReferenceLine
                y={simulation.targetEquity}
                stroke="#10B981"
                strokeDasharray="5 4"
              />
              <Area
                type="monotone"
                dataKey="band95"
                stroke="none"
                fill="rgba(255, 215, 0, 0.12)"
              />
              <Area
                type="monotone"
                dataKey="band50"
                stroke="none"
                fill="rgba(16, 185, 129, 0.20)"
              />
              <Line
                type="monotone"
                dataKey="sampleA"
                stroke="rgba(148, 163, 184, 0.45)"
                strokeWidth={1}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="sampleB"
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth={1}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="p50"
                stroke="#FFD700"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="xl:col-span-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={simulation.distBins}
              margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                stroke={axisColor}
                tick={{ fontSize: 10 }}
              />
              <YAxis stroke={axisColor} tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#14171F' : '#FFFFFF',
                  borderColor: isDark ? '#2a2a2a' : '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Simulations" radius={[4, 4, 0, 0]}>
                {simulation.distBins.map((b) => (
                  <Cell
                    key={b.label}
                    fill={b.profitable ? '#10B981' : '#EF4444'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}
