'use client';

import { memo, useMemo, useRef, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

type Horizon = 'Daily' | 'Weekly' | 'Monthly';

interface EquityDataPoint {
  label: string;
  equity: number;
  pnl: number;
  drawdownPct: number;
  drawdownBand: number;
  tradeNote?: string;
}

const BASE_CAPITAL = 100_000;
const G4_TARGET_8_PCT = 108_000;

const DAILY_30_DATA: EquityDataPoint[] = [
  { label: 'D01', equity: 100000, pnl: 0, drawdownPct: 0, drawdownBand: 100000 },
  { label: 'D03', equity: 100420, pnl: 420, drawdownPct: 0, drawdownBand: 100420 },
  { label: 'D05', equity: 100180, pnl: -240, drawdownPct: 0.48, drawdownBand: 100420 },
  { label: 'D07', equity: 100890, pnl: 710, drawdownPct: 0, drawdownBand: 100890, tradeNote: '+$710 Long XAU' },
  { label: 'D09', equity: 100310, pnl: -580, drawdownPct: 1.14, drawdownBand: 100890 },
  { label: 'D11', equity: 99940, pnl: -370, drawdownPct: 1.87, drawdownBand: 100890, tradeNote: '-$370 FOMC Stop' },
  { label: 'D13', equity: 100680, pnl: 740, drawdownPct: 0.41, drawdownBand: 100890 },
  { label: 'D15', equity: 101340, pnl: 660, drawdownPct: 0, drawdownBand: 101340 },
  { label: 'D17', equity: 101920, pnl: 580, drawdownPct: 0, drawdownBand: 101920 },
  { label: 'D19', equity: 101480, pnl: -440, drawdownPct: 0.85, drawdownBand: 101920 },
  { label: 'D21', equity: 102390, pnl: 910, drawdownPct: 0, drawdownBand: 102390, tradeNote: '+$910 NY Breakout' },
  { label: 'D24', equity: 102980, pnl: 590, drawdownPct: 0, drawdownBand: 102980 },
  { label: 'D27', equity: 103420, pnl: 440, drawdownPct: 0, drawdownBand: 103420 },
  { label: 'D30', equity: 104180, pnl: 760, drawdownPct: 0, drawdownBand: 104180, tradeNote: '+$760 CPI Long' },
];

const WEEKLY_DATA: EquityDataPoint[] = [
  { label: 'D01', equity: 100000, pnl: 0, drawdownPct: 0, drawdownBand: 100000 },
]

const MONTHLY_DATA: EquityDataPoint[] = [
  { label: 'D01', equity: 100000, pnl: 0, drawdownPct: 0, drawdownBand: 100000 },
]

export const PerformanceChart = memo(function PerformanceChart() {
  const [horizon, setHorizon] = useState<Horizon>('Daily');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const theme = useTradingStore((s) => s.theme);

  const isDark = theme === 'dark';

  const seriesData = useMemo(() => {
    if (horizon === 'Weekly') return WEEKLY_DATA;
    if (horizon === 'Monthly') return MONTHLY_DATA;
    return DAILY_30_DATA;
  }, [horizon]);

  const annotatedPoints = useMemo(
    () => seriesData.filter((pt) => Boolean(pt.tradeNote)),
    [seriesData]
  );

  const handleExportPng = () => {
    const svgEl = chartContainerRef.current?.querySelector('svg');
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = svgEl.clientWidth * 2 || 1200;
      canvas.height = svgEl.clientHeight * 2 || 600;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDark ? '#1a1a1a' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `xauusd-equity-curve-${horizon.toLowerCase()}.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
      setExportStatus('PNG exported');
      setTimeout(() => setExportStatus(null), 2000);
    };

    img.src = url;
  };

  const handleExportPdf = () => {
    if (typeof window !== 'undefined') {
      window.print();
      setExportStatus('Print/PDF dialog opened');
      setTimeout(() => setExportStatus(null), 2000);
    }
  };

  return (
    <Card
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-1 border border-slate-200 dark:border-[#2a2a2a]">
            {(['Daily', 'Weekly', 'Monthly'] as Horizon[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHorizon(tab)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                  horizon === tab
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportPng}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            PNG
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportPdf}
            leftIcon={<FileText className="h-3.5 w-3.5" />}
          >
            PDF
          </Button>
        </div>
      }
    >
      <div className="mb-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">30-Day Equity Curve & Drawdown</h3>
        <p className="text-lg font-bold text-[#FFD700] mt-1">G4 Markets Phase 1 Target (8%) ($108,000) · Base $100,000</p>
      </div>
      <div ref={chartContainerRef} className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={seriesData}
            margin={{ top: 14, right: 16, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="drawdownShade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF4444" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#EF4444" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)'}
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              stroke={isDark ? '#64748B' : '#475569'}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke={isDark ? '#64748B' : '#475569'}
              tick={{ fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              domain={[49200, 55600]}
              tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const pt = payload[0]?.payload as EquityDataPoint | undefined;
                if (!pt) return null;
                return (
                  <div className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#141414] p-2.5 shadow-xl text-xs space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {pt.label}
                    </div>
                    <div className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                      Equity: {formatCurrency(pt.equity)}
                    </div>
                    <div
                      className={cn(
                        'font-mono tabular-nums',
                        pt.pnl >= 0 ? 'text-emerald-500' : 'text-red-500'
                      )}
                    >
                      Period P&amp;L: {formatCurrency(pt.pnl, true)}
                    </div>
                    <div className="font-mono tabular-nums text-red-400">
                      Drawdown: -{pt.drawdownPct.toFixed(2)}%
                    </div>
                    {pt.tradeNote && (
                      <div className="pt-1 border-t border-slate-200 dark:border-[#2a2a2a] text-[11px] text-slate-500 dark:text-slate-300">
                        {pt.tradeNote}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <ReferenceLine
              y={G4_TARGET_8_PCT}
              stroke="#10B981"
              strokeDasharray="5 5"
              label={{
                value: 'G4 Phase 1 Target ($108k)',
                position: 'insideTopRight',
                fill: '#10B981',
                fontSize: 11,
              }}
            />
            <Area
              type="monotone"
              dataKey="drawdownBand"
              stroke="none"
              fill="url(#drawdownShade)"
              baseValue={49200}
            />
            <Line
              type="monotone"
              dataKey="equity"
              stroke="#FFD700"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: '#FFD700' }}
              activeDot={{ r: 5, fill: '#FFA500' }}
            />
            {annotatedPoints.map((pt) => (
              <ReferenceDot
                key={pt.label}
                x={pt.label}
                y={pt.equity}
                r={5}
                fill={pt.pnl >= 0 ? '#10B981' : '#EF4444'}
                stroke="#090B0E"
                strokeWidth={1.5}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-[#FFD700]" />
            Equity Curve
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-red-500/40" />
            Drawdown Region
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-xs bg-emerald-500" />
            Major Trade / 10% Target
          </span>
        </div>
        {exportStatus && (
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            {exportStatus}
          </span>
        )}
      </div>
    </Card>
  );
});
