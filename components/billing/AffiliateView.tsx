'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  Check,
  Copy,
  DollarSign,
  MousePointerClick,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AffiliateDashboardData,
  AffiliatePayoutMethod,
} from '@/lib/affiliate';
import { useAuth } from '@/contexts/AuthContext';

export function AffiliateView() {
  const { token } = useAuth();
  const [data, setData] = useState<AffiliateDashboardData | null>(null);
  const [copied, setCopied] = useState(false);

  // Payout form state
  const [payoutMethod, setPayoutMethod] =
    useState<AffiliatePayoutMethod>('PayPal');
  const [destination, setDestination] = useState('payouts@aurumtrader.io');
  const [amount, setAmount] = useState('50');
  const [payoutBusy, setPayoutBusy] = useState(false);

  // Referral tracking test form
  const [refEmail, setRefEmail] = useState('');
  const [refPlan, setRefPlan] = useState<'free' | 'pro' | 'elite'>('pro');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAffiliate = useCallback(async () => {
    try {
      const res = await fetch('/api/affiliate', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const json = (await res.json()) as AffiliateDashboardData;
      setData(json);
    } catch {
      setError('Unable to load affiliate dashboard.');
    }
  }, [token]);

  useEffect(() => {
    void loadAffiliate();
  }, [loadAffiliate]);

  const handleCopy = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(data.referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSimulateClick = async () => {
    setError(null);
    try {
      const res = await fetch('/api/affiliate/click', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        setData((await res.json()) as AffiliateDashboardData);
      }
    } catch {
      // Ignored safely
    }
  };

  const handleTrackReferral = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/affiliate/track', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          referredEmail: refEmail,
          plan: refPlan,
        }),
      });
      const json = (await res.json()) as AffiliateDashboardData & {
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Failed to record referral.');
      setData(json);
      setRefEmail('');
      setMessage('Referral attribution recorded with 20% recurring schedule.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to track referral.');
    }
  };

  const handleRequestPayout = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setPayoutBusy(true);
    try {
      const res = await fetch('/api/affiliate/payout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          method: payoutMethod,
          destination,
          amount: Number(amount),
        }),
      });
      const json = (await res.json()) as AffiliateDashboardData & {
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Payout request rejected.');
      setData(json);
      setMessage(
        `Payout of $${Number(amount).toFixed(2)} via ${payoutMethod} queued.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payout request failed.');
    } finally {
      setPayoutBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-xs text-slate-500 dark:text-slate-400">
        Loading partner commission ledger...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#FFD700]">
            Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Partner Affiliate Program
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Earn {data.commissionRatePct}% recurring commission for the first{' '}
            {data.recurringCapMonths} months plus high-volume conversion bonuses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5">
            <span className="font-mono text-xs text-slate-700 dark:text-slate-200 truncate max-w-[240px]">
              {data.referralLink}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded bg-[#FFD700] hover:bg-[#FFC400] px-2.5 py-1 text-[11px] font-semibold text-[#090B0E] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleSimulateClick()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
          >
            <MousePointerClick className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            Record Click
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-400">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* 5-KPI Funnel & Earnings Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {[
          {
            label: 'Clicks / Sign-Ups',
            value: `${data.clicksCount} / ${data.totalReferrals}`,
            sub: `${data.signupsCount} pending upgrade`,
          },
          {
            label: 'Paid Conversions',
            value: String(data.convertedCount),
            sub: `${data.conversionRatePct}% conversion rate`,
          },
          {
            label: 'Volume Bonus Tier',
            value: `+$${data.volumeBonusEarned.toFixed(0)}`,
            sub: data.volumeBonusTier,
          },
          {
            label: 'Total Earned',
            value: `$${data.totalEarned.toFixed(2)}`,
            sub: '20% recurring + volume bonus',
          },
          {
            label: 'Available Balance',
            value: `$${data.availableBalance.toFixed(2)}`,
            sub: 'Min payout $25.00 USD',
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
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {kpi.sub}
            </div>
          </div>
        ))}
      </div>

      {/* High-Volume Bonus Schedule Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
          <Award className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
          <span>High-Volume Referral Bonuses</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
          <span>3+ Paid: +$25</span>
          <span>·</span>
          <span>5+ Paid: +$75</span>
          <span>·</span>
          <span>10+ Paid: +$200</span>
          <span>·</span>
          <span className="text-[#B45309] dark:text-[#FFD700] font-semibold">
            25+ Paid: +$500 Nightmare Partner
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Referrals Table + Tracker */}
        <div className="xl:col-span-7 space-y-6">
          <form
            onSubmit={handleTrackReferral}
            className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
              <span>Record Partner Referral</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="email"
                required
                placeholder="trader@desk.com"
                value={refEmail}
                onChange={(e) => setRefEmail(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={refPlan}
                onChange={(e) =>
                  setRefPlan(e.target.value as 'free' | 'pro' | 'elite')
                }
                className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="free">Free ($0 sign-up)</option>
                <option value="pro">Pro ($9.80/mo comm)</option>
                <option value="elite">Elite ($29.80/mo comm)</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-1.5 text-xs font-semibold text-[#090B0E] whitespace-nowrap"
              >
                Track Referral
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2430] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Attributed Referrals
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Trader</th>
                    <th className="px-5 py-2.5 font-medium">Plan</th>
                    <th className="px-5 py-2.5 font-medium">Monthly 20%</th>
                    <th className="px-5 py-2.5 font-medium">Term</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
                  {data.referrals.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 text-slate-800 dark:text-slate-200">
                        {r.referredEmail}
                      </td>
                      <td className="px-5 py-3 capitalize text-slate-600 dark:text-slate-300">
                        {r.plan}
                      </td>
                      <td className="px-5 py-3 font-mono tabular-nums text-emerald-500">
                        ${r.monthlyCommission.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {r.monthsCredited}/{r.maxRecurringMonths} mo
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Payout Request + History */}
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={handleRequestPayout}
            className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
              <span>Request Commission Payout</span>
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">
                  Payout Rail
                </label>
                <select
                  value={payoutMethod}
                  onChange={(e) => {
                    const next = e.target.value as AffiliatePayoutMethod;
                    setPayoutMethod(next);
                    if (next === 'Crypto (USDT)') {
                      setDestination('TX8mN9pQ...USDT_TRC20');
                    } else if (next === 'Bank Transfer') {
                      setDestination('RO49AAAA1B31007593840000');
                    } else {
                      setDestination('payouts@aurumtrader.io');
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="PayPal">PayPal</option>
                  <option value="Bank Transfer">Bank Transfer (SWIFT/SEPA)</option>
                  <option value="Crypto (USDT)">Crypto (USDT · TRC-20 / ERC-20)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">
                  {payoutMethod === 'PayPal'
                    ? 'PayPal Email'
                    : payoutMethod === 'Crypto (USDT)'
                    ? 'USDT Wallet Address (TRC-20 / ERC-20)'
                    : 'IBAN / Account Reference'}
                </label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">
                  Amount (USD · Available ${data.availableBalance.toFixed(2)})
                </label>
                <input
                  type="number"
                  min={25}
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={payoutBusy || data.availableBalance < 25}
                className="w-full rounded-lg bg-[#FFD700] hover:bg-[#FFC400] disabled:opacity-50 px-4 py-2 font-semibold text-[#090B0E]"
              >
                {payoutBusy ? 'Submitting Payout...' : 'Withdraw Balance'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Payout History
            </h3>
            <div className="space-y-2">
              {data.payouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 text-xs border-b border-slate-200 dark:border-[#1E2430] last:border-0 pb-2 last:pb-0"
                >
                  <div>
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      {p.method} · {p.destination}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {p.requestedAt}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      ${p.amount.toFixed(2)}
                    </div>
                    <div className="text-[11px] uppercase font-mono text-emerald-500">
                      {p.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
