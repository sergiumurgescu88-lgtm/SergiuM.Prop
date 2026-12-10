'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Youtube,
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
  CopyTraderTier,
  CopyTradingStatsPayload,
  MasterTraderProfile,
  PreFundedAccount,
} from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

export interface TraderProfileViewProps {
  traderId: string;
  onBack?: () => void;
  onCopyStarted?: () => void;
}

export function TraderProfileView({
  traderId,
  onBack,
  onCopyStarted,
}: TraderProfileViewProps) {
  const { token } = useAuth();
  const [trader, setTrader] = useState<MasterTraderProfile | null>(null);
  const [accounts, setAccounts] = useState<PreFundedAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTier, setModalTier] = useState<CopyTraderTier>('pro');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const [traderRes, statsRes] = await Promise.all([
        fetch(`/api/copy-trading/traders/${encodeURIComponent(traderId)}`, {
          credentials: 'include',
        }),
        fetch('/api/copy-trading/stats', {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }),
      ]);

      if (traderRes.ok) {
        const tData = (await traderRes.json()) as {
          trader: MasterTraderProfile;
        };
        setTrader(tData.trader);
      }
      if (statsRes.ok) {
        const sData = (await statsRes.json()) as CopyTradingStatsPayload;
        setAccounts(sData.accounts);
        if (!traderRes.ok && sData.traders[0]) {
          setTrader(sData.traders[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [traderId, token]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const openCopyWithTier = (tier: CopyTraderTier) => {
    setModalTier(tier);
    setModalOpen(true);
  };

  if (loading || !trader) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-xs text-slate-500 dark:text-slate-400">
        Loading verified trader profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-6">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Expert Traders</span>
          </button>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <OptimizedImage
              src={trader.avatar}
              alt={`${trader.name} portrait`}
              width={64}
              height={64}
              sizes="64px"
              priority
              className="h-16 w-16 rounded-xl object-cover border border-slate-200 dark:border-[#2a2a2a] shrink-0"
              fallback={
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#FFD700]/20 font-mono text-lg font-bold text-[#B45309] dark:text-[#FFD700]">
                  {trader.name.slice(0, 2).toUpperCase()}
                </span>
              }
            />

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {trader.name}
                </h1>
                {trader.verified && (
                  <BadgeCheck
                    className="h-5 w-5 text-[#D97706] dark:text-[#FFD700]"
                    aria-label="Verified Master Trader"
                  />
                )}
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {trader.username}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                {trader.bio}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{trader.location}</span>
                </span>
                {trader.socials.twitter && (
                  <a
                    href={trader.socials.twitter}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#FFD700]"
                  >
                    <span>X / Twitter</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {trader.socials.youtube && (
                  <a
                    href={trader.socials.youtube}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#FFD700]"
                  >
                    <Youtube className="h-3.5 w-3.5" />
                    <span>YouTube</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openCopyWithTier('pro')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-5 py-2.5 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Trader</span>
            </button>
          </div>
        </div>

        {/* 7 Performance Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 pt-5 border-t border-slate-200 dark:border-[#1E2430]">
          {[
            {
              label: 'Followers',
              value: trader.stats.totalFollowers.toLocaleString(),
            },
            {
              label: 'Total AUM',
              value: `$${(trader.stats.aumUsd / 1_000_000).toFixed(2)}M`,
              accent: true,
            },
            {
              label: 'Win Rate',
              value: `${trader.stats.winRatePct.toFixed(1)}%`,
            },
            {
              label: 'Total P&L',
              value: `+$${trader.stats.totalPnlUsd.toLocaleString()}`,
              positive: true,
            },
            {
              label: 'Max Drawdown',
              value: `${trader.stats.maxDrawdownPct.toFixed(1)}%`,
            },
            {
              label: 'Sharpe Ratio',
              value: trader.stats.sharpeRatio.toFixed(2),
            },
            {
              label: 'Trading Since',
              value: trader.stats.tradingSince,
            },
          ].map((stat) => (
            <div key={stat.label}>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {stat.label}
              </div>
              <div
                className={cn(
                  'mt-1 font-mono text-sm font-semibold tabular-nums',
                  stat.accent
                    ? 'text-[#B45309] dark:text-[#FFD700]'
                    : stat.positive
                    ? 'text-emerald-500'
                    : 'text-slate-900 dark:text-slate-100'
                )}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Equity Curve */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              30-Day Verified Equity Curve
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Master desk balance growth vs gold benchmark
            </p>
          </div>
          <span className="font-mono text-xs text-[#B45309] dark:text-[#FFD700]">
            {trader.supportedSymbols.join(' · ')}
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trader.equityCurve}>
              <defs>
                <linearGradient id="traderEqGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFD700" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FFD700" stopOpacity={0.0} />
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
                formatter={(val) => [`$${Number(val).toLocaleString()}`, 'Equity']}
              />
              <Area
                type="monotone"
                dataKey="equity"
                stroke="#FFD700"
                strokeWidth={2}
                fill="url(#traderEqGrad)"
              />
              <Area
                type="monotone"
                dataKey="benchmark"
                stroke="#64748B"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="none"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Subscription Plans (Free / Pro / Elite) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {trader.plans.map((plan) => (
          <div
            key={plan.tier}
            className={cn(
              'flex flex-col justify-between rounded-xl border bg-white dark:bg-[#101318] p-5',
              plan.tier === 'pro'
                ? 'border-[#FFD700]'
                : 'border-slate-200 dark:border-[#1E2430]'
            )}
          >
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {plan.latencyLabel}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {plan.name}
                </h3>
                <span className="font-mono text-lg font-bold tabular-nums text-[#B45309] dark:text-[#FFD700]">
                  ${plan.monthlyPrice}
                  <span className="text-xs font-normal text-slate-500">/mo</span>
                </span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-[#FFD700] mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => openCopyWithTier(plan.tier)}
              className={cn(
                'mt-5 w-full rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
                plan.tier === 'pro'
                  ? 'bg-[#FFD700] hover:bg-[#FFC400] text-[#090B0E]'
                  : 'border border-slate-200 dark:border-[#2a2a2a] hover:border-[#FFD700]/60 text-slate-900 dark:text-slate-100'
              )}
            >
              Copy with {plan.name}
            </button>
          </div>
        ))}
      </div>

      {/* Active Public Positions & Last 30 Days Recent Trades */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Public Active Positions ({trader.activePositions.length})
            </h2>
          </div>
          {!trader.publicPositionsVisible || trader.activePositions.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No public active positions open right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Symbol</th>
                    <th className="px-3 py-2.5 font-medium">Side</th>
                    <th className="px-3 py-2.5 font-medium text-right">Entry</th>
                    <th className="px-5 py-2.5 font-medium text-right">Open P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
                  {trader.activePositions.map((pos) => (
                    <tr key={pos.id}>
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {pos.symbol} · {pos.lots.toFixed(2)} lots
                      </td>
                      <td
                        className={cn(
                          'px-3 py-3 font-mono font-semibold',
                          pos.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                        )}
                      >
                        {pos.side}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        ${pos.entryPrice.toFixed(2)}
                      </td>
                      <td
                        className={cn(
                          'px-5 py-3 text-right font-mono font-semibold tabular-nums',
                          pos.unrealizedPnl >= 0 ? 'text-emerald-500' : 'text-red-500'
                        )}
                      >
                        +${pos.unrealizedPnl.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Trades (Last 30 Days)
            </h2>
          </div>
          {trader.recentTrades.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Closed trade log populates as settled positions finalize.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Instrument</th>
                    <th className="px-3 py-2.5 font-medium">Entry / Exit</th>
                    <th className="px-3 py-2.5 font-medium text-right">R</th>
                    <th className="px-5 py-2.5 font-medium text-right">P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
                  {trader.recentTrades.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {t.symbol} ·{' '}
                        <span
                          className={
                            t.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                          }
                        >
                          {t.side}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {t.entryPrice.toFixed(2)} → {t.exitPrice.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        {t.rMultiple > 0 ? `+${t.rMultiple}R` : `${t.rMultiple}R`}
                      </td>
                      <td
                        className={cn(
                          'px-5 py-3 text-right font-mono font-semibold tabular-nums',
                          t.pnlUsd >= 0 ? 'text-emerald-500' : 'text-red-500'
                        )}
                      >
                        {t.pnlUsd >= 0
                          ? `+$${t.pnlUsd.toLocaleString()}`
                          : `-$${Math.abs(t.pnlUsd).toLocaleString()}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <CopyTradingModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        trader={trader}
        accounts={accounts}
        initialTier={modalTier}
        onCompleted={() => {
          void loadProfile();
          onCopyStarted?.();
        }}
      />
    </div>
  );
}
