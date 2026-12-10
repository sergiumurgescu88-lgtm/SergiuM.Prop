'use client';

import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Card } from '@/components/ui/Card';
import { useTradingStore } from '@/hooks/useTradingStore';
import { generateHistoricalCandles } from '@/lib/market-engine';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

type ManualTool = 'none' | 'order-block' | 'liquidity';

interface StructureBreak {
  id: string;
  kind: 'BOS' | 'CHoCH';
  direction: 'bullish' | 'bearish';
  fromIdx: number;
  toIdx: number;
  price: number;
}

interface ZoneBox {
  id: string;
  kind: 'OB' | 'FVG';
  bias: 'bullish' | 'bearish';
  startIdx: number;
  endIdx: number;
  high: number;
  low: number;
}

interface LiquidityLine {
  id: string;
  label: string;
  price: number;
  startIdx: number;
  bias: 'bsl' | 'ssl';
}

interface ManualAnnotation {
  id: string;
  tool: Exclude<ManualTool, 'none'>;
  idx1: number;
  price1: number;
  idx2?: number;
  price2?: number;
}

export function MarketStructure() {
  const quote = useTradingStore((s) => s.quote);
  const timeframe = useTradingStore((s) => s.timeframe);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [showBreaks, setShowBreaks] = useState(true);
  const [showOrderBlocks, setShowOrderBlocks] = useState(true);
  const [showFvg, setShowFvg] = useState(true);
  const [showLiquidity, setShowLiquidity] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const [manualTool, setManualTool] = useState<ManualTool>('none');
  const [manualDraft, setManualDraft] = useState<{ idx: number; price: number } | null>(
    null
  );
  const [manualItems, setManualItems] = useState<ManualAnnotation[]>([]);

  const candles = useMemo(
    () => generateHistoricalCandles(timeframe, 84, quote.mid),
    [timeframe, quote.mid]
  );

  // Smart Money Concepts auto-detection algorithm
  const smc = useMemo(() => {
    const breaks: StructureBreak[] = [];
    const orderBlocks: ZoneBox[] = [];
    const fvgs: ZoneBox[] = [];
    const liquidityPools: LiquidityLine[] = [];

    if (candles.length < 12) {
      return { breaks, orderBlocks, fvgs, liquidityPools };
    }

    const swingHighs: Array<{ idx: number; price: number }> = [];
    const swingLows: Array<{ idx: number; price: number }> = [];

    for (let i = 2; i < candles.length - 2; i++) {
      const c = candles[i];
      if (
        c.high > candles[i - 1].high &&
        c.high > candles[i - 2].high &&
        c.high > candles[i + 1].high &&
        c.high > candles[i + 2].high
      ) {
        swingHighs.push({ idx: i, price: c.high });
      }
      if (
        c.low < candles[i - 1].low &&
        c.low < candles[i - 2].low &&
        c.low < candles[i + 1].low &&
        c.low < candles[i + 2].low
      ) {
        swingLows.push({ idx: i, price: c.low });
      }

      // Fair Value Gap detection (3-candle imbalance)
      const prev = candles[i - 1];
      const next = candles[i + 1];
      if (prev.high < next.low && next.low - prev.high > 0.35) {
        fvgs.push({
          id: `fvg-bull-${i}`,
          kind: 'FVG',
          bias: 'bullish',
          startIdx: i - 1,
          endIdx: Math.min(candles.length - 1, i + 12),
          high: next.low,
          low: prev.high,
        });
      } else if (prev.low > next.high && prev.low - next.high > 0.35) {
        fvgs.push({
          id: `fvg-bear-${i}`,
          kind: 'FVG',
          bias: 'bearish',
          startIdx: i - 1,
          endIdx: Math.min(candles.length - 1, i + 12),
          high: prev.low,
          low: next.high,
        });
      }
    }

    // Detect BOS / CHoCH & Order Blocks from swing breaks
    let trend: 'bullish' | 'bearish' = 'bullish';
    let shPtr = 0;
    let slPtr = 0;

    for (let i = 6; i < candles.length; i++) {
      while (shPtr + 1 < swingHighs.length && swingHighs[shPtr + 1].idx < i - 1) {
        shPtr += 1;
      }
      while (slPtr + 1 < swingLows.length && swingLows[slPtr + 1].idx < i - 1) {
        slPtr += 1;
      }

      const activeHigh = swingHighs[shPtr];
      const activeLow = swingLows[slPtr];
      const c = candles[i];

      if (activeHigh && activeHigh.idx < i - 2 && c.close > activeHigh.price) {
        const isChoch = trend === 'bearish';
        breaks.push({
          id: `brk-h-${i}`,
          kind: isChoch ? 'CHoCH' : 'BOS',
          direction: 'bullish',
          fromIdx: activeHigh.idx,
          toIdx: i,
          price: activeHigh.price,
        });
        trend = 'bullish';

        // Find last bearish candle near swing origin for Bullish Order Block
        for (let b = activeHigh.idx + 1; b < i; b++) {
          if (candles[b].close < candles[b].open) {
            orderBlocks.push({
              id: `ob-bull-${b}`,
              kind: 'OB',
              bias: 'bullish',
              startIdx: b,
              endIdx: Math.min(candles.length - 1, b + 16),
              high: candles[b].high,
              low: candles[b].low,
            });
            break;
          }
        }
        shPtr = Math.min(swingHighs.length - 1, shPtr + 1);
      } else if (activeLow && activeLow.idx < i - 2 && c.close < activeLow.price) {
        const isChoch = trend === 'bullish';
        breaks.push({
          id: `brk-l-${i}`,
          kind: isChoch ? 'CHoCH' : 'BOS',
          direction: 'bearish',
          fromIdx: activeLow.idx,
          toIdx: i,
          price: activeLow.price,
        });
        trend = 'bearish';

        for (let b = activeLow.idx + 1; b < i; b++) {
          if (candles[b].close > candles[b].open) {
            orderBlocks.push({
              id: `ob-bear-${b}`,
              kind: 'OB',
              bias: 'bearish',
              startIdx: b,
              endIdx: Math.min(candles.length - 1, b + 16),
              high: candles[b].high,
              low: candles[b].low,
            });
            break;
          }
        }
        slPtr = Math.min(swingLows.length - 1, slPtr + 1);
      }
    }

    // Buy-side and Sell-side Liquidity pools at major highs/lows
    if (swingHighs.length > 0) {
      const topSwing = [...swingHighs].sort((a, b) => b.price - a.price)[0];
      liquidityPools.push({
        id: 'bsl-top',
        label: 'BSL Liquidity Pool',
        price: topSwing.price,
        startIdx: topSwing.idx,
        bias: 'bsl',
      });
    }
    if (swingLows.length > 0) {
      const botSwing = [...swingLows].sort((a, b) => a.price - b.price)[0];
      liquidityPools.push({
        id: 'ssl-bot',
        label: 'SSL Liquidity Pool',
        price: botSwing.price,
        startIdx: botSwing.idx,
        bias: 'ssl',
      });
    }

    return {
      breaks: breaks.slice(-6),
      orderBlocks: orderBlocks.slice(-4),
      fvgs: fvgs.slice(-5),
      liquidityPools,
    };
  }, [candles]);

  const svgWidth = 760;
  const svgHeight = 330;
  const chartRight = 685;
  const padTop = 18;
  const padBottom = 22;

  const { minP, maxP } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    return { minP: min, maxP: max };
  }, [candles]);

  const span = Math.max(1, maxP - minP);
  const xStep = chartRight / Math.max(1, candles.length);
  const xForIdx = (idx: number) => idx * xStep + xStep * 0.5;
  const yForPrice = (p: number) =>
    padTop + ((maxP - p) / span) * (svgHeight - padTop - padBottom);

  const toDomainPoint = (e: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const sy = ((e.clientY - rect.top) / rect.height) * svgHeight;

    const idx = Math.max(0, Math.min(candles.length - 1, Math.round(sx / xStep)));
    const ratio = (sy - padTop) / (svgHeight - padTop - padBottom);
    const price = Number((maxP - ratio * span).toFixed(2));
    return { idx, price };
  };

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (manualTool === 'none') return;
    const pt = toDomainPoint(e);
    if (!pt) return;

    if (manualTool === 'liquidity') {
      setManualItems((prev) => [
        ...prev,
        {
          id: `man-liq-${Date.now()}`,
          tool: 'liquidity',
          idx1: pt.idx,
          price1: pt.price,
        },
      ]);
      setManualTool('none');
      return;
    }

    if (!manualDraft) {
      setManualDraft(pt);
    } else {
      setManualItems((prev) => [
        ...prev,
        {
          id: `man-ob-${Date.now()}`,
          tool: 'order-block',
          idx1: manualDraft.idx,
          price1: manualDraft.price,
          idx2: pt.idx,
          price2: pt.price,
        },
      ]);
      setManualDraft(null);
      setManualTool('none');
    }
  };

  return (
    <Card
      title="Smart Money Concepts (BOS · CHoCH · OB · FVG)"
      subtitle="Automated market structure detection with manual order block and liquidity annotation"
      action={
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: 'none', label: 'Pointer' },
              { id: 'order-block', label: '+ Mark OB' },
              { id: 'liquidity', label: '+ Liquidity' },
            ] as Array<{ id: ManualTool; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setManualDraft(null);
                setManualTool(t.id);
              }}
              className={cn(
                'px-2.5 py-1 rounded-md font-medium transition-colors',
                manualTool === t.id
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'border border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-slate-300'
              )}
            >
              {t.label}
            </button>
          ))}
          {manualItems.length > 0 && (
            <button
              type="button"
              onClick={() => setManualItems([])}
              className="px-2 py-1 rounded-md text-red-500 hover:bg-red-500/10"
            >
              Clear ({manualItems.length})
            </button>
          )}
        </div>
      }
    >
      {/* Layer Toggles */}
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        {[
          { label: 'BOS / CHoCH', checked: showBreaks, set: setShowBreaks },
          { label: 'Order Blocks', checked: showOrderBlocks, set: setShowOrderBlocks },
          { label: 'Fair Value Gaps', checked: showFvg, set: setShowFvg },
          { label: 'Liquidity Pools', checked: showLiquidity, set: setShowLiquidity },
          { label: 'Labels', checked: showLabels, set: setShowLabels },
        ].map((item) => (
          <label key={item.label} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.set(e.target.checked)}
              className="rounded accent-[#FFD700]"
            />
            <span>{item.label}</span>
          </label>
        ))}

        {manualTool !== 'none' && (
          <span className="text-[#D97706] dark:text-[#FFD700] font-medium">
            {manualDraft ? 'Click opposite corner to finish zone' : 'Click chart to place'}
          </span>
        )}
      </div>

      {/* SMC SVG Chart */}
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#1E2430] bg-slate-50/40 dark:bg-[#0D1016]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          onClick={handleSvgClick}
          className={cn(
            'w-full h-80 select-none',
            manualTool !== 'none' && 'cursor-crosshair'
          )}
          role="img"
          aria-label="Smart Money Concepts market structure chart"
        >
          {/* Fair Value Gaps */}
          {showFvg &&
            smc.fvgs.map((z) => {
              const x1 = xForIdx(z.startIdx);
              const x2 = xForIdx(z.endIdx);
              const yTop = yForPrice(z.high);
              const yBot = yForPrice(z.low);
              return (
                <g key={z.id}>
                  <rect
                    x={x1}
                    y={yTop}
                    width={Math.max(12, x2 - x1)}
                    height={Math.max(4, yBot - yTop)}
                    fill={
                      z.bias === 'bullish'
                        ? 'rgba(56, 189, 248, 0.16)'
                        : 'rgba(245, 158, 11, 0.16)'
                    }
                    stroke={z.bias === 'bullish' ? '#38BDF8' : '#F59E0B'}
                    strokeOpacity={0.45}
                    strokeDasharray="3 3"
                  />
                  {showLabels && (
                    <text
                      x={x1 + 3}
                      y={yTop + 10}
                      fill={z.bias === 'bullish' ? '#38BDF8' : '#F59E0B'}
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      FVG
                    </text>
                  )}
                </g>
              );
            })}

          {/* Order Blocks */}
          {showOrderBlocks &&
            smc.orderBlocks.map((ob) => {
              const x1 = xForIdx(ob.startIdx);
              const x2 = xForIdx(ob.endIdx);
              const yTop = yForPrice(ob.high);
              const yBot = yForPrice(ob.low);
              const color = ob.bias === 'bullish' ? '#10B981' : '#EF4444';
              return (
                <g key={ob.id}>
                  <rect
                    x={x1}
                    y={yTop}
                    width={Math.max(18, x2 - x1)}
                    height={Math.max(6, yBot - yTop)}
                    fill={
                      ob.bias === 'bullish'
                        ? 'rgba(16, 185, 129, 0.18)'
                        : 'rgba(239, 68, 68, 0.18)'
                    }
                    stroke={color}
                    strokeWidth={1}
                  />
                  {showLabels && (
                    <text
                      x={x1 + 4}
                      y={yBot - 3}
                      fill={color}
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {ob.bias === 'bullish' ? '+OB' : '-OB'}
                    </text>
                  )}
                </g>
              );
            })}

          {/* Candlesticks */}
          {candles.map((c, idx) => {
            const cx = xForIdx(idx);
            const isUp = c.close >= c.open;
            const color = isUp ? '#10B981' : '#EF4444';
            const yTop = yForPrice(Math.max(c.open, c.close));
            const yBot = yForPrice(Math.min(c.open, c.close));
            return (
              <g key={c.time}>
                <line
                  x1={cx}
                  y1={yForPrice(c.high)}
                  x2={cx}
                  y2={yForPrice(c.low)}
                  stroke={color}
                  strokeWidth={1}
                />
                <rect
                  x={cx - Math.max(1.5, xStep * 0.28)}
                  y={yTop}
                  width={Math.max(3, xStep * 0.56)}
                  height={Math.max(2, yBot - yTop)}
                  fill={color}
                />
              </g>
            );
          })}

          {/* BOS & CHoCH Horizontal Structure Breaks */}
          {showBreaks &&
            smc.breaks.map((b) => {
              const x1 = xForIdx(b.fromIdx);
              const x2 = xForIdx(b.toIdx);
              const y = yForPrice(b.price);
              const color =
                b.kind === 'CHoCH'
                  ? '#FFD700'
                  : b.direction === 'bullish'
                  ? '#10B981'
                  : '#EF4444';
              return (
                <g key={b.id}>
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke={color}
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  {showLabels && (
                    <text
                      x={(x1 + x2) / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fill={color}
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {b.kind}
                    </text>
                  )}
                </g>
              );
            })}

          {/* Liquidity Pools */}
          {showLiquidity &&
            smc.liquidityPools.map((lp) => {
              const x1 = xForIdx(lp.startIdx);
              const y = yForPrice(lp.price);
              const color = lp.bias === 'bsl' ? '#38BDF8' : '#F97316';
              return (
                <g key={lp.id}>
                  <line
                    x1={x1}
                    y1={y}
                    x2={chartRight}
                    y2={y}
                    stroke={color}
                    strokeWidth={1.2}
                    strokeDasharray="2 3"
                  />
                  {showLabels && (
                    <text
                      x={chartRight - 6}
                      y={y - 4}
                      textAnchor="end"
                      fill={color}
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {lp.label} (${formatPrice(lp.price)})
                    </text>
                  )}
                </g>
              );
            })}

          {/* Manual User Annotations */}
          {manualItems.map((m) => {
            if (m.tool === 'liquidity') {
              const y = yForPrice(m.price1);
              return (
                <g key={m.id}>
                  <line
                    x1={xForIdx(m.idx1)}
                    y1={y}
                    x2={chartRight}
                    y2={y}
                    stroke="#FFD700"
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                  />
                  <text x={chartRight - 8} y={y - 4} textAnchor="end" fill="#FFD700" fontSize="9" fontFamily="monospace">
                    Manual Liq ${formatPrice(m.price1)}
                  </text>
                </g>
              );
            }

            if (m.idx2 === undefined || m.price2 === undefined) return null;
            const x = Math.min(xForIdx(m.idx1), xForIdx(m.idx2));
            const w = Math.max(12, Math.abs(xForIdx(m.idx2) - xForIdx(m.idx1)));
            const y = Math.min(yForPrice(m.price1), yForPrice(m.price2));
            const h = Math.max(8, Math.abs(yForPrice(m.price2) - yForPrice(m.price1)));
            return (
              <rect
                key={m.id}
                x={x}
                y={y}
                width={w}
                height={h}
                fill="rgba(255, 215, 0, 0.16)"
                stroke="#FFD700"
                strokeWidth={1.3}
              />
            );
          })}

          {/* Right Price Axis */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const p = maxP - t * span;
            const y = yForPrice(p);
            return (
              <text
                key={t}
                x={chartRight + 8}
                y={y + 3}
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
              >
                ${formatPrice(p)}
              </text>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}
