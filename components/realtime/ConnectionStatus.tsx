'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { marketWsClient, type ConnectionState, type FeedSource } from '@/lib/websocket';
import { cn } from '@/lib/utils';

export interface ConnectionStatusProps {
  compact?: boolean;
  className?: string;
}

export function ConnectionStatus({
  compact = false,
  className,
}: ConnectionStatusProps) {
  const [wsState, setWsState] = useState<ConnectionState>(
    marketWsClient.getState()
  );
  const [latencyMs, setLatencyMs] = useState<number>(
    marketWsClient.getLatencyMs()
  );
  const [lastMessageAt, setLastMessageAt] = useState<number>(
    marketWsClient.getLastMessageAt()
  );
  const [attempts, setAttempts] = useState<number>(
    marketWsClient.getReconnectAttempts()
  );
  const [feedSource, setFeedSource] = useState<FeedSource>(
    marketWsClient.getFeedSource()
  );
  const [tooltipOpen, setTooltipOpen] = useState(false);

  useEffect(() => {
    const unsub = marketWsClient.onConnectionStateChange((next) => {
      setWsState(next);
      setAttempts(marketWsClient.getReconnectAttempts());
    });
    const unsubSource = marketWsClient.onFeedSourceChange((source) => {
      setFeedSource(source);
    });

    const interval = setInterval(() => {
      setLatencyMs(marketWsClient.getLatencyMs());
      setLastMessageAt(marketWsClient.getLastMessageAt());
      setAttempts(marketWsClient.getReconnectAttempts());
      setFeedSource(marketWsClient.getFeedSource());
    }, 1000);

    return () => {
      unsub();
      unsubSource();
      clearInterval(interval);
    };
  }, []);

  const dotColor =
    wsState === 'connected'
      ? 'bg-emerald-500'
      : wsState === 'reconnecting' || wsState === 'connecting'
      ? 'bg-amber-400'
      : 'bg-red-500';

  const statusLabel =
    wsState === 'connected'
      ? feedSource === 'ctrader'
        ? 'cTrader Live'
        : 'Connected'
      : wsState === 'reconnecting'
      ? 'Reconnecting'
      : wsState === 'connecting'
      ? 'Connecting'
      : 'Disconnected';

  const formattedLastMsg = new Date(lastMessageAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const handleManualReconnect = () => {
    marketWsClient.reconnect();
  };

  return (
    <div
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setTooltipOpen(true)}
      onMouseLeave={() => setTooltipOpen(false)}
    >
      <button
        type="button"
        onClick={handleManualReconnect}
        onFocus={() => setTooltipOpen(true)}
        onBlur={() => setTooltipOpen(false)}
        aria-label={`Stream ${statusLabel}, latency ${latencyMs}ms. Click to reconnect.`}
        className={cn(
          'flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-2.5 py-1.5 text-xs transition-colors hover:border-[#FFD700]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
          compact && 'px-2 py-1'
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full shrink-0',
            dotColor,
            (wsState === 'reconnecting' || wsState === 'connecting') &&
              'animate-pulse'
          )}
          aria-hidden="true"
        />
        <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {statusLabel}
        </span>
        {!compact && (
          <span className="hidden xl:inline font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {wsState === 'connected' ? `${latencyMs}ms` : ''}
          </span>
        )}
      </button>

      {tooltipOpen && (
        <div
          role="tooltip"
          className="absolute right-0 top-full mt-2 z-50 w-60 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181B22] p-3 text-xs shadow-2xl"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-[#262B36]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              {wsState === 'connected' ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              )}
              Feed Telemetry
            </span>
            <span
              className={cn(
                'font-mono text-[11px] font-medium',
                wsState === 'connected'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : wsState === 'disconnected'
                  ? 'text-red-500'
                  : 'text-amber-500'
              )}
            >
              {statusLabel}
            </span>
          </div>

          <div className="mt-2 space-y-1.5 font-mono text-[11px] tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-sans">
                Round-Trip Latency
              </span>
              <span className="text-slate-900 dark:text-slate-100">
                {wsState === 'connected' ? `${latencyMs} ms` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-sans">
                Last Message
              </span>
              <span className="text-slate-900 dark:text-slate-100">
                {formattedLastMsg}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-sans">
                Price Source
              </span>
              <span className="text-slate-900 dark:text-slate-100">
                {feedSource === 'ctrader' ? 'cTrader Open API' : 'Spot Reference'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-sans">
                Reconnects
              </span>
              <span className="text-slate-900 dark:text-slate-100">
                {attempts}
              </span>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-[#262B36] flex items-center justify-between text-[11px] text-[#B45309] dark:text-[#FFD700]">
            <span>Click to reconnect stream</span>
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
          </div>
        </div>
      )}
    </div>
  );
}
