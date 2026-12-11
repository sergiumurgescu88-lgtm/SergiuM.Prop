'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Pause,
  Play,
  Settings,
  Square,
  X,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CopyTradingModal } from '@/components/modals/CopyTradingModal';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { useAuth } from '@/contexts/AuthContext';
import type {
  CopyRelationshipRecord,
  CopyTradingStatsPayload,
  MasterTraderProfile,
} from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

export interface MyCopyTradesViewProps {
  onOpenTraderProfile: (traderId: string) => void;
  onBrowseTraders: () => void;
}

export function MyCopyTradesView({
  onOpenTraderProfile,
  onBrowseTraders,
}: MyCopyTradesViewProps) {
  const { token } = useAuth();
  const [stats, setStats] = useState<CopyTradingStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [wsLive, setWsLive] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingRel, setEditingRel] = useState<CopyRelationshipRecord | null>(
    null
  );
  const [editingTrader, setEditingTrader] =
    useState<MasterTraderProfile | null>(null);

  const [stoppingRel, setStoppingRel] =
    useState<CopyRelationshipRecord | null>(null);
  const [closePositionsOnStop, setClosePositionsOnStop] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/copy-trading/stats', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const json = (await res.json()) as CopyTradingStatsPayload;
      setStats(json);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  // Real-time WebSocket stream listening for master signal broadcasts
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(`${protocol}//${window.location.host}/ws/copy-trading`);
      socket.onopen = () => setWsLive(true);
      socket.onclose = () => setWsLive(false);
      socket.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data as string) as { type?: string };
          if (
            msg.type === 'copy_trade:signal' ||
            msg.type === 'copy_trade:status'
          ) {
            void loadStats();
          }
        } catch {
          // Ignore non-JSON frames
        }
      };
    } catch {
      setWsLive(false);
    }
    return () => {
      socket?.close();
    };
  }, [loadStats]);

  const handleTogglePause = async (rel: CopyRelationshipRecord) => {
    setError(null);
    const res = await fetch('/api/copy-trading/pause', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ relationshipId: rel.id }),
    });
    const json = (await res.json()) as CopyTradingStatsPayload & {
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || 'Unable to update copy status.');
      return;
    }
    setStats(json);
    setNotice(
      `${rel.masterTraderName} ${rel.status === 'active' ? 'paused' : 'resumed'}.`
    );
  };

  const handleConfirmStop = async () => {
    if (!stoppingRel) return;
    setError(null);
    const res = await fetch('/api/copy-trading/stop', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        relationshipId: stoppingRel.id,
        closeAllPositions: closePositionsOnStop,
      }),
    });
    const json = (await res.json()) as CopyTradingStatsPayload & {
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || 'Unable to stop copy relationship.');
      return;
    }
    setStats(json);
    setNotice(`Stopped copying ${stoppingRel.masterTraderName}.`);
    setStoppingRel(null);
  };

  const handleTestSignal = async (
    action: 'OPEN' | 'PARTIAL_CLOSE' | 'UPDATE_SL_TP',
    opts?: { simulateNewsWindow?: boolean; simulateMarketClosed?: boolean }
  ) => {
    setError(null);
    const masterId =
      stats?.relationships.find((r) => r.status === 'active')?.masterTraderId ??
      'elena-rostova';
    const res = await fetch('/api/copy-trading/dispatch-master-trade', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        masterTraderId: masterId,
        action,
        symbol: 'XAUUSD',
        side: 'BUY',
        entryPrice: 3705.2,
        stopLoss: 3693.2,
        takeProfit: 3734.0,
        partialCloseRatio: 0.5,
        ...opts,
      }),
    });
    const json = (await res.json()) as CopyTradingStatsPayload & {
      error?: string;
    };
    if (!res.ok) {
      setError(json.error || 'Signal dispatch failed.');
      return;
    }
    setStats(json);
    setNotice(`Master signal (${action}) processed across active follower accounts.`);
  };

  if (loading || !stats) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-xs text-slate-500 dark:text-slate-400">
        Loading active copy portfolios...
      </div>
    );
  }

  const activeRelationships = stats.relationships.filter(
    (r) => r.status !== 'stopped'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            My Copy Trades
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Real-time mirrored subscriptions, pre-funded execution audit trail, and combined equity
            {wsLive ? ' · WebSocket Live' : ' · Sync Ready'}.
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseTraders}
          className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-2 text-xs font-semibold text-[#090B0E] whitespace-nowrap"
        >
          Discover Master Traders
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Aggregate Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Traders Copied',
            value: String(stats.aggregate.totalTradersCopied),
            sub: `${stats.aggregate.activeSubscriptions} currently active`,
          },
          {
            label: 'Combined Copy P&L',
            value: `${stats.aggregate.combinedPnlUsd >= 0 ? '+' : '-'}$${Math.abs(
              stats.aggregate.combinedPnlUsd
            ).toLocaleString()}`,
            positive: stats.aggregate.combinedPnlUsd >= 0,
            sub: 'Realized + unrealized net',
          },
          {
            label: 'Win Rate',
            value: `${stats.aggregate.winRatePct.toFixed(1)}%`,
            sub: 'Settled copied executions',
          },
          {
            label: 'Avg Execution Latency',
            value: `${stats.aggregate.avgLatencyMs} ms`,
            sub: 'WebSocket + pre-funded route',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {kpi.label}
            </div>
            <div
              className={cn(
                'mt-1 font-mono text-2xl font-bold tabular-nums',
                kpi.positive
                  ? 'text-emerald-500'
                  : 'text-slate-900 dark:text-slate-100'
              )}
            >
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Combined Equity Curve + Followed Traders List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Combined Copy Portfolio Equity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Aggregated curve across followed desks
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.combinedEquityCurve}>
                <defs>
                  <linearGradient id="copyCombinedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  strokeOpacity={0.2}
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F13',
                    borderColor: '#2a2a2a',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => [`$${Number(v).toLocaleString()}`, 'Equity']}
                />
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#copyCombinedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Traders You Are Copying ({activeRelationships.length})
            </h2>
          </div>

          {activeRelationships.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You are not copying any master traders right now.
              </p>
              <button
                type="button"
                onClick={onBrowseTraders}
                className="rounded-lg bg-[#FFD700] px-4 py-2 text-xs font-semibold text-[#090B0E]"
              >
                Browse Master Traders
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#1E2430]">
              {activeRelationships.map((rel) => (
                <div
                  key={rel.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <OptimizedImage
                      src={rel.masterTraderAvatar}
                      alt={rel.masterTraderName}
                      width={40}
                      height={40}
                      sizes="40px"
                      className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-[#2a2a2a] shrink-0"
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenTraderProfile(rel.masterTraderId)}
                        className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-[#FFD700] truncate block"
                      >
                        {rel.masterTraderName}
                      </button>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {rel.tier.toUpperCase()} ({rel.status}) ·{' '}
                        {rel.activePositionsCount} open ·{' '}
                        {rel.settings.riskPerTradePct.toFixed(1)}% risk
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'font-mono text-xs font-semibold tabular-nums',
                        rel.totalPnlUsd >= 0 ? 'text-emerald-500' : 'text-red-500'
                      )}
                    >
                      {rel.totalPnlUsd >= 0
                        ? `+$${rel.totalPnlUsd.toLocaleString()}`
                        : `-$${Math.abs(rel.totalPnlUsd).toLocaleString()}`}
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleTogglePause(rel)}
                        aria-label={rel.status === 'active' ? 'Pause' : 'Resume'}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                      >
                        {rel.status === 'active' ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const found =
                            stats.traders.find(
                              (t) => t.id === rel.masterTraderId
                            ) ?? null;
                          setEditingTrader(found);
                          setEditingRel(rel);
                        }}
                        aria-label="Edit copy settings"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                      >
                        <Settings className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setStoppingRel(rel)}
                        aria-label="Stop copying"
                        className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                      >
                        <Square className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Real-Time Engine Verification Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Zap className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
          <span>Master Signal Engine Verification:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => void handleTestSignal('OPEN')}
            className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-1.5 font-semibold text-[#090B0E] whitespace-nowrap"
          >
            Mirror BUY XAUUSD
          </button>
          <button
            type="button"
            onClick={() => void handleTestSignal('PARTIAL_CLOSE')}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            Partial Close 50%
          </button>
          <button
            type="button"
            onClick={() => void handleTestSignal('UPDATE_SL_TP')}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            Sync SL / TP
          </button>
          <button
            type="button"
            onClick={() =>
              void handleTestSignal('OPEN', { simulateNewsWindow: true })
            }
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 font-medium text-amber-500 whitespace-nowrap"
          >
            Test News Guard
          </button>
        </div>
      </div>

      {/* Copied Trade History & Execution Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              All Copied Trades ({stats.copiedTrades.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Master · Pair</th>
                  <th className="px-3 py-2.5 font-medium">Side · Lots</th>
                  <th className="px-3 py-2.5 font-medium text-right">Entry</th>
                  <th className="px-3 py-2.5 font-medium text-right">P&amp;L</th>
                  <th className="px-5 py-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
                {stats.copiedTrades.slice(0, 12).map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {t.masterTraderName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {t.symbol} · {t.masterSignalLatencyMs}ms
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums">
                      <span
                        className={
                          t.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                        }
                      >
                        {t.side}
                      </span>{' '}
                      · {t.lots.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      ${t.entryPrice.toFixed(2)}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-3 text-right font-mono font-semibold tabular-nums',
                        t.pnlUsd >= 0 ? 'text-emerald-500' : 'text-red-500'
                      )}
                    >
                      {t.pnlUsd >= 0
                        ? `+$${t.pnlUsd.toFixed(2)}`
                        : `-$${Math.abs(t.pnlUsd).toFixed(2)}`}
                    </td>
                    <td className="px-5 py-3 text-right font-mono uppercase text-[11px] text-slate-500 dark:text-slate-400">
                      {t.status.replace('_', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430] flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Execution Audit Log
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1E2430] max-h-96 overflow-y-auto">
            {stats.auditLog.slice(0, 15).map((entry) => (
              <div key={entry.id} className="p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {entry.action} {entry.symbol} ({entry.side})
                  </span>
                  <span
                    className={cn(
                      'font-mono text-[11px] uppercase',
                      entry.outcome === 'executed'
                        ? 'text-emerald-500'
                        : entry.outcome === 'skipped'
                        ? 'text-amber-500'
                        : 'text-red-500'
                    )}
                  >
                    {entry.outcome} · {entry.latencyMs}ms
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {entry.masterTraderName} · {entry.computedLots.toFixed(2)} lots
                  {entry.reason ? ` — ${entry.reason}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Settings Modal */}
      <CopyTradingModal
        open={editingRel !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingRel(null);
            setEditingTrader(null);
          }
        }}
        trader={editingTrader}
        accounts={stats.accounts}
        editingRelationship={editingRel}
        onCompleted={() => void loadStats()}
      />

      {/* Stop Confirmation Modal */}
      {stoppingRel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Stop Copying {stoppingRel.masterTraderName}
              </h3>
              <button
                type="button"
                onClick={() => setStoppingRel(null)}
                className="text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Future signals from {stoppingRel.masterTraderName} will no longer mirror to{' '}
              {stoppingRel.accountLabel}.
            </p>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={closePositionsOnStop}
                onChange={(e) => setClosePositionsOnStop(e.target.checked)}
                className="h-4 w-4 accent-[#FFD700]"
              />
              <span>
                Close all {stoppingRel.activePositionsCount} currently open copied
                positions immediately
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2430]">
              <button
                type="button"
                onClick={() => setStoppingRel(null)}
                className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmStop()}
                className="rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
              >
                Stop Copying
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
