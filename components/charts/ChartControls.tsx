'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AreaChart,
  BarChart2,
  Camera,
  ChevronDown,
  LineChart,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer,
  Percent,
  RotateCcw,
  Settings2,
  SkipForward,
  Square,
  Trash2,
  TrendingUp,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Timeframe } from '@/types/trading';
import type {
  ChartSettings,
  ChartType,
  DrawingTool,
  IndicatorConfig,
} from '@/components/charts/chart-types';
import { cn } from '@/lib/utils';

export interface ChartControlsProps {
  timeframe: Timeframe;
  onTimeframeChange: (tf: Timeframe) => void;
  chartType: ChartType;
  onChartTypeChange: (type: ChartType) => void;
  indicators: IndicatorConfig;
  onToggleIndicator: (key: keyof IndicatorConfig) => void;
  drawingTool: DrawingTool;
  onDrawingToolChange: (tool: DrawingTool) => void;
  drawingCount: number;
  onClearDrawings: () => void;
  settings: ChartSettings;
  onUpdateSettings: (partial: Partial<ChartSettings>) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onGoToLatest: () => void;
  onScreenshot: () => void;
}

const TIMEFRAMES: Array<{ label: string; value: Timeframe }> = [
  { label: '1m', value: '1m' },
  { label: '5m', value: '5m' },
  { label: '15m', value: '15m' },
  { label: '1h', value: '1H' },
  { label: '4h', value: '4H' },
  { label: '1D', value: '1D' },
  { label: '1W', value: '1W' },
];

const INDICATOR_ITEMS: Array<{
  key: keyof IndicatorConfig;
  label: string;
  swatch: string;
}> = [
  { key: 'sma20', label: 'SMA 20', swatch: '#FFD700' },
  { key: 'sma50', label: 'SMA 50', swatch: '#38BDF8' },
  { key: 'sma200', label: 'SMA 200', swatch: '#A855F7' },
  { key: 'ema20', label: 'EMA 20', swatch: '#F59E0B' },
  { key: 'ema50', label: 'EMA 50', swatch: '#22D3EE' },
  { key: 'ema200', label: 'EMA 200', swatch: '#EC4899' },
  { key: 'bollinger', label: 'Bollinger Bands (20,2)', swatch: '#64748B' },
  { key: 'rsi', label: 'RSI (14) Pane', swatch: '#F97316' },
  { key: 'macd', label: 'MACD (12,26,9) Pane', swatch: '#10B981' },
  { key: 'volumeProfile', label: 'Volume Profile Overlay', swatch: '#EAB308' },
];

export function ChartControls({
  timeframe,
  onTimeframeChange,
  chartType,
  onChartTypeChange,
  indicators,
  onToggleIndicator,
  drawingTool,
  onDrawingToolChange,
  drawingCount,
  onClearDrawings,
  settings,
  onUpdateSettings,
  isFullscreen,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  onResetView,
  onGoToLatest,
  onScreenshot,
}: ChartControlsProps) {
  const [openMenu, setOpenMenu] = useState<'indicators' | 'settings' | null>(
    null
  );
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        toolbarRef.current &&
        !toolbarRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const activeIndicatorCount = Object.values(indicators).filter(Boolean).length;

  return (
    <div
      ref={toolbarRef}
      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-[#1E2430] bg-slate-50/70 dark:bg-[#0D1016]"
    >
      {/* Left: Timeframes & Chart Type */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Chart timeframe selector"
          className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]"
        >
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.value}
              type="button"
              onClick={() => onTimeframeChange(tf.value)}
              className={cn(
                'px-2 py-1 rounded-md font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                timeframe === tf.value
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              {tf.label}
            </button>
          ))}
        </div>

        {/* Chart Type Toggle */}
        <div
          role="group"
          aria-label="Chart series type"
          className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]"
        >
          {[
            { type: 'candlestick' as ChartType, label: 'Candle', icon: BarChart2 },
            { type: 'line' as ChartType, label: 'Line', icon: LineChart },
            { type: 'area' as ChartType, label: 'Area', icon: AreaChart },
          ].map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => onChartTypeChange(type)}
              title={`${label} chart`}
              aria-label={`${label} chart`}
              className={cn(
                'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                chartType === type
                  ? 'bg-white dark:bg-[#1F2530] text-[#D97706] dark:text-[#FFD700] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Indicators Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenMenu((prev) => (prev === 'indicators' ? null : 'indicators'))
            }
            aria-expanded={openMenu === 'indicators'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0',
              activeIndicatorCount > 0
                ? 'border-[#FFD700]/50 bg-[#FFD700]/10 text-[#B45309] dark:text-[#FFD700]'
                : 'border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-700 dark:text-slate-300'
            )}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Indicators ({activeIndicatorCount})</span>
            <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
          </button>

          {openMenu === 'indicators' && (
            <div className="absolute left-0 z-40 mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#161920] p-2 shadow-2xl space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#242834]">
                Technical Overlays &amp; Panes
              </div>
              {INDICATOR_ITEMS.map((item) => {
                const checked = indicators[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.04] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleIndicator(item.key)}
                        className="rounded accent-[#FFD700]"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.swatch }}
                      aria-hidden="true"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Center/Right: Drawing Tools & Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Drawing Tools */}
        <div
          role="group"
          aria-label="Chart drawing tools"
          className="flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]"
        >
          {[
            { tool: 'none' as DrawingTool, label: 'Pointer', icon: MousePointer },
            { tool: 'trendline' as DrawingTool, label: 'Trend Line', icon: TrendingUp },
            { tool: 'horizontal' as DrawingTool, label: 'Horizontal S/R', icon: Minus },
            { tool: 'fibonacci' as DrawingTool, label: 'Fibonacci Retracement', icon: Percent },
            { tool: 'rectangle' as DrawingTool, label: 'Rectangle Zone', icon: Square },
          ].map(({ tool, label, icon: Icon }) => (
            <button
              key={tool}
              type="button"
              onClick={() => onDrawingToolChange(tool)}
              title={label}
              aria-label={label}
              aria-pressed={drawingTool === tool}
              className={cn(
                'p-1.5 rounded-md transition-colors',
                drawingTool === tool
                  ? 'bg-[#FFD700] text-[#090B0E]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}

          {drawingCount > 0 && (
            <button
              type="button"
              onClick={onClearDrawings}
              title={`Clear ${drawingCount} drawing(s)`}
              aria-label="Clear all drawings"
              className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Zoom / Reset / Latest / Screenshot / Settings / Fullscreen */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom in"
            aria-label="Zoom in chart"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom out"
            aria-label="Zoom out chart"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            title="Reset view"
            aria-label="Reset chart zoom"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onGoToLatest}
            title="Go to latest bar"
            aria-label="Scroll to latest bar"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onScreenshot}
            title="Download chart screenshot"
            aria-label="Take chart screenshot"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            <Camera className="h-3.5 w-3.5" />
          </button>

          {/* Chart Appearance Settings */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === 'settings' ? null : 'settings'))
              }
              title="Chart settings"
              aria-label="Chart settings"
              aria-expanded={openMenu === 'settings'}
              className={cn(
                'p-1.5 rounded-lg border transition-colors',
                openMenu === 'settings'
                  ? 'border-[#FFD700] bg-[#FFD700]/10 text-[#FFD700]'
                  : 'border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50'
              )}
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>

            {openMenu === 'settings' && (
              <div className="absolute right-0 z-40 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#161920] p-3 shadow-2xl space-y-3 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-100 pb-1 border-b border-slate-200 dark:border-[#242834]">
                  Chart Appearance
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Bullish Color</span>
                  <input
                    type="color"
                    aria-label="Bullish candle color"
                    value={settings.upColor}
                    onChange={(e) => onUpdateSettings({ upColor: e.target.value })}
                    className="h-6 w-9 cursor-pointer rounded border border-slate-300 dark:border-[#2a2a2a] bg-transparent"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Bearish Color</span>
                  <input
                    type="color"
                    aria-label="Bearish candle color"
                    value={settings.downColor}
                    onChange={(e) => onUpdateSettings({ downColor: e.target.value })}
                    className="h-6 w-9 cursor-pointer rounded border border-slate-300 dark:border-[#2a2a2a] bg-transparent"
                  />
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600 dark:text-slate-300">Show Grid Lines</span>
                  <input
                    type="checkbox"
                    checked={settings.showGrid}
                    onChange={(e) => onUpdateSettings({ showGrid: e.target.checked })}
                    className="rounded accent-[#FFD700]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600 dark:text-slate-300">Show Volume Bars</span>
                  <input
                    type="checkbox"
                    checked={settings.showVolume}
                    onChange={(e) => onUpdateSettings({ showVolume: e.target.checked })}
                    className="rounded accent-[#FFD700]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600 dark:text-slate-300">Show Trade &amp; AI Markers</span>
                  <input
                    type="checkbox"
                    checked={settings.showMarkers}
                    onChange={(e) => onUpdateSettings({ showMarkers: e.target.checked })}
                    className="rounded accent-[#FFD700]"
                  />
                </label>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen chart'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#12161E] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#FFD700]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
