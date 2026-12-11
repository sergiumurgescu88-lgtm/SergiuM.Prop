'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CandlestickChart,
  Download,
  FileImage,
  FileText,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  detectChartPatterns,
  type DetectedPattern,
  type PatternRecognitionReport,
} from '@/lib/patternRecognition';
import type {
  MarketAnalysisReport,
  MarketAnalysisType,
} from '@/lib/aiAnalysisService';
import type { TradeSuggestion } from '@/lib/tradeSuggestions';
import {
  PlaceOrderModal,
  type PlaceOrderInitialValues,
} from '@/components/modals/PlaceOrderModal';
import type { Timeframe } from '@/types/trading';
import { cn } from '@/lib/utils';

const SYMBOLS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'XAGUSD'] as const;
const TIMEFRAMES: Timeframe[] = ['15m', '1H', '4H', '1D'];
const ANALYSIS_TYPES: MarketAnalysisType[] = [
  'Multi-Factor',
  'SMC',
  'Trend',
  'Support/Resistance',
  'Momentum',
];

function AnnotatedPriceChart({
  candles,
  levels,
  patterns,
  showLevels,
  showZones,
  svgRef,
}: {
  candles: MarketAnalysisReport['candles'];
  levels: MarketAnalysisReport['keyLevels'];
  patterns: DetectedPattern[];
  showLevels: boolean;
  showZones: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
}) {
  const slice = candles.slice(-52);
  const width = 880;
  const height = 340;
  const padLeft = 18;
  const padRight = 84;
  const padTop = 20;
  const padBottom = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const prices: number[] = [];
  slice.forEach((c) => {
    prices.push(c.high, c.low);
  });
  if (showLevels) {
    levels.forEach((l) => prices.push(l.price));
  }

  const rawMin = prices.length ? Math.min(...prices) : 3660;
  const rawMax = prices.length ? Math.max(...prices) : 3720;
  const padRange = Math.max(0.0005, (rawMax - rawMin) * 0.08);
  const minP = rawMin - padRange;
  const maxP = rawMax + padRange;
  const span = Math.max(0.0005, maxP - minP);

  const yOf = (p: number) => padTop + ((maxP - p) / span) * plotH;
  const xStep = slice.length > 0 ? plotW / slice.length : plotW;
  const candleW = Math.max(4, Math.min(11, xStep * 0.62));

  const smcZones = patterns.filter((p) => p.code === 'FVG' || p.code === 'OB').slice(0, 2);

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 dark:border-[#1E2430] bg-[#0B0E14] p-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[620px] h-[340px]"
        role="img"
        aria-label="Annotated price chart with support, resistance, and SMC zones"
      >
        <rect x="0" y="0" width={width} height={height} fill="#0B0E14" rx="6" />

        {/* Grid lines */}
        {[0.2, 0.4, 0.6, 0.8].map((frac) => {
          const y = padTop + plotH * frac;
          const pVal = maxP - span * frac;
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 3"
              />
              <text
                x={width - padRight + 8}
                y={y + 4}
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
              >
                {pVal > 100 ? pVal.toFixed(2) : pVal.toFixed(4)}
              </text>
            </g>
          );
        })}

        {/* Shaded SMC Zones (FVG / Order Block) */}
        {showZones &&
          smcZones.map((zone) => {
            const yTop = yOf(Math.max(zone.zoneLow, zone.zoneHigh));
            const yBot = yOf(Math.min(zone.zoneLow, zone.zoneHigh));
            const rectH = Math.max(6, yBot - yTop);
            const isFvg = zone.code === 'FVG';
            return (
              <g key={zone.id}>
                <rect
                  x={padLeft + plotW * 0.48}
                  y={yTop}
                  width={plotW * 0.52}
                  height={rectH}
                  fill={isFvg ? 'rgba(255, 215, 0, 0.13)' : 'rgba(56, 189, 248, 0.13)'}
                  stroke={isFvg ? 'rgba(255, 215, 0, 0.45)' : 'rgba(56, 189, 248, 0.45)'}
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <text
                  x={padLeft + plotW * 0.5}
                  y={Math.max(padTop + 12, yTop - 4)}
                  fill={isFvg ? '#FFD700' : '#38BDF8'}
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  {zone.code} ({zone.expectedDirection.toUpperCase()})
                </text>
              </g>
            );
          })}

        {/* Key Support / Resistance Horizontal Lines */}
        {showLevels &&
          levels.map((lvl) => {
            const y = yOf(lvl.price);
            const color =
              lvl.kind === 'resistance'
                ? '#EF4444'
                : lvl.kind === 'support'
                ? '#10B981'
                : '#FFD700';
            return (
              <g key={lvl.label}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke={color}
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  opacity="0.82"
                />
                <rect
                  x={width - padRight + 4}
                  y={y - 9}
                  width={76}
                  height={18}
                  rx="4"
                  fill={color}
                />
                <text
                  x={width - padRight + 42}
                  y={y + 3.5}
                  textAnchor="middle"
                  fill="#090B0E"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {lvl.price > 100 ? lvl.price.toFixed(2) : lvl.price.toFixed(4)}
                </text>
              </g>
            );
          })}

        {/* Candlesticks */}
        {slice.map((c, idx) => {
          const cx = padLeft + idx * xStep + xStep / 2;
          const isUp = c.close >= c.open;
          const color = isUp ? '#10B981' : '#EF4444';
          const yHigh = yOf(c.high);
          const yLow = yOf(c.low);
          const yOpen = yOf(c.open);
          const yClose = yOf(c.close);
          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(2, Math.abs(yOpen - yClose));

          return (
            <g key={c.time}>
              <line x1={cx} x2={cx} y1={yHigh} y2={yLow} stroke={color} strokeWidth="1.2" />
              <rect
                x={cx - candleW / 2}
                y={bodyTop}
                width={candleW}
                height={bodyH}
                fill={color}
                rx="1"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function MarketAnalysisView() {
  const storeSymbol = useAppStore((s) => s.currentSymbol);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const account = useAccountSummary();

  const [symbol, setSymbol] = useState<string>(storeSymbol || 'XAUUSD');
  const [timeframe, setTimeframe] = useState<Timeframe>('1H');
  const [analysisType, setAnalysisType] = useState<MarketAnalysisType>('Multi-Factor');
  const [showLevels, setShowLevels] = useState(true);
  const [showZones, setShowZones] = useState(true);

  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [loadingTrade, setLoadingTrade] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [report, setReport] = useState<MarketAnalysisReport | null>(null);
  const [tradeSuggestion, setTradeSuggestion] = useState<TradeSuggestion | null>(null);
  const [patternScan, setPatternScan] = useState<PatternRecognitionReport | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderPreset, setOrderPreset] = useState<PlaceOrderInitialValues | undefined>(undefined);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Instant local quantitative preview before or alongside AI run
  const localPreview = useMemo(
    () => detectChartPatterns({ symbol, timeframe }),
    [symbol, timeframe]
  );

  const localLevels = useMemo(() => {
    const c = localPreview.candles.slice(-40);
    const hi = Math.max(...c.map((x) => x.high));
    const lo = Math.min(...c.map((x) => x.low));
    const pivot = Number(((hi + lo + localPreview.spotPrice) / 3).toFixed(2));
    return [
      { label: 'R1 Resistance', price: hi, kind: 'resistance' as const, strength: 'Strong' as const },
      { label: 'Equilibrium Pivot', price: pivot, kind: 'pivot' as const, strength: 'Moderate' as const },
      { label: 'S1 Support', price: lo, kind: 'support' as const, strength: 'Strong' as const },
    ];
  }, [localPreview]);

  const activeCandles = report?.candles ?? localPreview.candles;
  const activeLevels = report?.keyLevels ?? localLevels;
  const activePatterns = patternScan?.patterns ?? report?.patterns ?? localPreview.patterns;
  const activeSpot = report?.spotPrice ?? localPreview.spotPrice;

  const runAnalysis = useCallback(async () => {
    setLoadingAnalysis(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/market-analysis', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ symbol, timeframe, analysisType }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to run AI market analysis.');
      }
      setReport(data as MarketAnalysisReport);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to run AI market analysis.');
    } finally {
      setLoadingAnalysis(false);
    }
  }, [symbol, timeframe, analysisType]);

  const runTradeEngine = useCallback(async () => {
    setLoadingTrade(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/trade-suggestions', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          symbol,
          timeframe,
          accountBalance: account.balance,
          accountEquity: account.equity,
          maxRiskPct: 1.0,
          minRiskReward: 2.0,
          avoidHighImpactNews: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to generate trade setup.');
      }
      setTradeSuggestion(data as TradeSuggestion);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate trade setup.');
    } finally {
      setLoadingTrade(false);
    }
  }, [symbol, timeframe, account.balance, account.equity]);

  const runPatternAI = useCallback(async () => {
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/patterns', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ symbol, timeframe }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Pattern recognition AI error.');
      }
      setPatternScan(data as PatternRecognitionReport);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pattern recognition AI error.');
    }
  }, [symbol, timeframe]);

  const exportPdf = useCallback(async () => {
    const payload: MarketAnalysisReport = report ?? {
      id: `ANL-LOCAL`,
      symbol,
      timeframe,
      analysisType,
      spotPrice: activeSpot,
      trendDirection: 'neutral',
      suggestedAction: 'Wait',
      confidence: 76,
      aiAnalysisText: `Quantitative structure scan for ${symbol} (${timeframe}). Support near $${localLevels[2].price}, resistance near $${localLevels[0].price}.`,
      keyTakeaways: activePatterns.slice(0, 3).map((p) => `${p.name}: ${p.description}`),
      keyLevels: activeLevels,
      patterns: activePatterns,
      candles: activeCandles,
      indicators: {
        sma20: activeSpot,
        ema50: activeSpot,
        rsi14: 54,
        macdHistogram: 0.4,
        bbUpper: activeLevels[0].price,
        bbLower: activeLevels[2].price,
      },
      generatedAt: new Date().toISOString(),
    };

    setLoadingPdf(true);
    try {
      const resp = await fetch('/api/ai/market-analysis/pdf', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        throw new Error('Failed to export PDF report.');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PropPayouts Dashboard-${symbol}-${timeframe}-Analysis.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setLoadingPdf(false);
    }
  }, [report, symbol, timeframe, analysisType, activeSpot, localLevels, activePatterns, activeLevels, activeCandles]);

  const exportPng = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#090B0E';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`PropPayouts Dashboard AI Chart — ${symbol} (${timeframe} · ${analysisType}) · Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate`, 24, 30);
        ctx.drawImage(img, 24, 48, 912, 352);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `PropPayouts Dashboard-${symbol}-${timeframe}-Chart.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [symbol, timeframe, analysisType]);

  const openTradeFromSuggestion = (s: TradeSuggestion) => {
    setOrderPreset({
      symbol: s.symbol,
      side: s.side,
      orderType: s.orderType,
      quantity: s.positionSizeLots,
      slTpMode: 'price',
      stopLossInput: s.stopLoss,
      takeProfitInput: s.tp2,
    });
    setOrderModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Market Analysis &amp; SMC Pattern Scanner
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              OpenRouter institutional analysis, structural zones (BOS / CHoCH / FVG / OB), and FTMO trade setups
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors"
            >
              <FileImage className="h-3.5 w-3.5" />
              <span>Export PNG</span>
            </button>
            <button
              type="button"
              disabled={loadingPdf}
              onClick={() => void exportPdf()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors disabled:opacity-60"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{loadingPdf ? 'Generating PDF…' : 'Export PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('terminal')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors"
            >
              <CandlestickChart className="h-3.5 w-3.5" />
              <span>Terminal</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Symbol
            </label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              {SYMBOLS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Timeframe
            </label>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 dark:bg-[#0D1016] p-1 border border-slate-200 dark:border-[#2a2a2a]">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    'py-1 rounded text-xs font-mono font-medium transition-colors',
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

          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Analysis Lens
            </label>
            <select
              value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value as MarketAnalysisType)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#0D1016] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              {ANALYSIS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={loadingAnalysis}
            onClick={() => void runAnalysis()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] transition-colors disabled:opacity-60"
          >
            {loadingAnalysis ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{loadingAnalysis ? 'Analyzing…' : 'Run AI Analysis'}</span>
          </button>

          <button
            type="button"
            disabled={loadingTrade}
            onClick={() => void runTradeEngine()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#FFD700]/60 bg-[#FFD700]/10 hover:bg-[#FFD700]/20 px-4 py-2 text-xs font-semibold text-[#B45309] dark:text-[#FFD700] transition-colors disabled:opacity-60"
          >
            {loadingTrade ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{loadingTrade ? 'Sizing…' : 'Suggest FTMO Trade'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Annotated Chart + Summary KPI Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono font-semibold text-sm text-slate-900 dark:text-slate-100 tabular-nums">
              {symbol} · {activeSpot > 100 ? `$${activeSpot.toFixed(2)}` : activeSpot.toFixed(4)}
            </span>
            <span className="text-slate-400">·</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 font-semibold',
                report?.trendDirection === 'bullish'
                  ? 'text-emerald-500'
                  : report?.trendDirection === 'bearish'
                  ? 'text-red-500'
                  : 'text-amber-500'
              )}
            >
              {report?.trendDirection === 'bearish' ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5" />
              )}
              {(report?.trendDirection ?? 'structural').toUpperCase()} BIAS
            </span>
            {report && (
              <>
                <span className="text-slate-400">·</span>
                <span className="font-semibold text-[#B45309] dark:text-[#FFD700]">
                  Action: {report.suggestedAction}
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  Confidence {report.confidence}%
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showLevels}
                onChange={(e) => setShowLevels(e.target.checked)}
                className="accent-[#FFD700]"
              />
              <span>S/R Levels</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showZones}
                onChange={(e) => setShowZones(e.target.checked)}
                className="accent-[#FFD700]"
              />
              <span>SMC Zones (FVG/OB)</span>
            </label>
          </div>
        </div>

        <AnnotatedPriceChart
          candles={activeCandles}
          levels={activeLevels}
          patterns={activePatterns}
          showLevels={showLevels}
          showZones={showZones}
          svgRef={svgRef}
        />
      </section>

      {/* AI Commentary + Key Levels + FTMO Trade Suggestion */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#FFD700]" />
                <span>AI Market Thesis ({analysisType})</span>
              </h2>
              {report?.model && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {report.provider} · {report.model}
                </span>
              )}
            </div>

            {report ? (
              <div className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <p className="whitespace-pre-line">{report.aiAnalysisText}</p>
                <div className="pt-2 border-t border-slate-200 dark:border-[#1E2430] space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Key Institutional Takeaways
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {report.keyTakeaways.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="py-6 text-xs text-slate-500 dark:text-slate-400">
                Click <strong className="text-slate-700 dark:text-slate-200">Run AI Analysis</strong> above to synthesize live {symbol} ({timeframe}) structure, key levels, and institutional execution commentary via OpenRouter.
              </div>
            )}
          </section>

          {/* Pattern Recognition Table (SMC + Classical) */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#FFD700]" />
                <span>Detected SMC &amp; Classical Patterns</span>
              </h2>
              <button
                type="button"
                onClick={() => void runPatternAI()}
                className="text-xs font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
              >
                AI Pattern Synthesis
              </button>
            </div>

            {patternScan?.aiSummary && (
              <p className="rounded-lg bg-slate-50 dark:bg-[#0D1016] border border-slate-200 dark:border-[#1E2430] p-3 text-xs text-slate-700 dark:text-slate-300">
                {patternScan.aiSummary}
              </p>
            )}

            <div className="divide-y divide-slate-200 dark:divide-[#1E2430]">
              {activePatterns.map((pat) => (
                <div key={pat.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                      <span className="font-mono text-[11px] text-[#B45309] dark:text-[#FFD700]">
                        {pat.category} · {pat.code}
                      </span>
                      <span>{pat.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {pat.description}
                    </p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums space-y-0.5">
                    <div
                      className={cn(
                        'font-semibold',
                        pat.expectedDirection === 'bullish'
                          ? 'text-emerald-500'
                          : pat.expectedDirection === 'bearish'
                          ? 'text-red-500'
                          : 'text-amber-500'
                      )}
                    >
                      {pat.confidence}% · {pat.expectedDirection.toUpperCase()}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Target {pat.targetPrice} · Inv {pat.invalidationLevel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Key Price Levels + FTMO Trade Suggestion Engine */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Target className="h-4 w-4 text-[#FFD700]" />
              <span>Key Support &amp; Resistance Levels</span>
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-[#1E2430] text-xs">
              {activeLevels.map((lvl) => (
                <div key={lvl.label} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {lvl.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {lvl.kind} · {lvl.strength} zone
                    </div>
                  </div>
                  <span
                    className={cn(
                      'font-mono font-semibold tabular-nums',
                      lvl.kind === 'resistance'
                        ? 'text-red-500'
                        : lvl.kind === 'support'
                        ? 'text-emerald-500'
                        : 'text-[#D97706] dark:text-[#FFD700]'
                    )}
                  >
                    {lvl.price > 100 ? `$${lvl.price.toFixed(2)}` : lvl.price.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#FFD700]" />
                <span>FTMO Trade Suggestion Engine</span>
              </h2>
              {tradeSuggestion && (
                <span className="font-mono text-xs font-semibold text-[#D97706] dark:text-[#FFD700]">
                  R:R 1 : {tradeSuggestion.riskRewardRatio.toFixed(2)}
                </span>
              )}
            </div>

            {tradeSuggestion ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      tradeSuggestion.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                    )}
                  >
                    {tradeSuggestion.side} {tradeSuggestion.symbol} · {tradeSuggestion.positionSizeLots.toFixed(2)} lots
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {tradeSuggestion.confidence}% conf · {tradeSuggestion.expectedDuration}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono tabular-nums">
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">Entry</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {tradeSuggestion.entryPrice}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">Stop Loss</div>
                    <div className="font-semibold text-red-500">{tradeSuggestion.stopLoss}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">Risk ({tradeSuggestion.riskPct}%)</div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      ${tradeSuggestion.riskAmountUsd.toFixed(0)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">TP1</div>
                    <div className="font-semibold text-emerald-500">{tradeSuggestion.tp1}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">TP2 (Primary)</div>
                    <div className="font-semibold text-emerald-500">{tradeSuggestion.tp2}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#0D1016] p-2.5 border border-slate-200 dark:border-[#1E2430]">
                    <div className="font-sans text-[10px] text-slate-500">TP3</div>
                    <div className="font-semibold text-emerald-500">{tradeSuggestion.tp3}</div>
                  </div>
                </div>

                <div className="space-y-1 text-slate-600 dark:text-slate-300">
                  <div>
                    <strong className="text-slate-900 dark:text-slate-100">SL Reasoning:</strong>{' '}
                    {tradeSuggestion.slReasoning}
                  </div>
                  <div>
                    <strong className="text-slate-900 dark:text-slate-100">Setup Thesis:</strong>{' '}
                    {tradeSuggestion.rationale}
                  </div>
                </div>

                <ul className="space-y-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {tradeSuggestion.ftmoNotes.map((note, idx) => (
                    <li key={idx}>• {note}</li>
                  ))}
                  {tradeSuggestion.newsWarning && (
                    <li className="text-amber-600 dark:text-[#FFA500]">
                      • News Filter ({tradeSuggestion.newsFilterStatus}): {tradeSuggestion.newsWarning}
                    </li>
                  )}
                </ul>

                <button
                  type="button"
                  onClick={() => openTradeFromSuggestion(tradeSuggestion)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] transition-colors"
                >
                  <Download className="h-3.5 w-3.5 rotate-180" />
                  <span>Execute in Order Ticket</span>
                </button>
              </div>
            ) : (
              <div className="py-6 text-xs text-slate-500 dark:text-slate-400">
                Click <strong className="text-slate-700 dark:text-slate-200">Suggest FTMO Trade</strong> to generate a sized setup with min 1:2 R:R, max 1% risk, TP1/TP2/TP3 targets, and high-impact macro event filtering.
              </div>
            )}
          </section>
        </div>
      </div>

      <PlaceOrderModal
        open={orderModalOpen}
        onOpenChange={setOrderModalOpen}
        initialValues={orderPreset}
      />
    </div>
  );
}
