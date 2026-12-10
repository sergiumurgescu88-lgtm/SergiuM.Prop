'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts';
import { RefreshCw } from 'lucide-react';
import { useChartData } from '@/hooks/useChartData';
import { useTradingStore } from '@/hooks/useTradingStore';
import type { CandlePoint, Timeframe } from '@/types/trading';
import { isChartObjectDisposed, safeRemoveChart } from '@/lib/chartLifecycle';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D'];

interface GoldPriceChartProps {
  height?: number;
}

export function GoldPriceChart({ height = 460 }: GoldPriceChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const latestCandleRef = useRef<CandlePoint | null>(null);

  const timeframe = useTradingStore((s) => s.timeframe);
  const setTimeframe = useTradingStore((s) => s.setTimeframe);
  const theme = useTradingStore((s) => s.theme);
  const quote = useTradingStore((s) => s.quote);

  const { data: candles, isLoading, isError, refetch } = useChartData(timeframe);
  const [hoveredOhlc, setHoveredOhlc] = useState<CandlePoint | null>(null);

  // Initialize & clean up TradingView Lightweight Chart
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let disposed = false;
    const isDark = theme === 'dark';

    const chart = createChart(el, {
      width: Math.max(1, el.clientWidth),
      height: Math.max(1, height),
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
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
        horzLines: {
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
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
        scaleMargins: {
          top: 0.08,
          bottom: 0.22,
        },
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        timeVisible: true,
        secondsVisible: timeframe === '1m',
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10B981',
      downColor: '#EF4444',
      borderUpColor: '#10B981',
      borderDownColor: '#EF4444',
      wickUpColor: '#10B981',
      wickDownColor: '#EF4444',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });

    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    });

    chart.subscribeCrosshairMove((param) => {
      if (disposed || isChartObjectDisposed(chart)) return;
      if (!param.time) {
        setHoveredOhlc(null);
        return;
      }
      const candleData = param.seriesData.get(candleSeries) as
        | { open: number; high: number; low: number; close: number; time: number }
        | undefined;
      if (candleData) {
        setHoveredOhlc({
          time: Number(candleData.time),
          open: candleData.open,
          high: candleData.high,
          low: candleData.low,
          close: candleData.close,
          volume: 0,
        });
      }
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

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
      safeRemoveChart(chart, candleSeries, volumeSeries);
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update theme, height, and timeframe options without tearing down chart
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    const isDark = theme === 'dark';
    chart.applyOptions({
      height: Math.max(1, height),
      layout: {
        background: {
          type: ColorType.Solid,
          color: isDark ? '#101318' : '#FFFFFF',
        },
        textColor: isDark ? '#94A3B8' : '#475569',
      },
      grid: {
        vertLines: {
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
        horzLines: {
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        secondsVisible: timeframe === '1m',
      },
    });
  }, [theme, height, timeframe]);

  // Populate historical candles when timeframe or query data updates
  useEffect(() => {
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (
      !candles ||
      !chart ||
      !candleSeries ||
      !volumeSeries ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(candleSeries) ||
      isChartObjectDisposed(volumeSeries)
    ) {
      return;
    }

    const formattedCandles = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const formattedVolume = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color:
        c.close >= c.open
          ? 'rgba(16, 185, 129, 0.28)'
          : 'rgba(239, 68, 68, 0.28)',
    }));

    candleSeries.setData(formattedCandles);
    volumeSeries.setData(formattedVolume);
    latestCandleRef.current = candles[candles.length - 1] ?? null;
    chart.timeScale().fitContent();
  }, [candles]);

  // Update the latest candle dynamically on live spot ticks
  useEffect(() => {
    const latest = latestCandleRef.current;
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (
      !latest ||
      !chart ||
      !candleSeries ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(candleSeries)
    ) {
      return;
    }

    const updated: CandlePoint = {
      ...latest,
      close: quote.mid,
      high: Math.max(latest.high, quote.mid),
      low: Math.min(latest.low, quote.mid),
    };
    latestCandleRef.current = updated;

    candleSeries.update({
      time: updated.time as UTCTimestamp,
      open: updated.open,
      high: updated.high,
      low: updated.low,
      close: updated.close,
    });
  }, [quote.mid]);

  const activeOhlc = hoveredOhlc ?? latestCandleRef.current;

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
      {/* Chart Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              XAUUSD
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Spot Gold / US Dollar
            </span>
          </div>

          {activeOhlc && (
            <div className="hidden md:flex items-center gap-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                O{' '}
                <strong className="font-medium text-slate-900 dark:text-slate-200">
                  {formatPrice(activeOhlc.open)}
                </strong>
              </span>
              <span>
                H{' '}
                <strong className="font-medium text-emerald-600 dark:text-emerald-400">
                  {formatPrice(activeOhlc.high)}
                </strong>
              </span>
              <span>
                L{' '}
                <strong className="font-medium text-red-600 dark:text-red-400">
                  {formatPrice(activeOhlc.low)}
                </strong>
              </span>
              <span>
                C{' '}
                <strong className="font-medium text-slate-900 dark:text-slate-200">
                  {formatPrice(activeOhlc.close)}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Timeframe Segmented Controls */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#0B0E12] p-1 border border-slate-200 dark:border-[#1E2430]">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={cn(
                'px-2.5 py-1 rounded-md font-mono text-xs font-medium transition-colors whitespace-nowrap',
                timeframe === tf
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Viewport */}
      <div className="relative w-full" style={{ height }}>
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 dark:bg-[#101318]/80 text-xs text-slate-500 dark:text-slate-400">
            Loading {timeframe} candlestick feed…
          </div>
        )}

        {isError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#101318] p-6 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Unable to load XAUUSD historical candles.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] px-3.5 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#F5B800]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Feed
            </button>
          </div>
        )}

        <div ref={containerRef} className="w-full h-full" />
      </div>
    </section>
  );
}
