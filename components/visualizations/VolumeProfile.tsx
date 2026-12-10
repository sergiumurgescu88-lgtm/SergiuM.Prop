'use client';

import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { useTradingStore } from '@/hooks/useTradingStore';
import { generateHistoricalCandles } from '@/lib/market-engine';
import { calculateVolumeProfile } from '@/lib/indicators';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

type ProfileRange = 'Visible' | 'Fixed' | 'Session';

export function VolumeProfile() {
  const quote = useTradingStore((s) => s.quote);
  const timeframe = useTradingStore((s) => s.timeframe);
  const [rangeMode, setRangeMode] = useState<ProfileRange>('Visible');
  const [hoveredBucketPrice, setHoveredBucketPrice] = useState<number | null>(null);

  const allCandles = useMemo(
    () => generateHistoricalCandles(timeframe, 72, quote.mid),
    [timeframe, quote.mid]
  );

  const scopedCandles = useMemo(() => {
    if (rangeMode === 'Session') return allCandles.slice(-28);
    if (rangeMode === 'Fixed') return allCandles.slice(14, 54);
    return allCandles;
  }, [allCandles, rangeMode]);

  const { buckets, poc, val, vah, minPrice, maxPrice, totalVolume } = useMemo(() => {
    const profile = calculateVolumeProfile(scopedCandles, 20);
    if (profile.length === 0) {
      return {
        buckets: [],
        poc: null,
        val: 0,
        vah: 0,
        minPrice: 0,
        maxPrice: 1,
        totalVolume: 0,
      };
    }

    let pocIdx = 0;
    let totalVol = 0;
    profile.forEach((b, idx) => {
      totalVol += b.volume;
      if (b.volume > profile[pocIdx].volume) pocIdx = idx;
    });

    // Value Area (70% of total volume expanding outward from POC)
    let accumulated = profile[pocIdx].volume;
    let lowIdx = pocIdx;
    let highIdx = pocIdx;

    while (accumulated < totalVol * 0.7 && (lowIdx > 0 || highIdx < profile.length - 1)) {
      const belowVol = lowIdx > 0 ? profile[lowIdx - 1].volume : -1;
      const aboveVol = highIdx < profile.length - 1 ? profile[highIdx + 1].volume : -1;
      if (aboveVol >= belowVol && highIdx < profile.length - 1) {
        highIdx += 1;
        accumulated += profile[highIdx].volume;
      } else if (lowIdx > 0) {
        lowIdx -= 1;
        accumulated += profile[lowIdx].volume;
      } else {
        break;
      }
    }

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of allCandles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }

    return {
      buckets: profile,
      poc: profile[pocIdx],
      val: profile[lowIdx].priceLow,
      vah: profile[highIdx].priceHigh,
      minPrice: minP,
      maxPrice: maxP,
      totalVolume: totalVol,
    };
  }, [allCandles, scopedCandles]);

  const svgWidth = 760;
  const svgHeight = 320;
  const pricePadTop = 18;
  const pricePadBottom = 24;
  const chartRight = 670;
  const plotHeight = svgHeight - pricePadTop - pricePadBottom;
  const priceSpan = Math.max(1, maxPrice - minPrice);

  const yForPrice = (p: number) =>
    pricePadTop + ((maxPrice - p) / priceSpan) * plotHeight;

  const xStep = chartRight / Math.max(1, allCandles.length);
  const activeBucket = buckets.find((b) => b.priceMid === hoveredBucketPrice) ?? poc;

  return (
    <Card
      title="Volume Profile & Value Area (70%)"
      subtitle="Horizontal volume-at-price overlay with Point of Control (POC) and Value Area boundaries"
      action={
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
          {(['Visible', 'Fixed', 'Session'] as ProfileRange[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setRangeMode(mode)}
              className={cn(
                'px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                rangeMode === mode
                  ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              {mode} Range
            </button>
          ))}
        </div>
      }
    >
      {/* Metrics Header */}
      <div className="mb-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">POC (Max Vol)</div>
          <div className="font-semibold text-[#D97706] dark:text-[#FFD700]">
            {poc ? `$${formatPrice(poc.priceMid)}` : '—'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Value Area High</div>
          <div className="font-semibold text-emerald-500">
            ${formatPrice(vah)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Value Area Low</div>
          <div className="font-semibold text-red-500">
            ${formatPrice(val)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-2.5">
          <div className="font-sans text-[11px] text-slate-500">Scoped Volume</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {totalVolume.toLocaleString()} oz
          </div>
        </div>
      </div>

      {/* Candlestick + Horizontal Volume Profile SVG */}
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#1E2430] bg-slate-50/40 dark:bg-[#0D1016]">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-72 select-none"
          role="img"
          aria-label="Candlestick chart with horizontal Volume Profile and Point of Control"
        >
          {/* Value Area 70% Band */}
          {vah > val && (
            <rect
              x={0}
              y={yForPrice(vah)}
              width={chartRight}
              height={Math.max(4, yForPrice(val) - yForPrice(vah))}
              fill="rgba(56, 189, 248, 0.08)"
            />
          )}

          {/* Horizontal Volume Profile Bars aligned to right side of plot */}
          {buckets.map((b) => {
            const yTop = yForPrice(b.priceHigh);
            const yBot = yForPrice(b.priceLow);
            const barH = Math.max(4, yBot - yTop - 1.5);
            const maxBarW = 190;
            const totalW = (b.pctOfMax / 100) * maxBarW;
            const buyW = b.volume > 0 ? totalW * (b.buyVolume / b.volume) : totalW * 0.5;
            const sellW = Math.max(0, totalW - buyW);
            const isPoc = poc?.priceMid === b.priceMid;
            const inValueArea = b.priceMid >= val && b.priceMid <= vah;

            return (
              <g
                key={b.priceMid}
                onMouseEnter={() => setHoveredBucketPrice(b.priceMid)}
                onMouseLeave={() => setHoveredBucketPrice(null)}
                className="cursor-pointer"
              >
                <rect
                  x={chartRight - totalW}
                  y={yTop}
                  width={buyW}
                  height={barH}
                  fill={isPoc ? '#FFD700' : 'rgba(16, 185, 129, 0.55)'}
                  opacity={inValueArea || isPoc ? 0.85 : 0.35}
                />
                <rect
                  x={chartRight - sellW}
                  y={yTop}
                  width={sellW}
                  height={barH}
                  fill={isPoc ? '#F59E0B' : 'rgba(239, 68, 68, 0.55)'}
                  opacity={inValueArea || isPoc ? 0.85 : 0.35}
                />
              </g>
            );
          })}

          {/* Candlesticks */}
          {allCandles.map((c, idx) => {
            const cx = idx * xStep + xStep * 0.5;
            const yHigh = yForPrice(c.high);
            const yLow = yForPrice(c.low);
            const yOpen = yForPrice(c.open);
            const yClose = yForPrice(c.close);
            const isUp = c.close >= c.open;
            const color = isUp ? '#10B981' : '#EF4444';
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(2, Math.abs(yClose - yOpen));
            const inScope = scopedCandles.some((sc) => sc.time === c.time);

            return (
              <g key={c.time} opacity={inScope ? 1 : 0.28}>
                <line
                  x1={cx}
                  y1={yHigh}
                  x2={cx}
                  y2={yLow}
                  stroke={color}
                  strokeWidth={1.1}
                />
                <rect
                  x={cx - Math.max(1.5, xStep * 0.28)}
                  y={bodyTop}
                  width={Math.max(3, xStep * 0.56)}
                  height={bodyH}
                  fill={color}
                />
              </g>
            );
          })}

          {/* POC Horizontal Line */}
          {poc && (
            <g>
              <line
                x1={0}
                y1={yForPrice(poc.priceMid)}
                x2={chartRight}
                y2={yForPrice(poc.priceMid)}
                stroke="#FFD700"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={8}
                y={yForPrice(poc.priceMid) - 5}
                fill="#FFD700"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                POC ${formatPrice(poc.priceMid)}
              </text>
            </g>
          )}

          {/* Right Price Axis */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const price = maxPrice - t * priceSpan;
            const y = yForPrice(price);
            return (
              <g key={t}>
                <line
                  x1={chartRight}
                  y1={y}
                  x2={svgWidth}
                  y2={y}
                  stroke="rgba(148,163,184,0.2)"
                />
                <text
                  x={chartRight + 8}
                  y={y + 3}
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  ${formatPrice(price)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activeBucket && (
        <div className="mt-2 flex flex-wrap items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span>
            Price Node: ${formatPrice(activeBucket.priceLow)} – ${formatPrice(activeBucket.priceHigh)}
          </span>
          <span>
            Buy {activeBucket.buyVolume.toLocaleString()} oz · Sell{' '}
            {activeBucket.sellVolume.toLocaleString()} oz
          </span>
        </div>
      )}
    </Card>
  );
}
