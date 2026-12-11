'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Ban, Check, Send, Trash2, Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import type { TraderDashboardData } from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

export function TraderDashboardView() {
  const { token } = useAuth();
  const [traderId, setTraderId] = useState('elena-rostova');
  const [data, setData] = useState<TraderDashboardData | null>(null);

  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const [proPrice, setProPrice] = useState(49);
  const [elitePrice, setElitePrice] = useState(129);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const res = await fetch(
      `/api/trader-dashboard?traderId=${encodeURIComponent(traderId)}`,
      { credentials: 'include' }
    );
    if (!res.ok) return;
    const json = (await res.json()) as TraderDashboardData;
    setData(json);
    setBio(json.trader.bio);
    setAvatar(json.trader.avatar);
    setProPrice(json.trader.plans.find((p) => p.tier === 'pro')?.monthlyPrice ?? 49);
    setElitePrice(
      json.trader.plans.find((p) => p.tier === 'elite')?.monthlyPrice ?? 129
    );
  }, [traderId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/trader-dashboard?traderId=${encodeURIComponent(traderId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'PropPayoutsClient',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            bio,
            avatar,
            proMonthlyPrice: Number(proPrice),
            eliteMonthlyPrice: Number(elitePrice),
          }),
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as TraderDashboardData;
        setData(updated);
        setNotice('Trader profile bio & subscription pricing updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleFollowerAction = async (
    followerId: string,
    action: 'block' | 'unblock' | 'remove'
  ) => {
    const res = await fetch(
      `/api/trader-dashboard/followers?traderId=${encodeURIComponent(traderId)}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ followerId, action }),
      }
    );
    if (res.ok) {
      const updated = (await res.json()) as TraderDashboardData;
      setData(updated);
      setNotice(`Follower moderation (${action}) applied.`);
    }
  };

  const handleBroadcastSignal = async () => {
    const res = await fetch('/api/copy-trading/dispatch-master-trade', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        masterTraderId: traderId,
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'BUY',
        entryPrice: 3705.0,
        stopLoss: 3694.0,
        takeProfit: 3731.0,
      }),
    });
    if (res.ok) {
      setNotice(
        `Broadcasted XAUUSD BUY master trade to all connected WebSocket followers.`
      );
    }
  };

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-xs text-slate-500 dark:text-slate-400">
        Loading Master Trader Dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Master Trader Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Track follower AUM, monthly subscription &amp; performance fees, and broadcast signals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={traderId}
            onChange={(e) => setTraderId(e.target.value)}
            aria-label="Select master trader desk"
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="elena-rostova">Elena Rostova</option>
            <option value="kenji-takahashi">Kenji Takahashi</option>
            <option value="devon-brooks">Devon Brooks</option>
          </select>

          <button
            type="button"
            onClick={() => void handleBroadcastSignal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-2 text-xs font-semibold text-[#090B0E] whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Broadcast Trade</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-600 dark:text-emerald-400">
          {notice}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Followers Count',
            value: data.trader.stats.totalFollowers.toLocaleString(),
            sub: 'Active verified mirrors',
          },
          {
            label: 'Assets Under Management',
            value: `$${(data.trader.stats.aumUsd / 1_000_000).toFixed(2)}M`,
            sub: 'Pre-funded follower capital',
          },
          {
            label: 'Total Monthly Earnings',
            value: `$${data.earnings.totalEarningsUsd.toLocaleString()}`,
            sub: `Sub $${data.earnings.subscriptionMonthlyUsd.toLocaleString()} + Perf $${data.earnings.performanceFeeUsd.toLocaleString()}`,
          },
          {
            label: 'Desk Win Rate & Sharpe',
            value: `${data.trader.stats.winRatePct.toFixed(1)}% · ${data.trader.stats.sharpeRatio.toFixed(
              2
            )}`,
            sub: `Max DD ${data.trader.stats.maxDrawdownPct.toFixed(1)}%`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {kpi.label}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Analytics Charts: Follower Growth & Revenue */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Follower Growth
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            6-month verified copiers trajectory
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.followerGrowthSeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  strokeOpacity={0.2}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F13',
                    borderColor: '#2a2a2a',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="followers"
                  stroke="#FFD700"
                  fill="#FFD700"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Revenue Breakdown (Subscription + Performance)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Monthly recurring vs high-water performance shares
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenueSeries}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#334155"
                  strokeOpacity={0.2}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F13',
                    borderColor: '#2a2a2a',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="subscriptionUsd"
                  stackId="rev"
                  fill="#FFD700"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="performanceFeeUsd"
                  stackId="rev"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Settings & Manage Followers */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveSettings}
          className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-4 text-xs"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Desk Bio, Avatar &amp; Pricing
          </h2>
          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
              Avatar URL
            </label>
            <input
              type="text"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
              Public Trader Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Pro Tier ($/mo)
              </label>
              <input
                type="number"
                min={19}
                max={500}
                value={proPrice}
                onChange={(e) => setProPrice(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Elite Tier ($/mo)
              </label>
              <input
                type="number"
                min={49}
                max={1500}
                value={elitePrice}
                onChange={(e) => setElitePrice(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 font-semibold text-[#090B0E]"
          >
            {saving ? 'Saving...' : 'Update Desk Settings'}
          </button>
        </form>

        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430] flex items-center gap-2">
            <Users className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Manage Followers ({data.followers.length})
            </h2>
          </div>
          {data.followers.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No active followers currently assigned to this desk.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Follower</th>
                    <th className="px-3 py-2.5 font-medium">Tier</th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      Allocated
                    </th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 font-medium text-right">
                      Moderation
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
                  {data.followers.map((f) => (
                    <tr key={f.id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {f.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {f.email}
                        </div>
                      </td>
                      <td className="px-3 py-3 capitalize">{f.tier}</td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        ${f.allocatedBalanceUsd.toLocaleString()}
                      </td>
                      <td
                        className={cn(
                          'px-3 py-3 font-mono uppercase text-[11px]',
                          f.status === 'active'
                            ? 'text-emerald-500'
                            : 'text-red-500'
                        )}
                      >
                        {f.status}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              void handleFollowerAction(
                                f.id,
                                f.status === 'active' ? 'block' : 'unblock'
                              )
                            }
                            aria-label={
                              f.status === 'active'
                                ? `Block ${f.name}`
                                : `Unblock ${f.name}`
                            }
                            className="p-1.5 rounded border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-amber-500"
                          >
                            {f.status === 'active' ? (
                              <Ban className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleFollowerAction(f.id, 'remove')
                            }
                            aria-label={`Remove ${f.name}`}
                            className="p-1.5 rounded border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
