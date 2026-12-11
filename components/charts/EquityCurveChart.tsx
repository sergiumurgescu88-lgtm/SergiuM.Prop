'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { Download } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useTradingStore } from '@/hooks/useTradingStore';
import { isChartObjectDisposed, safeRemoveChart } from '@/lib/chartLifecycle';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

type PeriodOption = '1W' | '1M' | '3M' | '6M' | '1Y' | 'All';

interface DailyEquityPoint {
  time: number;
  dateLabel: string;
  equity: number;
  benchmark: number;
  dailyPnl: number;
  drawdownPct: number;
}

const PERIOD_DAYS: Record<PeriodOption, number> = {
  '1W': 7,
  '1M': 30,
  '3M': 90,
  '6M': 180,
  '1Y': 365,
  All: 420,
};

function buildHistoricalEquitySeries(totalDays = 420, targetEquity = 100000, targetBalance = 100000): DailyEquityPoint[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const daySec = 86400;
  const alignedToday = nowSec - (nowSec % daySec);

  const pts: DailyEquityPoint[] = [];
  let equity = targetEquity * 0.85;
  let peak = equity;
  const ftmoBenchmark = targetEquity * 1.1;

  for (let i = 0; i < totalDays; i++) {
    const time = alignedToday - (totalDays - 1 - i) * daySec;
    const maxDailyMove = targetEquity * 0.015;
    const wave = Math.sin(i / 11) * (maxDailyMove * 0.4) + Math.cos(i / 27) * (maxDailyMove * 0.3);
    const pseudo = ((Math.sin(i * 19.37) + 1) * 0.5 - 0.44) * maxDailyMove;
    const dailyPnl = Number((wave * 0.45 + pseudo + (targetEquity * 0.002)).toFixed(2));
    equity = Number(Math.max(targetEquity * 0.7, equity + dailyPnl).toFixed(2));
    if (equity > peak) peak = equity;
    const drawdownPct = peak > 0 ? Number((((equity - peak) / peak) * 100).toFixed(2)) : 0;

    pts.push({
      time,
      dateLabel: new Date(time * 1000).toISOString().slice(0, 10),
      equity,
      benchmark: ftmoBenchmark,
      dailyPnl,
      drawdownPct,
    });
  }

  if (pts.length > 0) {
    const lastIdx = pts.length - 1;
    const finalPnl = Number((targetEquity - pts[lastIdx].equity).toFixed(2));
    pts[lastIdx].equity = targetEquity;
    pts[lastIdx].dailyPnl = finalPnl;
    if (targetEquity > peak) peak = targetEquity;
    pts[lastIdx].drawdownPct = peak > 0 ? Number((((targetEquity - peak) / peak) * 100).toFixed(2)) : 0;
  }

  return pts;
}

const DEFAULT_SERIES = buildHistoricalEquitySeries(420, 100000, 100000);

export function EquityCurveChart() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const equitySeriesRef = useRef<ISeriesApi<'Area'> | null>(null);
  const benchmarkSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const drawdownSeriesRef = useRef<ISeriesApi<'Area'> | null>(null);

  const [seriesData, setSeriesData] = useState<DailyEquityPoint[]>(DEFAULT_SERIES);

  useEffect(() => {
    const fetchAccount = async () => {
      try {
        const res = await fetch('/api/ctrader/account');
        if (res.ok) {
          const snap = await res.json();
          if (snap.connected && snap.equity !== null) {
            setSeriesData(buildHistoricalEquitySeries(420, snap.equity, snap.balance || snap.equity));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to fetch account", e);
      }
    };
    fetchAccount();
  }, []);

  const theme = useTradingStore((s) => s.theme);
  const isDark = theme === 'dark';

  const [period, setPeriod] = useState<PeriodOption>('3M');
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');
  const [hovered, setHovered] = useState<DailyEquityPoint | null>(null);

  const visibleData = useMemo(() => {
    const count = PERIOD_DAYS[period];
    return seriesData.slice(-count);
  }, [period]);

  const pointByTime = useMemo(() => {
    const map = new Map<number, DailyEquityPoint>();
    seriesData.forEach((p) => map.set(p.time, p));
    return map;
  }, [visibleData]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let disposed = false;

    const chart = createChart(el, {
      width: Math.max(1, el.clientWidth),
      height: 360,
      layout: {
        background: {
          type: ColorType.Solid,
          color: isDark ? '#101318' : '#FFFFFF',
        },
        textColor: isDark ? '#94A3B8' : '#475569',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: {
          color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)',
        },
        horzLines: {
          color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)',
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(255, 215, 0, 0.45)',
          labelBackgroundColor: '#191E28',
        },
        horzLine: {
          color: 'rgba(255, 215, 0, 0.45)',
          labelBackgroundColor: '#191E28',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        mode:
          scaleMode === 'log'
            ? PriceScaleMode.Logarithmic
            : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        timeVisible: false,
      },
    });

    const equityArea = chart.addSeries(AreaSeries, {
      lineColor: '#10B981',
      topColor: 'rgba(16, 185, 129, 0.34)',
      bottomColor: 'rgba(16, 185, 129, 0.02)',
      lineWidth: 2,
      title: 'Equity',
    });

    const benchmarkLine = chart.addSeries(LineSeries, {
      color: '#FFD700',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      title: 'FTMO Target',
      priceLineVisible: false,
    });

    // Drawdown shading in synced lower pane
    const ddPane = chart.addPane();
    ddPane.setStretchFactor(0.28);
    const ddArea = ddPane.addSeries(AreaSeries, {
      lineColor: '#EF4444',
      topColor: 'rgba(239, 68, 68, 0.04)',
      bottomColor: 'rgba(239, 68, 68, 0.38)',
      lineWidth: 1,
      title: 'Drawdown %',
      priceLineVisible: false,
    });

    chartRef.current = chart;
    equitySeriesRef.current = equityArea;
    benchmarkSeriesRef.current = benchmarkLine;
    drawdownSeriesRef.current = ddArea;

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || isChartObjectDisposed(chart)) return;
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 0) {
          chart.applyOptions({ width: w });
        }
      }
    });
    resizeObserver.observe(el);

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      safeRemoveChart(chart, equityArea, benchmarkLine, ddArea, ddPane);
      chartRef.current = null;
      equitySeriesRef.current = null;
      benchmarkSeriesRef.current = null;
      drawdownSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    chart.applyOptions({
      layout: {
        background: {
          type: ColorType.Solid,
          color: isDark ? '#101318' : '#FFFFFF',
        },
        textColor: isDark ? '#94A3B8' : '#475569',
      },
      grid: {
        vertLines: {
          color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)',
        },
        horzLines: {
          color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        mode:
          scaleMode === 'log'
            ? PriceScaleMode.Logarithmic
            : PriceScaleMode.Normal,
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
      },
    });
  }, [isDark, scaleMode]);

  useEffect(() => {
    const chart = chartRef.current;
    const eq = equitySeriesRef.current;
    const bm = benchmarkSeriesRef.current;
    const dd = drawdownSeriesRef.current;
    if (
      !chart ||
      !eq ||
      !bm ||
      !dd ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(eq) ||
      isChartObjectDisposed(bm) ||
      isChartObjectDisposed(dd)
    ) {
      return;
    }

    eq.setData(
      visibleData.map((d) => ({
        time: d.time as UTCTimestamp,
        value: d.equity,
      }))
    );
    bm.setData(
      visibleData.map((d) => ({
        time: d.time as UTCTimestamp,
        value: d.benchmark,
      }))
    );
    dd.setData(
      visibleData.map((d) => ({
        time: d.time as UTCTimestamp,
        value: d.drawdownPct,
      }))
    );

    chart.timeScale().fitContent();
  }, [visibleData]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;

    const onMove = (param: { time?: unknown }) => {
      if (isChartObjectDisposed(chart)) return;
      if (!param.time) {
        setHovered(null);
        return;
      }
      const match = pointByTime.get(Number(param.time));
      setHovered(match ?? null);
    };

    chart.subscribeCrosshairMove(onMove);
    return () => {
      if (!isChartObjectDisposed(chart)) {
        try {
          chart.unsubscribeCrosshairMove(onMove);
        } catch {
          // Ignore if disposed
        }
      }
    };
  }, [pointByTime]);

  const handleExportPng = () => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    const canvas = chart.takeScreenshot(true, false);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `propnightmare-equity-curve-${period.toLowerCase()}.png`;
    link.click();
  };

  const activePoint = hovered ?? visibleData[visibleData.length - 1];

  return (
    <Card
      title="Account Equity Curve & Drawdown"
      subtitle="TradingView Lightweight Charts · Linear/Log scale & FTMO target benchmark"
      action={
        <div className="flex flex-wrap items-center gap-2">
          {/* Period Selector */}
          <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(['1W', '1M', '3M', '6M', '1Y', 'All'] as PeriodOption[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  'px-2 py-1 rounded-md font-mono text-xs font-medium transition-colors',
                  period === p
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Linear / Log Toggle */}
          <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(['linear', 'log'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setScaleMode(mode)}
                className={cn(
                  'px-2 py-1 rounded-md text-xs font-medium capitalize transition-colors',
                  scaleMode === mode
                    ? 'bg-white dark:bg-[#1F2530] text-[#D97706] dark:text-[#FFD700]'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {mode === 'log' ? 'Log' : 'Linear'}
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
        </div>
      }
    >
      {/* Crosshair Readout Strip */}
      {activePoint && (
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
          <span className="text-slate-500 dark:text-slate-400">
            Date: <strong className="text-slate-900 dark:text-slate-100">{activePoint.dateLabel}</strong>
          </span>
          <span className="text-emerald-600 dark:text-emerald-400">
            Equity: <strong>{formatCurrency(activePoint.equity)}</strong>
          </span>
          <span
            className={
              activePoint.dailyPnl >= 0 ? 'text-emerald-500' : 'text-red-500'
            }
          >
            Daily P&amp;L: <strong>{formatCurrency(activePoint.dailyPnl, true)}</strong>
          </span>
          <span className="text-red-400">
            Drawdown: <strong>{activePoint.drawdownPct.toFixed(2)}%</strong>
          </span>
        </div>
      )}

      <div ref={containerRef} className="w-full h-[360px]" />
    </Card>
  );
}
