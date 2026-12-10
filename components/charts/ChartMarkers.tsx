'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createSeriesMarkers,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { ArrowDown, ArrowUp, Flag } from 'lucide-react';
import type { ChartMarkerItem } from '@/components/charts/chart-types';
import { isChartObjectDisposed } from '@/lib/chartLifecycle';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface PriceLevelLine {
  id: string;
  price: number;
  title: string;
  kind: 'sl' | 'tp' | 'entry';
}

export interface ChartMarkersProps {
  chart: IChartApi | null;
  series: ISeriesApi<SeriesType, Time> | null;
  markers: ChartMarkerItem[];
  priceLines: PriceLevelLine[];
  visible: boolean;
  onSelectMarker?: (marker: ChartMarkerItem) => void;
}

interface ProjectedMarker {
  marker: ChartMarkerItem;
  x: number;
  y: number;
}

export function ChartMarkers({
  chart,
  series,
  markers,
  priceLines,
  visible,
  onSelectMarker,
}: ChartMarkersProps) {
  const markersPluginRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const priceLineRefs = useRef<IPriceLine[]>([]);
  const rafRef = useRef<number | null>(null);

  const [projected, setProjected] = useState<ProjectedMarker[]>([]);
  const [hovered, setHovered] = useState<ProjectedMarker | null>(null);

  // Sync native Lightweight Charts markers & SL/TP horizontal price lines
  useEffect(() => {
    if (
      !chart ||
      !series ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(series)
    ) {
      return;
    }

    // Clean previous price lines
    for (const line of priceLineRefs.current) {
      if (isChartObjectDisposed(series) || isChartObjectDisposed(chart)) break;
      try {
        series.removePriceLine(line);
      } catch {
        // Series may have been destroyed during chart rebuild
      }
    }
    priceLineRefs.current = [];

    if (!visible) {
      if (markersPluginRef.current && !isChartObjectDisposed(series)) {
        try {
          markersPluginRef.current.setMarkers([]);
        } catch {
          // Ignore if disposed
        }
      }
      return;
    }

    const nativeMarkers: SeriesMarker<Time>[] = markers
      .filter((m) => m.kind === 'trade-buy' || m.kind === 'trade-sell')
      .map((m): SeriesMarker<Time> => ({
        time: m.time as UTCTimestamp,
        position: m.kind === 'trade-buy' ? 'belowBar' : 'aboveBar',
        color: m.kind === 'trade-buy' ? '#10B981' : '#EF4444',
        shape: m.kind === 'trade-buy' ? 'arrowUp' : 'arrowDown',
        text: m.direction ?? (m.kind === 'trade-buy' ? 'BUY' : 'SELL'),
      }))
      .sort((a, b) => Number(a.time) - Number(b.time));

    if (!markersPluginRef.current) {
      markersPluginRef.current = createSeriesMarkers(series, nativeMarkers);
    } else {
      markersPluginRef.current.setMarkers(nativeMarkers);
    }

    for (const lvl of priceLines) {
      const color =
        lvl.kind === 'sl'
          ? '#EF4444'
          : lvl.kind === 'tp'
          ? '#10B981'
          : '#FFD700';
      const line = series.createPriceLine({
        price: lvl.price,
        color,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: lvl.title,
      });
      priceLineRefs.current.push(line);
    }

    return () => {
      if (!isChartObjectDisposed(series) && !isChartObjectDisposed(chart)) {
        for (const line of priceLineRefs.current) {
          try {
            series.removePriceLine(line);
          } catch {
            // Ignore cleanup when series already disposed
          }
        }
      }
      priceLineRefs.current = [];
    };
  }, [chart, series, markers, priceLines, visible]);

  // Dispose markers plugin on unmount / series change
  useEffect(() => {
    return () => {
      if (markersPluginRef.current) {
        if (!isChartObjectDisposed(series) && !isChartObjectDisposed(chart)) {
          try {
            markersPluginRef.current.detach();
          } catch {
            // Ignore if chart already removed
          }
        }
        markersPluginRef.current = null;
      }
    };
  }, [chart, series]);

  // Project interactive AI diamond, News flag, and clickable Trade badges via rAF
  const recomputePositions = useCallback(() => {
    if (
      !chart ||
      !series ||
      !visible ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(series)
    ) {
      setProjected([]);
      return;
    }

    const timeScale = chart.timeScale();
    const next: ProjectedMarker[] = [];

    for (const marker of markers) {
      const x = timeScale.timeToCoordinate(marker.time as UTCTimestamp);
      const y = series.priceToCoordinate(marker.price);
      if (x === null || y === null) continue;
      if (x < -10 || y < -10) continue;
      next.push({ marker, x: Number(x), y: Number(y) });
    }

    setProjected(next);
  }, [chart, series, markers, visible]);

  useEffect(() => {
    if (
      !chart ||
      !series ||
      !visible ||
      isChartObjectDisposed(chart) ||
      isChartObjectDisposed(series)
    ) {
      setProjected([]);
      return;
    }

    const schedule = () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        recomputePositions();
      });
    };

    schedule();
    const timeScale = chart.timeScale();
    timeScale.subscribeVisibleLogicalRangeChange(schedule);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!isChartObjectDisposed(chart)) {
        try {
          timeScale.unsubscribeVisibleLogicalRangeChange(schedule);
        } catch {
          // Chart already destroyed
        }
      }
    };
  }, [chart, series, visible, recomputePositions]);

  if (!visible || projected.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {projected.map(({ marker, x, y }) => {
        const isBuy = marker.kind === 'trade-buy';
        const isSell = marker.kind === 'trade-sell';
        const isSignal = marker.kind === 'ai-signal';
        const isNews = marker.kind === 'news';

        return (
          <button
            key={marker.id}
            type="button"
            style={{
              left: `${x}px`,
              top: `${isNews ? Math.max(24, y + 26) : y}px`,
            }}
            onMouseEnter={() => setHovered({ marker, x, y })}
            onMouseLeave={() => setHovered((prev) => (prev?.marker.id === marker.id ? null : prev))}
            onClick={(e) => {
              e.stopPropagation();
              onSelectMarker?.(marker);
            }}
            aria-label={`${marker.title} at ${formatPrice(marker.price)}`}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700] transition-transform hover:scale-125"
          >
            {isSignal && (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="drop-shadow"
              >
                <polygon
                  points="8,1 15,8 8,15 1,8"
                  fill="#FFD700"
                  stroke="#090B0E"
                  strokeWidth="1.2"
                />
              </svg>
            )}

            {isNews && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/90 text-[#090B0E] shadow-md border border-[#090B0E]/40">
                <Flag className="h-3 w-3" aria-hidden="true" />
              </span>
            )}

            {(isBuy || isSell) && (
              <span
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full border border-[#090B0E]/50 shadow',
                  isBuy
                    ? 'bg-emerald-500 text-white'
                    : 'bg-red-500 text-white'
                )}
              >
                {isBuy ? (
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                )}
              </span>
            )}
          </button>
        );
      })}

      {/* Hover Tooltip */}
      {hovered && (
        <div
          role="tooltip"
          style={{
            left: `${Math.max(12, hovered.x + 12)}px`,
            top: `${Math.max(12, hovered.y - 44)}px`,
          }}
          className="pointer-events-none absolute z-30 w-56 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white/95 dark:bg-[#14171F]/95 p-2.5 shadow-2xl backdrop-blur-xs text-xs"
        >
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {hovered.marker.title}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {hovered.marker.subtitle}
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#D97706] dark:text-[#FFD700]">
            <span>Level: ${formatPrice(hovered.marker.price)}</span>
            {hovered.marker.signalPayload && (
              <span className="font-sans text-[10px] text-slate-400">
                Click for details
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
