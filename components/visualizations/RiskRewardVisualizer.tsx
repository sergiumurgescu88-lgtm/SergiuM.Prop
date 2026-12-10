'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { BookmarkPlus, Check, Play } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { formatCurrency, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

interface SavedTemplate {
  id: string;
  name: string;
  side: 'BUY' | 'SELL';
  lots: number;
  slOffset: number;
  tp1Offset: number;
  tp2Offset: number;
  tp3Offset: number;
}

const TEMPLATE_KEY = 'aurumdesk_rr_templates';

export function RiskRewardVisualizer() {
  const quote = useTradingStore((s) => s.quote);
  const placeOrder = useTradingStore((s) => s.placeOrder);
  const account = useAccountSummary();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [lots, setLots] = useState<number>(0.5);
  const [entryPrice, setEntryPrice] = useState<number>(quote.mid);
  const [slPrice, setSlPrice] = useState<number>(Number((quote.mid - 12).toFixed(2)));
  const [tp1Price, setTp1Price] = useState<number>(Number((quote.mid + 12).toFixed(2)));
  const [tp2Price, setTp2Price] = useState<number>(Number((quote.mid + 24).toFixed(2)));
  const [tp3Price, setTp3Price] = useState<number>(Number((quote.mid + 36).toFixed(2)));

  const [draggingHandle, setDraggingHandle] = useState<
    'sl' | 'tp1' | 'tp2' | 'tp3' | null
  >(null);
  const [templateName, setTemplateName] = useState('London Breakout 1:2');
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TEMPLATE_KEY);
      if (raw) {
        setTemplates(JSON.parse(raw) as SavedTemplate[]);
      }
    } catch {
      // Ignore invalid localStorage
    }
  }, []);

  const switchSide = (nextSide: 'BUY' | 'SELL') => {
    setSide(nextSide);
    const e = quote.mid;
    setEntryPrice(e);
    if (nextSide === 'BUY') {
      setSlPrice(Number((e - 12).toFixed(2)));
      setTp1Price(Number((e + 12).toFixed(2)));
      setTp2Price(Number((e + 24).toFixed(2)));
      setTp3Price(Number((e + 36).toFixed(2)));
    } else {
      setSlPrice(Number((e + 12).toFixed(2)));
      setTp1Price(Number((e - 12).toFixed(2)));
      setTp2Price(Number((e - 24).toFixed(2)));
      setTp3Price(Number((e - 36).toFixed(2)));
    }
  };

  // Price bounds for interactive drag canvas
  const allPrices = [entryPrice, slPrice, tp1Price, tp2Price, tp3Price];
  const minBound = Math.min(...allPrices) - 10;
  const maxBound = Math.max(...allPrices) + 10;
  const span = Math.max(10, maxBound - minBound);

  const svgHeight = 290;
  const padY = 20;
  const plotH = svgHeight - padY * 2;
  const yForPrice = (p: number) => padY + ((maxBound - p) / span) * plotH;

  const priceFromPointer = (e: PointerEvent<SVGSVGElement>): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const sy = ((e.clientY - rect.top) / rect.height) * svgHeight;
    const clampedRatio = Math.max(0, Math.min(1, (sy - padY) / plotH));
    return Number((maxBound - clampedRatio * span).toFixed(2));
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle) return;
    const nextPrice = priceFromPointer(e);
    if (nextPrice === null) return;

    if (draggingHandle === 'sl') {
      if (side === 'BUY' && nextPrice < entryPrice - 0.5) setSlPrice(nextPrice);
      if (side === 'SELL' && nextPrice > entryPrice + 0.5) setSlPrice(nextPrice);
    } else if (draggingHandle === 'tp1') {
      if (side === 'BUY' && nextPrice > entryPrice + 0.5) setTp1Price(nextPrice);
      if (side === 'SELL' && nextPrice < entryPrice - 0.5) setTp1Price(nextPrice);
    } else if (draggingHandle === 'tp2') {
      if (side === 'BUY' && nextPrice > entryPrice + 1) setTp2Price(nextPrice);
      if (side === 'SELL' && nextPrice < entryPrice - 1) setTp2Price(nextPrice);
    } else if (draggingHandle === 'tp3') {
      if (side === 'BUY' && nextPrice > entryPrice + 1.5) setTp3Price(nextPrice);
      if (side === 'SELL' && nextPrice < entryPrice - 1.5) setTp3Price(nextPrice);
    }
  };

  const riskDist = Math.max(0.01, Math.abs(entryPrice - slPrice));
  const reward1 = Math.abs(tp1Price - entryPrice);
  const reward2 = Math.abs(tp2Price - entryPrice);
  const reward3 = Math.abs(tp3Price - entryPrice);

  const rr2 = reward2 / riskDist;
  const rr3 = reward3 / riskDist;
  const riskUsd = Number((riskDist * lots * 100).toFixed(2));
  const profit1Usd = Number((reward1 * lots * 100).toFixed(2));
  const profit2Usd = Number((reward2 * lots * 100).toFixed(2));
  const profit3Usd = Number((reward3 * lots * 100).toFixed(2));
  const breakevenWinRate = rr2 > 0 ? (100 / (1 + rr2)).toFixed(1) : '100.0';

  const handleSaveTemplate = () => {
    const nextTpl: SavedTemplate = {
      id: `tpl-${Date.now()}`,
      name: templateName.trim() || `${side} 1:${rr2.toFixed(1)}`,
      side,
      lots,
      slOffset: Number(Math.abs(entryPrice - slPrice).toFixed(2)),
      tp1Offset: Number(Math.abs(tp1Price - entryPrice).toFixed(2)),
      tp2Offset: Number(Math.abs(tp2Price - entryPrice).toFixed(2)),
      tp3Offset: Number(Math.abs(tp3Price - entryPrice).toFixed(2)),
    };
    const updated = [nextTpl, ...templates].slice(0, 6);
    setTemplates(updated);
    try {
      window.localStorage.setItem(TEMPLATE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage error
    }
    setStatusMsg(`Template "${nextTpl.name}" saved.`);
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const applyTemplate = (tpl: SavedTemplate) => {
    const e = quote.mid;
    setSide(tpl.side);
    setLots(tpl.lots);
    setEntryPrice(e);
    if (tpl.side === 'BUY') {
      setSlPrice(Number((e - tpl.slOffset).toFixed(2)));
      setTp1Price(Number((e + tpl.tp1Offset).toFixed(2)));
      setTp2Price(Number((e + tpl.tp2Offset).toFixed(2)));
      setTp3Price(Number((e + tpl.tp3Offset).toFixed(2)));
    } else {
      setSlPrice(Number((e + tpl.slOffset).toFixed(2)));
      setTp1Price(Number((e - tpl.tp1Offset).toFixed(2)));
      setTp2Price(Number((e - tpl.tp2Offset).toFixed(2)));
      setTp3Price(Number((e - tpl.tp3Offset).toFixed(2)));
    }
  };

  const yEntry = yForPrice(entryPrice);
  const ySl = yForPrice(slPrice);
  const yTp1 = yForPrice(tp1Price);
  const yTp2 = yForPrice(tp2Price);
  const yTp3 = yForPrice(tp3Price);

  return (
    <Card
      title="Interactive Risk / Reward Planner"
      subtitle="Drag SL and TP1–TP3 handles directly on the canvas to calibrate payoff asymmetry"
      action={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#12161E] p-0.5 border border-slate-200 dark:border-[#1E2430]">
            {(['BUY', 'SELL'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => switchSide(s)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors',
                  side === s
                    ? s === 'BUY'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600 text-white'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              const res = placeOrder({
                side,
                type: 'MARKET',
                volumeLots: lots,
                stopLoss: slPrice,
                takeProfit: tp2Price,
              });
              setStatusMsg(res.message);
              setTimeout(() => setStatusMsg(null), 3000);
            }}
            leftIcon={<Play className="h-3.5 w-3.5" />}
          >
            Execute Plan
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Draggable Interactive Canvas */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-slate-50/50 dark:bg-[#0D1016] overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 600 ${svgHeight}`}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDraggingHandle(null)}
            onPointerLeave={() => setDraggingHandle(null)}
            className="w-full h-72 select-none touch-none"
            role="img"
            aria-label="Interactive Risk and Reward trade planner"
          >
            {/* Shaded Risk Zone */}
            <rect
              x={20}
              y={Math.min(yEntry, ySl)}
              width={465}
              height={Math.max(4, Math.abs(ySl - yEntry))}
              fill="rgba(239, 68, 68, 0.18)"
            />

            {/* Shaded Reward Zones */}
            <rect
              x={20}
              y={Math.min(yEntry, yTp1)}
              width={465}
              height={Math.max(4, Math.abs(yTp1 - yEntry))}
              fill="rgba(16, 185, 129, 0.12)"
            />
            <rect
              x={20}
              y={Math.min(yEntry, yTp2)}
              width={465}
              height={Math.max(4, Math.abs(yTp2 - yEntry))}
              fill="rgba(16, 185, 129, 0.10)"
            />
            <rect
              x={20}
              y={Math.min(yEntry, yTp3)}
              width={465}
              height={Math.max(4, Math.abs(yTp3 - yEntry))}
              fill="rgba(16, 185, 129, 0.08)"
            />

            {/* Entry Line */}
            <line
              x1={20}
              y1={yEntry}
              x2={485}
              y2={yEntry}
              stroke="#FFD700"
              strokeWidth={2}
            />
            <text
              x={492}
              y={yEntry + 4}
              fill="#FFD700"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="bold"
            >
              ENTRY ${formatPrice(entryPrice)}
            </text>

            {/* Draggable SL & TP Handles */}
            {[
              { id: 'sl' as const, label: 'SL', y: ySl, price: slPrice, color: '#EF4444' },
              { id: 'tp1' as const, label: 'TP1', y: yTp1, price: tp1Price, color: '#34D399' },
              { id: 'tp2' as const, label: 'TP2', y: yTp2, price: tp2Price, color: '#10B981' },
              { id: 'tp3' as const, label: 'TP3', y: yTp3, price: tp3Price, color: '#059669' },
            ].map((h) => (
              <g
                key={h.id}
                onPointerDown={() => setDraggingHandle(h.id)}
                className="cursor-ns-resize"
              >
                <line
                  x1={20}
                  y1={h.y}
                  x2={485}
                  y2={h.y}
                  stroke={h.color}
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
                <rect
                  x={26}
                  y={h.y - 9}
                  width={56}
                  height={18}
                  rx={4}
                  fill={h.color}
                />
                <text
                  x={54}
                  y={h.y + 3}
                  textAnchor="middle"
                  fill="#090B0E"
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  ↕ {h.label}
                </text>
                <text
                  x={492}
                  y={h.y + 4}
                  fill={h.color}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {h.label} ${formatPrice(h.price)}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Live Calculations & Template Saver */}
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-3">
              <div className="font-sans text-[11px] text-slate-500">R:R Ratio (TP2 / TP3)</div>
              <div className="mt-1 text-sm font-semibold text-[#D97706] dark:text-[#FFD700]">
                1 : {rr2.toFixed(2)} / 1 : {rr3.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-3">
              <div className="font-sans text-[11px] text-slate-500">Breakeven Win Rate</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {breakevenWinRate}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-3">
              <div className="font-sans text-[11px] text-slate-500">Risk Amount</div>
              <div className="mt-1 text-sm font-semibold text-red-500">
                -{formatCurrency(riskUsd)} ({((riskUsd / Math.max(1, account.balance)) * 100).toFixed(2)}%)
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#12161E] p-3">
              <div className="font-sans text-[11px] text-slate-500">Potential TP1 / TP2 / TP3</div>
              <div className="mt-1 text-xs font-semibold text-emerald-500">
                +{formatCurrency(profit1Usd)} / +{formatCurrency(profit2Usd)} / +{formatCurrency(profit3Usd)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Position Lots"
              type="number"
              step="0.05"
              min="0.01"
              value={lots.toString()}
              onChange={(e) => {
                const v = Number.parseFloat(e.target.value);
                if (Number.isFinite(v) && v > 0) setLots(v);
              }}
            />
            <Input
              label="Template Name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSaveTemplate}
              leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />}
            >
              Save as Template
            </Button>
            {statusMsg && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-500 font-medium">
                <Check className="h-3.5 w-3.5" />
                {statusMsg}
              </span>
            )}
          </div>

          {templates.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#1E2430]">
              <div className="text-[11px] font-medium text-slate-500">
                Saved Risk Templates
              </div>
              <div className="flex flex-wrap gap-1.5">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="rounded-md border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#12161E] px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
                  >
                    {tpl.name} ({tpl.side} {tpl.lots}L)
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
