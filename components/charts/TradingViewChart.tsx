'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPaneApi,
  type ISeriesApi,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { RefreshCw } from 'lucide-react';
import { ChartControls } from '@/components/charts/ChartControls';
import {
  ChartMarkers,
  type PriceLevelLine,
} from '@/components/charts/ChartMarkers';
import {
  DEFAULT_CHART_SETTINGS,
  DEFAULT_INDICATORS,
  type ChartDrawing,
  type ChartMarkerItem,
  type ChartSettings,
  type ChartType,
  type DrawingPoint,
  type DrawingTool,
  type IndicatorConfig,
} from '@/components/charts/chart-types';
import {
  SignalDetailModal,
  type SignalDetailInput,
} from '@/components/modals/SignalDetailModal';
import { AlertModal } from '@/components/modals/AlertModal';
import { useChartData } from '@/hooks/useChartData';
import { fetchPrediction } from '@/lib/api';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateVolumeProfile,
} from '@/lib/indicators';
import { isChartObjectDisposed, safeRemoveChart } from '@/lib/chartLifecycle';
import { formatPrice } from '@/lib/format';
import type { CandlePoint } from '@/types/trading';
import { cn } from '@/lib/utils';

export interface TradingViewChartProps {
  height?: number;
}

interface ProjectedDrawing {
  drawing: ChartDrawing;
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
}

interface ProjectedVolumeBar {
  priceMid: number;
  y: number;
  pctOfMax: number;
  buyPct: number;
}

const FIB_RATIOS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;

export function TradingViewChart({ height = 480 }: TradingViewChartProps) {
  const wrapperRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<SeriesType, Time> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram', Time> | null>(null);
  const kronosSeriesRef = useRef<ISeriesApi<'Candlestick', Time> | null>(null);
  const overlaySeriesRefs = useRef<Array<ISeriesApi<SeriesType, Time>>>([]);
  const rsiPaneRef = useRef<IPaneApi<Time> | null>(null);
  const macdPaneRef = useRef<IPaneApi<Time> | null>(null);
  const latestCandleRef = useRef<CandlePoint | null>(null);
  const tickRafRef = useRef<number | null>(null);
  const lastRolloverRef = useRef<number>(0);
  const drawRafRef = useRef<number | null>(null);

  const timeframe = useTradingStore((s) => s.timeframe);
  const setTimeframe = useTradingStore((s) => s.setTimeframe);
  const theme = useTradingStore((s) => s.theme);
  const quote = useTradingStore((s) => s.quote);
  const positions = useTradingStore((s) => s.positions);

  const { data: candles, isLoading, isError, refetch } = useChartData(timeframe);
  const [kronosData, setKronosData] = useState<any[]>([]);

  const [chartType, setChartType] = useState<ChartType>('candlestick');
  const [indicators, setIndicators] = useState<IndicatorConfig>(DEFAULT_INDICATORS);
  const [settings, setSettings] = useState<ChartSettings>(DEFAULT_CHART_SETTINGS);
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('none');
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [draftAnchor, setDraftAnchor] = useState<DrawingPoint | null>(null);
  const [hoverPoint, setHoverPoint] = useState<DrawingPoint | null>(null);
  const [projectedDrawings, setProjectedDrawings] = useState<ProjectedDrawing[]>([]);
  const [volumeProfileBars, setVolumeProfileBars] = useState<ProjectedVolumeBar[]>([]);
  const [hoveredOhlc, setHoveredOhlc] = useState<CandlePoint | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [chartReady, setChartReady] = useState(0);
  const [activeChart, setActiveChart] = useState<{
    chart: IChartApi;
    series: ISeriesApi<SeriesType, Time>;
  } | null>(null);
  const [selectedSignal, setSelectedSignal] = useState<SignalDetailInput | null>(null);
  const [alertPrefill, setAlertPrefill] = useState<{ symbol: string; price: number } | null>(null);
  const [activeMarkerNotice, setActiveMarkerNotice] = useState<string | null>(null);

  const activeHeight = isFullscreen
    ? typeof window !== 'undefined'
      ? Math.max(520, window.innerHeight - 130)
      : 680
    : height;

  // Build chart & primary series (only recreate when chartType changes)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let disposed = false;
    const isDark = theme === 'dark';

    const chart = createChart(el, {
      width: Math.max(1, el.clientWidth),
      height: Math.max(1, activeHeight),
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
          visible: settings.showGrid,
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
        horzLines: {
          visible: settings.showGrid,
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
          bottom: settings.showVolume ? 0.22 : 0.08,
        },
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        timeVisible: true,
        secondsVisible: timeframe === '1m',
      },
    });

    let primary: ISeriesApi<SeriesType, Time>;
    if (chartType === 'candlestick') {
      primary = chart.addSeries(CandlestickSeries, {
        upColor: settings.upColor,
        downColor: settings.downColor,
        borderUpColor: settings.upColor,
        borderDownColor: settings.downColor,
        wickUpColor: settings.upColor,
        wickDownColor: settings.downColor,
      });
    } else if (chartType === 'line') {
      primary = chart.addSeries(LineSeries, {
        color: '#FFD700',
        lineWidth: 2,
      });
    } else {
      primary = chart.addSeries(AreaSeries, {
        lineColor: '#FFD700',
        topColor: 'rgba(255, 215, 0, 0.28)',
        bottomColor: 'rgba(255, 215, 0, 0.01)',
        lineWidth: 2,
      });
    }

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      visible: settings.showVolume,
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    chart.subscribeCrosshairMove((param) => {
      if (disposed || isChartObjectDisposed(chart)) return;
      if (!param.time) {
        setHoveredOhlc(null);
        return;
      }
      const pt = param.seriesData.get(primary) as
        | { open?: number; high?: number; low?: number; close?: number; value?: number; time: number }
        | undefined;
      if (pt) {
        const val = pt.close ?? pt.value ?? 0;
        setHoveredOhlc({
          time: Number(pt.time),
          open: pt.open ?? val,
          high: pt.high ?? val,
          low: pt.low ?? val,
          close: val,
          volume: 0,
        });
      }
    });

    chartRef.current = chart;
    mainSeriesRef.current = primary;
    volumeSeriesRef.current = volumeSeries;
    overlaySeriesRefs.current = [];
    rsiPaneRef.current = null;
    macdPaneRef.current = null;
    setActiveChart({ chart, series: primary });
    setChartReady((n) => n + 1);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || isChartObjectDisposed(chart)) return;
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w > 0 && h > 0) {
          chart.applyOptions({ width: w, height: h });
        }
      }
    });
    resizeObserver.observe(el);

    return () => {
      disposed = true;
      if (tickRafRef.current !== null) {
        cancelAnimationFrame(tickRafRef.current);
        tickRafRef.current = null;
      }
      if (drawRafRef.current !== null) {
        cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
      resizeObserver.disconnect();
      safeRemoveChart(
        chart,
        primary,
        volumeSeries,
        ...overlaySeriesRefs.current,
        rsiPaneRef.current,
        macdPaneRef.current
      );
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      overlaySeriesRefs.current = [];
      rsiPaneRef.current = null;
      macdPaneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartType]);

  // Apply theme, height, timeframe & appearance settings without recreating the chart
  useEffect(() => {
    const chart = chartRef.current;
    const primary = mainSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (
      !chart ||
      !primary ||
      !volumeSeries ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(primary)
    ) {
      return;
    }

    const isDark = theme === 'dark';
    chart.applyOptions({
      height: Math.max(1, activeHeight),
      layout: {
        background: {
          type: ColorType.Solid,
          color: isDark ? '#101318' : '#FFFFFF',
        },
        textColor: isDark ? '#94A3B8' : '#475569',
      },
      grid: {
        vertLines: {
          visible: settings.showGrid,
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
        horzLines: {
          visible: settings.showGrid,
          color: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.06)',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        scaleMargins: {
          top: 0.08,
          bottom: settings.showVolume ? 0.22 : 0.08,
        },
      },
      timeScale: {
        borderColor: isDark ? '#1E2430' : '#E2E8F0',
        secondsVisible: timeframe === '1m',
      },
    });

    if (chartType === 'candlestick') {
      primary.applyOptions({
        upColor: settings.upColor,
        downColor: settings.downColor,
        borderUpColor: settings.upColor,
        borderDownColor: settings.downColor,
        wickUpColor: settings.upColor,
        wickDownColor: settings.downColor,
      });
    }

    volumeSeries.applyOptions({
      visible: settings.showVolume,
    });
  }, [
    theme,
    activeHeight,
    timeframe,
    chartType,
    settings.upColor,
    settings.downColor,
    settings.showGrid,
    settings.showVolume,
  ]);

  // Populate base candle / line / area + volume data
  useEffect(() => {
    const primary = mainSeriesRef.current;
    const volSeries = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (
      !candles ||
      !primary ||
      !volSeries ||
      !chart ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(primary) ||
      isChartObjectDisposed(volSeries)
    ) {
      return;
    }

    if (chartType === 'candlestick') {
      primary.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      primary.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
    }

    volSeries.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color:
          c.close >= c.open
            ? `${settings.upColor}47`
            : `${settings.downColor}47`,
      }))
    );

    latestCandleRef.current = candles[candles.length - 1] ?? null;
    chart.timeScale().fitContent();

  }, [candles, chartType, chartReady, settings.upColor, settings.downColor]);

  // Fetch Kronos predictions (la mount + refresh la 5 minute)
  useEffect(() => {
    let cancelled = false;
    const fetchKronos = async () => {
      try {
        const pred = await fetchPrediction('M15', 12);
        if (!cancelled && pred?.data?.length > 0) {
          setKronosData(pred.data);
        }
      } catch (err) {
        // Silențios — Kronos e opțional
      }
    };
    fetchKronos();
    const interval = setInterval(fetchKronos, 300_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  // Render Kronos prediction series (separate useEffect — se re-execută când kronosData se schimbă)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;

    // Curățăm seria veche
    if (kronosSeriesRef.current && !isChartObjectDisposed(kronosSeriesRef.current)) {
      chart.removeSeries(kronosSeriesRef.current);
      kronosSeriesRef.current = null;
    }

    if (kronosData.length > 0) {
      const ks = chart.addSeries(CandlestickSeries, {
        upColor: 'rgba(59, 130, 246, 0.35)',
        downColor: 'rgba(239, 68, 68, 0.35)',
        borderUpColor: 'rgba(59, 130, 246, 0.5)',
        borderDownColor: 'rgba(239, 68, 68, 0.5)',
        wickUpColor: 'rgba(59, 130, 246, 0.5)',
        wickDownColor: 'rgba(239, 68, 68, 0.5)',
      });
      ks.setData(
        kronosData.map((c: any) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
      kronosSeriesRef.current = ks;
    }
  }, [kronosData]);



  // Manage Indicator Overlays & Sub-Panes (SMA, EMA, Bollinger, RSI, MACD)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart) || !candles || candles.length === 0) {
      return;
    }

    // Clean previously created indicator series
    for (const s of overlaySeriesRefs.current) {
      if (isChartObjectDisposed(chart)) break;
      try {
        chart.removeSeries(s);
      } catch {
        // Ignore if chart rebuilt
      }
    }
    overlaySeriesRefs.current = [];

    if (macdPaneRef.current && !isChartObjectDisposed(chart)) {
      try {
        chart.removePane(macdPaneRef.current.paneIndex());
      } catch {
        // Ignore if already removed
      }
      macdPaneRef.current = null;
    }

    if (rsiPaneRef.current && !isChartObjectDisposed(chart)) {
      try {
        chart.removePane(rsiPaneRef.current.paneIndex());
      } catch {
        // Ignore if already removed
      }
      rsiPaneRef.current = null;
    }

    const addLineOverlay = (
      data: Array<{ time: number; value: number }>,
      color: string,
      title: string,
      lineStyle = LineStyle.Solid,
      paneIdx = 0
    ) => {
      if (data.length === 0) return;
      const line = chart.addSeries(
        LineSeries,
        {
          color,
          lineWidth: 1,
          lineStyle,
          title,
          priceLineVisible: false,
          lastValueVisible: false,
        },
        paneIdx
      );
      line.setData(
        data.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
      overlaySeriesRefs.current.push(line);
      return line;
    };

    if (indicators.sma20) addLineOverlay(calculateSMA(candles, 20), '#FFD700', 'SMA 20');
    if (indicators.sma50) addLineOverlay(calculateSMA(candles, 50), '#38BDF8', 'SMA 50');
    if (indicators.sma200) addLineOverlay(calculateSMA(candles, 200), '#A855F7', 'SMA 200');

    if (indicators.ema20) addLineOverlay(calculateEMA(candles, 20), '#F59E0B', 'EMA 20', LineStyle.Dashed);
    if (indicators.ema50) addLineOverlay(calculateEMA(candles, 50), '#22D3EE', 'EMA 50', LineStyle.Dashed);
    if (indicators.ema200) addLineOverlay(calculateEMA(candles, 200), '#EC4899', 'EMA 200', LineStyle.Dashed);

    if (indicators.bollinger) {
      const bb = calculateBollingerBands(candles, 20, 2);
      addLineOverlay(bb.upper, '#64748B', 'BB Upper', LineStyle.Dotted);
      addLineOverlay(bb.middle, '#94A3B8', 'BB Basis', LineStyle.Dashed);
      addLineOverlay(bb.lower, '#64748B', 'BB Lower', LineStyle.Dotted);
    }

    if (indicators.rsi) {
      const pane = chart.addPane();
      pane.setStretchFactor(0.28);
      rsiPaneRef.current = pane;
      const rsiData = calculateRSI(candles, 14);
      const rsiLine = pane.addSeries(LineSeries, {
        color: '#F97316',
        lineWidth: 2,
        title: 'RSI(14)',
        priceLineVisible: false,
      });
      rsiLine.setData(
        rsiData.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
      rsiLine.createPriceLine({
        price: 70,
        color: 'rgba(239, 68, 68, 0.5)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '70',
      });
      rsiLine.createPriceLine({
        price: 30,
        color: 'rgba(16, 185, 129, 0.5)',
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: '30',
      });
      overlaySeriesRefs.current.push(rsiLine);
    }

    if (indicators.macd) {
      const pane = chart.addPane();
      pane.setStretchFactor(0.28);
      macdPaneRef.current = pane;
      const macd = calculateMACD(candles, 12, 26, 9);
      const hist = pane.addSeries(HistogramSeries, {
        priceLineVisible: false,
        lastValueVisible: false,
      });
      hist.setData(
        macd.histogram.map((h) => ({
          time: h.time as UTCTimestamp,
          value: h.value,
          color: h.color,
        }))
      );
      const macdLine = pane.addSeries(LineSeries, {
        color: '#38BDF8',
        lineWidth: 1,
        title: 'MACD',
        priceLineVisible: false,
      });
      macdLine.setData(
        macd.macd.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
      const sigLine = pane.addSeries(LineSeries, {
        color: '#F59E0B',
        lineWidth: 1,
        title: 'Signal',
        priceLineVisible: false,
      });
      sigLine.setData(
        macd.signal.map((d) => ({ time: d.time as UTCTimestamp, value: d.value }))
      );
      overlaySeriesRefs.current.push(hist, macdLine, sigLine);
    }
  }, [candles, indicators, chartReady]);

  // Debounced / rAF-throttled real-time WebSocket candle updates
  const TF_SECONDS: Record<string, number> = { '1m': 60, '5m': 300, '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400, '1W': 604800 };
  useEffect(() => {
    const latest = latestCandleRef.current;
    const primary = mainSeriesRef.current;
    const chart = chartRef.current;
    if (
      !latest ||
      !primary ||
      !chart ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(primary)
    ) {
      return;
    }

    if (tickRafRef.current !== null) cancelAnimationFrame(tickRafRef.current);
    tickRafRef.current = requestAnimationFrame(() => {
      tickRafRef.current = null;
      if (isChartObjectDisposed(chart) || isChartObjectDisposed(primary)) return;
      const curLatest = latestCandleRef.current;
      if (!curLatest) return;

      // Detectează rollover: a început un nou bar?
      const tfSeconds = TF_SECONDS[timeframe] ?? 60;
      const nowSec = Math.floor(Date.now() / 1000);
      const currentBarStart = nowSec - (nowSec % tfSeconds);
      let workingLatest = curLatest;
      if (currentBarStart > (curLatest.time as number)) {
        // Sintetizăm local bar-ul forming (backend-ul nu trimite forming)
        workingLatest = {
          time: currentBarStart as UTCTimestamp,
          open: quote.mid,
          high: quote.mid,
          low: quote.mid,
          close: quote.mid,
          volume: 0,
        };
        latestCandleRef.current = workingLatest;
        // Refetch o singură dată pe bar (background)
        if (nowSec - lastRolloverRef.current > tfSeconds) {
          lastRolloverRef.current = nowSec;
          void refetch();
        }
      }

      const updated: CandlePoint = {
        ...workingLatest,
        close: quote.mid,
        high: Math.max(workingLatest.high, quote.mid),
        low: Math.min(workingLatest.low, quote.mid),
      };
      latestCandleRef.current = updated;

      if (chartType === 'candlestick') {
        primary.update({
          time: updated.time as UTCTimestamp,
          open: updated.open,
          high: updated.high,
          low: updated.low,
          close: updated.close,
        });
      } else {
        primary.update({
          time: updated.time as UTCTimestamp,
          value: updated.close,
        });
      }
    });

    return () => {
      if (tickRafRef.current !== null) {
        cancelAnimationFrame(tickRafRef.current);
        tickRafRef.current = null;
      }
    };
  }, [quote.mid, chartType, timeframe, refetch]);

  // Markers & Price Lines derived from open positions, AI signals & Macro News
  const { markers, priceLines } = useMemo(() => {
    if (!candles || candles.length < 15) {
      return { markers: [] as ChartMarkerItem[], priceLines: [] as PriceLevelLine[] };
    }

    const items: ChartMarkerItem[] = [];
    const lines: PriceLevelLine[] = [];

    // Open position entries + SL/TP lines
    positions.slice(0, 3).forEach((pos, idx) => {
      const targetCandle = candles[Math.max(0, candles.length - (18 - idx * 5))];
      items.push({
        id: `pos-${pos.id}`,
        kind: pos.side === 'BUY' ? 'trade-buy' : 'trade-sell',
        time: targetCandle.time,
        price: pos.entryPrice,
        title: `${pos.side} ${pos.symbol} (${pos.id})`,
        subtitle: `${pos.volumeLots.toFixed(2)} lots @ $${formatPrice(pos.entryPrice)}`,
        direction: pos.side,
        stopLoss: pos.stopLoss,
        takeProfit: pos.takeProfit,
      });

      if (idx === 0) {
        if (pos.stopLoss) {
          lines.push({
            id: `sl-${pos.id}`,
            price: pos.stopLoss,
            title: `SL ${pos.id}`,
            kind: 'sl',
          });
        }
        if (pos.takeProfit) {
          lines.push({
            id: `tp-${pos.id}`,
            price: pos.takeProfit,
            title: `TP ${pos.id}`,
            kind: 'tp',
          });
        }
      }
    });

    // AI Signal Diamond Markers
    const sigCandleA = candles[Math.max(0, candles.length - 28)];
    const sigCandleB = candles[Math.max(0, candles.length - 8)];
    items.push(
      {
        id: 'sig-2041',
        kind: 'ai-signal',
        time: sigCandleB.time,
        price: sigCandleB.low - 1.4,
        title: 'AI Bullish Liquidity Sweep · SIG-2041',
        subtitle: '88% Confidence · TP1 $3,718 · TP2 $3,732',
        direction: 'BUY',
        signalPayload: {
          id: 'SIG-2041',
          symbol: 'XAUUSD',
          direction: 'BUY',
          entryPrice: sigCandleB.close,
          stopLoss: Number((sigCandleB.close - 12).toFixed(2)),
          takeProfit1: Number((sigCandleB.close + 14).toFixed(2)),
          takeProfit2: Number((sigCandleB.close + 28).toFixed(2)),
          takeProfit3: Number((sigCandleB.close + 42).toFixed(2)),
          confidence: 88,
          timestamp: new Date(sigCandleB.time * 1000).toISOString(),
          source: 'AI Engine',
          status: 'Active',
        },
      },
      {
        id: 'sig-2038',
        kind: 'ai-signal',
        time: sigCandleA.time,
        price: sigCandleA.high + 1.4,
        title: 'AI Distribution Exhaustion · SIG-2038',
        subtitle: '79% Confidence · Mean Reversion Setup',
        direction: 'SELL',
        signalPayload: {
          id: 'SIG-2038',
          symbol: 'XAUUSD',
          direction: 'SELL',
          entryPrice: sigCandleA.close,
          stopLoss: Number((sigCandleA.close + 10).toFixed(2)),
          takeProfit1: Number((sigCandleA.close - 12).toFixed(2)),
          takeProfit2: Number((sigCandleA.close - 24).toFixed(2)),
          takeProfit3: Number((sigCandleA.close - 36).toFixed(2)),
          confidence: 79,
          timestamp: new Date(sigCandleA.time * 1000).toISOString(),
          source: 'AI Engine',
          status: 'Hit TP1',
        },
      }
    );

    // Macro News Event Flag Marker
    const newsCandle = candles[Math.max(0, candles.length - 42)];
    items.push({
      id: 'news-cpi',
      kind: 'news',
      time: newsCandle.time,
      price: newsCandle.low,
      title: 'US Core CPI Release (High Impact)',
      subtitle: 'USD Volatility Spike · Gold Bullish Impulse',
    });

    return { markers: items, priceLines: lines };
  }, [candles, positions]);

  // Project SVG Drawings & Volume Profile coordinates via rAF
  const volumeProfileData = useMemo(() => {
    if (!candles || !indicators.volumeProfile) return [];
    return calculateVolumeProfile(candles, 18);
  }, [candles, indicators.volumeProfile]);

  const recomputeOverlays = useCallback(() => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (
      !chart ||
      !series ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(series)
    ) {
      return;
    }

    const timeScale = chart.timeScale();

    // Project committed + draft drawings
    const allDrawings: ChartDrawing[] = [...drawings];
    if (draftAnchor && hoverPoint && drawingTool !== 'none' && drawingTool !== 'horizontal') {
      allDrawings.push({
        id: 'draft-preview',
        tool: drawingTool,
        p1: draftAnchor,
        p2: hoverPoint,
        color: '#FFD700',
      });
    }

    const nextDrawings: ProjectedDrawing[] = [];
    for (const d of allDrawings) {
      const x1 = timeScale.timeToCoordinate(d.p1.time as UTCTimestamp);
      const y1 = series.priceToCoordinate(d.p1.price);
      if (y1 === null) continue;

      if (d.tool === 'horizontal') {
        nextDrawings.push({
          drawing: d,
          x1: 0,
          y1: Number(y1),
        });
        continue;
      }

      if (x1 === null || !d.p2) continue;
      const x2 = timeScale.timeToCoordinate(d.p2.time as UTCTimestamp);
      const y2 = series.priceToCoordinate(d.p2.price);
      if (x2 === null || y2 === null) continue;

      nextDrawings.push({
        drawing: d,
        x1: Number(x1),
        y1: Number(y1),
        x2: Number(x2),
        y2: Number(y2),
      });
    }
    setProjectedDrawings(nextDrawings);

    // Project Volume Profile
    if (indicators.volumeProfile && volumeProfileData.length > 0) {
      const nextProfile: ProjectedVolumeBar[] = [];
      for (const b of volumeProfileData) {
        const y = series.priceToCoordinate(b.priceMid);
        if (y === null) continue;
        nextProfile.push({
          priceMid: b.priceMid,
          y: Number(y),
          pctOfMax: b.pctOfMax,
          buyPct: b.volume > 0 ? (b.buyVolume / b.volume) * 100 : 50,
        });
      }
      setVolumeProfileBars(nextProfile);
    } else {
      setVolumeProfileBars([]);
    }
  }, [drawings, draftAnchor, hoverPoint, drawingTool, indicators.volumeProfile, volumeProfileData]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;

    const schedule = () => {
      if (drawRafRef.current !== null) cancelAnimationFrame(drawRafRef.current);
      drawRafRef.current = requestAnimationFrame(() => {
        drawRafRef.current = null;
        recomputeOverlays();
      });
    };

    schedule();
    const ts = chart.timeScale();
    ts.subscribeVisibleLogicalRangeChange(schedule);

    return () => {
      if (drawRafRef.current !== null) {
        cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
      if (!isChartObjectDisposed(chart)) {
        try {
          ts.unsubscribeVisibleLogicalRangeChange(schedule);
        } catch {
          // Ignore if disposed
        }
      }
    };
  }, [recomputeOverlays, chartReady]);

  // Convert DOM pointer position into chart (time, price) coordinates
  const toChartCoords = (e: MouseEvent<HTMLDivElement>): DrawingPoint | null => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    const el = containerRef.current;
    if (
      !chart ||
      !series ||
      !el ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(series)
    ) {
      return null;
    }

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const price = series.coordinateToPrice(y);
    const rawTime = chart.timeScale().coordinateToTime(x);
    if (price === null || rawTime === null) return null;

    return {
      time: Number(rawTime),
      price: Number(Number(price).toFixed(2)),
    };
  };

  const handleCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    if (drawingTool === 'none') return;
    const pt = toChartCoords(e);
    if (!pt) return;

    if (drawingTool === 'horizontal') {
      setDrawings((prev) => [
        ...prev,
        {
          id: `draw-${Date.now()}`,
          tool: 'horizontal',
          p1: pt,
          color: '#38BDF8',
        },
      ]);
      setDrawingTool('none');
      return;
    }

    if (!draftAnchor) {
      setDraftAnchor(pt);
      setHoverPoint(pt);
    } else {
      setDrawings((prev) => [
        ...prev,
        {
          id: `draw-${Date.now()}`,
          tool: drawingTool,
          p1: draftAnchor,
          p2: pt,
          color:
            drawingTool === 'fibonacci'
              ? '#FFD700'
              : drawingTool === 'rectangle'
              ? '#10B981'
              : '#F59E0B',
        },
      ]);
      setDraftAnchor(null);
      setHoverPoint(null);
      setDrawingTool('none');
    }
  };

  const handleCanvasMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!draftAnchor || drawingTool === 'none' || drawingTool === 'horizontal') {
      return;
    }
    const pt = toChartCoords(e);
    if (pt) setHoverPoint(pt);
  };

  // Zoom / Pan / Screenshot / Fullscreen Handlers
  const handleZoom = (factor: number) => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    const ts = chart.timeScale();
    const range = ts.getVisibleLogicalRange();
    if (!range) return;
    const span = range.to - range.from;
    const center = (range.from + range.to) / 2;
    const nextHalf = Math.max(8, (span * factor) / 2);
    ts.setVisibleLogicalRange({
      from: center - nextHalf,
      to: center + nextHalf,
    });
  };

  const handleResetView = () => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    chart.timeScale().fitContent();

  };

  const handleGoToLatest = () => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    chart.timeScale().scrollToRealTime();
  };

  const handleScreenshot = () => {
    const chart = chartRef.current;
    if (!chart || isChartObjectDisposed(chart)) return;
    const canvas = chart.takeScreenshot(true, false);
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `xauusd-${timeframe}-chart.png`;
    link.click();
  };

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  const activeOhlc = hoveredOhlc ?? latestCandleRef.current;

  return (
    <>
      <section
        ref={wrapperRef}
        className={cn(
          'rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden flex flex-col',
          isFullscreen && 'fixed inset-3 z-50 shadow-2xl'
        )}
      >
        {/* Top Ticker & OHLC Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-[#1E2430]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                XAUUSD
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Spot Gold · {timeframe}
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

          <div className="flex items-center gap-3 text-xs">
            {drawingTool !== 'none' && (
              <span className="text-[#D97706] dark:text-[#FFD700] font-medium">
                {draftAnchor
                  ? 'Click second point to complete drawing'
                  : `Drawing mode: ${drawingTool} — click chart`}
              </span>
            )}
            {activeMarkerNotice && (
              <span className="text-slate-600 dark:text-slate-300">
                {activeMarkerNotice}
              </span>
            )}
          </div>
        </div>

        {/* Full Interactive Chart Controls Toolbar */}
        <ChartControls
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          chartType={chartType}
          onChartTypeChange={setChartType}
          indicators={indicators}
          onToggleIndicator={(key) =>
            setIndicators((prev) => ({ ...prev, [key]: !prev[key] }))
          }
          drawingTool={drawingTool}
          onDrawingToolChange={(tool) => {
            setDraftAnchor(null);
            setHoverPoint(null);
            setDrawingTool(tool);
          }}
          drawingCount={drawings.length}
          onClearDrawings={() => {
            setDrawings([]);
            setDraftAnchor(null);
            setHoverPoint(null);
          }}
          settings={settings}
          onUpdateSettings={(partial) =>
            setSettings((prev) => ({ ...prev, ...partial }))
          }
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onZoomIn={() => handleZoom(0.75)}
          onZoomOut={() => handleZoom(1.35)}
          onResetView={handleResetView}
          onGoToLatest={handleGoToLatest}
          onScreenshot={handleScreenshot}
        />

        {/* Chart Canvas Viewport */}
        <div
          className={cn(
            'relative w-full select-none',
            drawingTool !== 'none' && 'cursor-crosshair'
          )}
          style={{ height: activeHeight }}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMove}
        >
          {isLoading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80 dark:bg-[#101318]/80 text-xs text-slate-500 dark:text-slate-400">
              Loading {timeframe} candlestick feed…
            </div>
          )}

          {isError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-white dark:bg-[#101318] p-6 text-center">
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

          {/* Lightweight Charts Container */}
          <div ref={containerRef} className="w-full h-full" />

          {/* Volume Profile Horizontal Histogram Overlay */}
          {indicators.volumeProfile && volumeProfileBars.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-8 right-16 z-10 w-28"
            >
              {volumeProfileBars.map((bar) => (
                <div
                  key={bar.priceMid}
                  style={{
                    top: `${bar.y}px`,
                    width: `${Math.max(4, bar.pctOfMax)}%`,
                  }}
                  className="absolute right-0 -translate-y-1/2 h-2.5 flex overflow-hidden rounded-l-xs opacity-60"
                >
                  <div
                    className="h-full bg-emerald-500/75"
                    style={{ width: `${bar.buyPct}%` }}
                  />
                  <div
                    className="h-full bg-red-500/75"
                    style={{ width: `${100 - bar.buyPct}%` }}
                  />
                </div>
              ))}
            </div>
          )}

          {/* SVG Coordinate-Synced Drawing Tools Layer */}
          {projectedDrawings.length > 0 && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 w-full h-full"
            >
              {projectedDrawings.map(({ drawing, x1, y1, x2, y2 }) => {
                if (drawing.tool === 'horizontal') {
                  return (
                    <g key={drawing.id}>
                      <line
                        x1={0}
                        y1={y1}
                        x2="100%"
                        y2={y1}
                        stroke={drawing.color}
                        strokeWidth={1.5}
                        strokeDasharray="5 4"
                      />
                      <text
                        x={10}
                        y={y1 - 5}
                        fill={drawing.color}
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        S/R ${formatPrice(drawing.p1.price)}
                      </text>
                    </g>
                  );
                }

                if (x2 === undefined || y2 === undefined || !drawing.p2) return null;

                if (drawing.tool === 'trendline') {
                  return (
                    <g key={drawing.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={drawing.color}
                        strokeWidth={2}
                      />
                      <circle cx={x1} cy={y1} r={3.5} fill={drawing.color} />
                      <circle cx={x2} cy={y2} r={3.5} fill={drawing.color} />
                    </g>
                  );
                }

                if (drawing.tool === 'rectangle') {
                  const left = Math.min(x1, x2);
                  const top = Math.min(y1, y2);
                  const w = Math.max(4, Math.abs(x2 - x1));
                  const h = Math.max(4, Math.abs(y2 - y1));
                  return (
                    <rect
                      key={drawing.id}
                      x={left}
                      y={top}
                      width={w}
                      height={h}
                      fill="rgba(16, 185, 129, 0.14)"
                      stroke="#10B981"
                      strokeWidth={1.5}
                    />
                  );
                }

                // Fibonacci Retracement
                const left = Math.min(x1, x2);
                const right = Math.max(x1, x2);
                const dy = y2 - y1;
                const dp = drawing.p2.price - drawing.p1.price;

                return (
                  <g key={drawing.id}>
                    {FIB_RATIOS.map((ratio) => {
                      const fy = y1 + dy * ratio;
                      const fPrice = drawing.p1.price + dp * ratio;
                      return (
                        <g key={ratio}>
                          <line
                            x1={left}
                            y1={fy}
                            x2={Math.max(left + 40, right)}
                            y2={fy}
                            stroke="#FFD700"
                            strokeOpacity={ratio === 0.618 || ratio === 0.5 ? 0.9 : 0.45}
                            strokeWidth={ratio === 0.618 ? 1.5 : 1}
                            strokeDasharray={ratio === 0 || ratio === 1 ? undefined : '4 3'}
                          />
                          <text
                            x={left + 4}
                            y={fy - 3}
                            fill="#FFD700"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            {(ratio * 100).toFixed(1)}% (${formatPrice(fPrice)})
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Interactive Markers Overlay (Trades, SL/TP lines, AI Signals, News Flags) */}
          <ChartMarkers
            chart={activeChart?.chart ?? null}
            series={activeChart?.series ?? null}
            markers={markers}
            priceLines={priceLines}
            visible={settings.showMarkers}
            onSelectMarker={(marker) => {
              if (marker.signalPayload) {
                setSelectedSignal(marker.signalPayload);
              } else {
                setActiveMarkerNotice(`${marker.title} · ${marker.subtitle}`);
                setTimeout(() => setActiveMarkerNotice(null), 3500);
              }
            }}
          />
        </div>
      </section>

      <SignalDetailModal
        signal={selectedSignal}
        onOpenChange={(open) => {
          if (!open) setSelectedSignal(null);
        }}
        onOpenAlertModal={(symbol, price) => setAlertPrefill({ symbol, price })}
      />

      <AlertModal
        open={alertPrefill !== null}
        onOpenChange={(open) => {
          if (!open) setAlertPrefill(null);
        }}
        initialSymbol={alertPrefill?.symbol}
        initialPrice={alertPrefill?.price}
      />
    </>
  );
}
