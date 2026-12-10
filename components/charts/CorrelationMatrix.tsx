'use client';

import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { calculatePearsonCorrelation } from '@/lib/indicators';
import { cn } from '@/lib/utils';

type MatrixScope = 'Symbols' | 'Timeframes' | 'Indicators';

interface SeriesDataset {
  label: string;
  values: number[];
}

function makeSeries(length: number, fn: (i: number) => number): number[] {
  return Array.from({ length }, (_, i) => Number(fn(i).toFixed(3)));
}

const DATASETS: Record<MatrixScope, SeriesDataset[]> = {
  Symbols: [
    {
      label: 'XAUUSD',
      values: makeSeries(32, (i) => Math.sin(i * 0.45) * 1.4 + Math.cos(i * 0.2) * 0.5),
    },
    {
      label: 'EURUSD',
      values: makeSeries(32, (i) => Math.sin(i * 0.45) * 1.1 + Math.sin(i * 0.9) * 0.35),
    },
    {
      label: 'BTCUSD',
      values: makeSeries(32, (i) => Math.sin(i * 0.45 + 0.4) * 1.8 + Math.cos(i * 0.7) * 0.9),
    },
    {
      label: 'XAGUSD',
      values: makeSeries(32, (i) => Math.sin(i * 0.45) * 1.35 + Math.cos(i * 0.22) * 0.45),
    },
    {
      label: 'DXY',
      values: makeSeries(32, (i) => -Math.sin(i * 0.45) * 1.25 - Math.cos(i * 0.25) * 0.3),
    },
  ],
  Timeframes: [
    {
      label: '15m',
      values: makeSeries(32, (i) => Math.sin(i * 0.55) * 1.2 + Math.cos(i * 1.1) * 0.6),
    },
    {
      label: '1H',
      values: makeSeries(32, (i) => Math.sin(i * 0.52) * 1.3 + Math.cos(i * 0.4) * 0.35),
    },
    {
      label: '4H',
      values: makeSeries(32, (i) => Math.sin(i * 0.48) * 1.4 + Math.cos(i * 0.25) * 0.25),
    },
    {
      label: '1D',
      values: makeSeries(32, (i) => Math.sin(i * 0.42) * 1.5 - Math.cos(i * 0.9) * 0.2),
    },
  ],
  Indicators: [
    {
      label: 'RSI(14)',
      values: makeSeries(32, (i) => 50 + Math.sin(i * 0.4) * 20),
    },
    {
      label: 'MACD',
      values: makeSeries(32, (i) => Math.sin(i * 0.4 - 0.15) * 4.5),
    },
    {
      label: 'EMA20 Slope',
      values: makeSeries(32, (i) => Math.sin(i * 0.4 + 0.1) * 2.2),
    },
    {
      label: 'ATR(14)',
      values: makeSeries(32, (i) => 8 + Math.cos(i * 0.55) * 3.1),
    },
  ],
};

function corrCellStyle(r: number): string {
  if (r >= 0.7) return 'bg-emerald-500/80 text-white';
  if (r >= 0.35) return 'bg-emerald-500/40 text-emerald-950 dark:text-emerald-100';
  if (r > -0.35) return 'bg-slate-100 dark:bg-[#171B23] text-slate-700 dark:text-slate-300';
  if (r > -0.7) return 'bg-red-500/40 text-red-950 dark:text-red-100';
  return 'bg-red-500/80 text-white';
}

export function CorrelationMatrix() {
  const [scope, setScope] = useState<MatrixScope>('Symbols');
  const [selectedPair, setSelectedPair] = useState<{
    x: SeriesDataset;
    y: SeriesDataset;
    r: number;
  } | null>(null);

  const items = DATASETS[scope];

  const matrix = useMemo(() => {
    return items.map((row) =>
      items.map((col) => calculatePearsonCorrelation(row.values, col.values))
    );
  }, [items]);

  // Scatter geometry for selected cell
  const scatterGeometry = useMemo(() => {
    if (!selectedPair) return null;
    const xs = selectedPair.x.values;
    const ys = selectedPair.y.values;
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(0.001, maxX - minX);
    const spanY = Math.max(0.001, maxY - minY);

    const pts = xs.map((x, idx) => ({
      cx: 28 + ((x - minX) / spanX) * 290,
      cy: 165 - ((ys[idx] - minY) / spanY) * 140,
      rawX: x,
      rawY: ys[idx],
    }));

    return { pts, r2: Number((selectedPair.r * selectedPair.r).toFixed(2)) };
  }, [selectedPair]);

  return (
    <>
      <Card
        title="Cross-Asset & Indicator Correlation Matrix"
        subtitle="Click any matrix cell to inspect paired scatter regression (-1.00 to +1.00)"
        action={
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(['Symbols', 'Timeframes', 'Indicators'] as MatrixScope[]).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setScope(tab)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                    scope === tab
                      ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  )}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="p-2 text-left text-slate-500 dark:text-slate-400 font-medium">
                  Series
                </th>
                {items.map((col) => (
                  <th
                    key={col.label}
                    className="p-2 text-center font-mono font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row, rIdx) => (
                <tr key={row.label}>
                  <td className="p-2 font-mono font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {row.label}
                  </td>
                  {items.map((col, cIdx) => {
                    const r = matrix[rIdx][cIdx];
                    return (
                      <td key={col.label} className="p-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPair({ x: row, y: col, r })
                          }
                          aria-label={`Inspect correlation between ${row.label} and ${col.label}: ${r}`}
                          className={cn(
                            'w-full rounded-md py-2.5 px-2 font-mono font-semibold tabular-nums transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
                            corrCellStyle(r)
                          )}
                        >
                          {r >= 0 ? `+${r.toFixed(2)}` : r.toFixed(2)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Pearson correlation computed across 32 rolling observations</span>
          <div className="flex items-center gap-2">
            <span className="text-red-500 font-mono">-1.00</span>
            <span className="h-2 w-24 rounded-full bg-gradient-to-r from-red-500 via-slate-400 to-emerald-500" />
            <span className="text-emerald-500 font-mono">+1.00</span>
          </div>
        </div>
      </Card>

      <Modal
        open={selectedPair !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPair(null);
        }}
        size="md"
        title={
          selectedPair
            ? `Scatter Plot · ${selectedPair.x.label} vs ${selectedPair.y.label}`
            : 'Scatter Plot'
        }
        description={
          selectedPair && scatterGeometry
            ? `Pearson r = ${selectedPair.r.toFixed(2)} · R² = ${scatterGeometry.r2.toFixed(2)} (32 samples)`
            : undefined
        }
      >
        {selectedPair && scatterGeometry && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#12161E] p-3">
              <svg
                viewBox="0 0 340 190"
                className="w-full h-56"
                role="img"
                aria-label={`Scatter plot of ${selectedPair.x.label} versus ${selectedPair.y.label}`}
              >
                <line
                  x1={24}
                  y1={168}
                  x2={324}
                  y2={168}
                  stroke="#475569"
                  strokeWidth={1}
                />
                <line
                  x1={24}
                  y1={20}
                  x2={24}
                  y2={168}
                  stroke="#475569"
                  strokeWidth={1}
                />
                {scatterGeometry.pts.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.cx}
                    cy={pt.cy}
                    r={4}
                    fill={
                      selectedPair.r >= 0
                        ? 'rgba(16, 185, 129, 0.85)'
                        : 'rgba(239, 68, 68, 0.85)'
                    }
                    stroke="#090B0E"
                    strokeWidth={0.8}
                  >
                    <title>
                      {selectedPair.x.label}: {pt.rawX} | {selectedPair.y.label}:{' '}
                      {pt.rawY}
                    </title>
                  </circle>
                ))}
                <text
                  x={174}
                  y={184}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {selectedPair.x.label}
                </text>
                <text
                  x={12}
                  y={95}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="monospace"
                  transform="rotate(-90 12 95)"
                >
                  {selectedPair.y.label}
                </text>
              </svg>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
