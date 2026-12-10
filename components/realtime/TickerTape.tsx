'use client';

import { memo, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { PriceFlash } from '@/components/realtime/PriceFlash';
import { useRealtimeData } from '@/hooks/useRealtimeData';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAppStore } from '@/lib/store';
import type { Ticker } from '@/types';
import { cn } from '@/lib/utils';

interface TickerInstrument {
  symbol: string;
  price: number;
  decimals: number;
  changePct: number;
  volume24h: string;
  beta: number;
}

const BASE_TICKERS: TickerInstrument[] = [
  { symbol: 'XAUUSD', price: 3705.0, decimals: 2, changePct: 0.59, volume24h: '184.9K', beta: 1.0 },
  { symbol: 'EURUSD', price: 1.0542, decimals: 4, changePct: -0.22, volume24h: '412.6M', beta: -0.28 },
  { symbol: 'GBPUSD', price: 1.2748, decimals: 4, changePct: 0.19, volume24h: '286.4M', beta: -0.22 },
  { symbol: 'USDJPY', price: 151.84, decimals: 2, changePct: 0.44, volume24h: '338.1M', beta: 0.31 },
  { symbol: 'XAGUSD', price: 31.64, decimals: 2, changePct: 1.18, volume24h: '92.4K', beta: 1.35 },
  { symbol: 'BTCUSD', price: 96420.0, decimals: 0, changePct: 2.34, volume24h: '1.84B', beta: 0.85 },
  { symbol: 'USOIL', price: 69.82, decimals: 2, changePct: -0.61, volume24h: '148.2K', beta: 0.42 },
  { symbol: 'NAS100', price: 21145.5, decimals: 1, changePct: 0.56, volume24h: '524.0M', beta: 0.48 },
];

export interface TickerTapeProps {
  onSelectSymbol?: (symbol: string) => void;
  className?: string;
}

export const TickerTape = memo(function TickerTape({ onSelectSymbol, className }: TickerTapeProps) {
  const quote = useTradingStore((s) => s.quote);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const currentSymbol = useAppStore((s) => s.currentSymbol);
  const setSymbol = useAppStore((s) => s.setSymbol);

  const [items, setItems] = useState<TickerInstrument[]>(BASE_TICKERS);

  const { data: liveTicker } = useRealtimeData<Ticker>({
    symbol: 'XAUUSD',
    channel: 'ticker',
    initialData: {
      symbol: 'XAUUSD',
      lastPrice: quote.mid,
      bid: quote.bid,
      ask: quote.ask,
      high24h: quote.high24h,
      low24h: quote.low24h,
      volume24h: 184_920,
      changePercent: quote.changePercent24h,
      timestamp: quote.timestamp,
    },
    throttleMs: 100,
  });

  useEffect(() => {
    const spotPrice = liveTicker.lastPrice || quote.mid;
    const deltaRatio = (spotPrice - 3705.0) / 3705.0;

    setItems(
      BASE_TICKERS.map((base) => {
        if (base.symbol === 'XAUUSD') {
          return {
            ...base,
            price: spotPrice,
            changePct: liveTicker.changePercent ?? quote.changePercent24h,
            volume24h: `${((liveTicker.volume24h || 184_920) / 1000).toFixed(1)}K`,
          };
        }
        const microNoise = Math.sin(spotPrice * 3.1 + base.symbol.charCodeAt(0)) * 0.0005;
        const derivedPrice = Number(
          (base.price * (1 + deltaRatio * base.beta * 0.18 + microNoise)).toFixed(
            base.decimals
          )
        );
        const derivedChange = Number(
          (base.changePct + deltaRatio * base.beta * 14).toFixed(2)
        );
        return {
          ...base,
          price: derivedPrice,
          changePct: derivedChange,
        };
      })
    );
  }, [liveTicker, quote.mid, quote.changePercent24h]);

  const handleSelect = (symbol: string) => {
    setSymbol(symbol);
    onSelectSymbol?.(symbol);
    setActiveRoute('terminal');
  };

  const renderStrip = (prefix: string) =>
    items.map((item) => {
      const isUp = item.changePct >= 0;
      const isActive = item.symbol === currentSymbol;

      return (
        <button
          key={`${prefix}-${item.symbol}`}
          type="button"
          onClick={() => handleSelect(item.symbol)}
          className={cn(
            'group flex items-center gap-2.5 px-4 py-1.5 border-r border-slate-200 dark:border-[#1E2430] text-xs transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:bg-[#FFD700]/10',
            isActive
              ? 'bg-[#FFD700]/10 text-slate-900 dark:text-slate-100'
              : 'hover:bg-slate-100 dark:hover:bg-white/[0.04]'
          )}
        >
          <span
            className={cn(
              'font-semibold tracking-tight',
              isActive
                ? 'text-[#B45309] dark:text-[#FFD700]'
                : 'text-slate-900 dark:text-slate-100 group-hover:text-[#D97706] dark:group-hover:text-[#FFD700]'
            )}
          >
            {item.symbol}
          </span>

          <PriceFlash
            value={item.price}
            intensity="subtle"
            durationMs={300}
            format={(v) =>
              item.decimals === 0
                ? v.toLocaleString('en-US', { maximumFractionDigits: 0 })
                : v.toFixed(item.decimals)
            }
            className="text-slate-800 dark:text-slate-200 font-medium"
          />

          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-mono text-[11px] font-medium tabular-nums',
              isUp
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            )}
          >
            {isUp ? (
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
            )}
            {isUp ? '+' : ''}
            {item.changePct.toFixed(2)}%
          </span>

          <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
            Vol {item.volume24h}
          </span>
        </button>
      );
    });

  return (
    <div
      role="region"
      aria-label="Live market ticker tape"
      className={cn(
        'ticker-viewport relative w-full overflow-hidden border-b border-slate-200 dark:border-[#1E2430] bg-white/80 dark:bg-[#0B0D11]/95',
        className
      )}
    >
      <div className="ticker-track">
        <div className="flex items-center">{renderStrip('a')}</div>
        <div className="flex items-center" aria-hidden="true">
          {renderStrip('b')}
        </div>
      </div>
    </div>
  );
});
