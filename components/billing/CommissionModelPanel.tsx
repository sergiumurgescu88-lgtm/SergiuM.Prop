'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Layers } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type {
  CommissionDashboardState,
  CommissionModelType,
} from '@/lib/commission';
import { cn } from '@/lib/utils';

export function CommissionModelPanel() {
  const [dashboard, setDashboard] = useState<CommissionDashboardState | null>(
    null
  );
  const [simModel, setSimModel] = useState<CommissionModelType>('hybrid');
  const [simAum, setSimAum] = useState('200000');
  const [simHwm, setSimHwm] = useState('205000');
  const [simEquity, setSimEquity] = useState('221500');
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCommission = useCallback(async () => {
    try {
      const res = await fetch('/api/monetization/commission');
      if (res.ok) {
        setDashboard((await res.json()) as CommissionDashboardState);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    void loadCommission();
  }, [loadCommission]);

  const previewCalc = useMemo(() => {
    const aum = Math.max(0, Number(simAum) || 0);
    const hwm = Math.max(0, Number(simHwm) || 0);
    const equity = Math.max(0, Number(simEquity) || 0);
    const profitAboveHwm = Math.max(0, equity - hwm);
    const tiers = dashboard?.tiers ?? [];
    const tier =
      tiers.find(
        (t) => aum >= t.minAumUsd && (t.maxAumUsd === null || aum <= t.maxAumUsd)
      ) ?? tiers[tiers.length - 1];
    const baseFee =
      simModel === 'subscription' || simModel === 'hybrid'
        ? tier?.monthlyFeeUsd ?? 79
        : 0;
    const perfRate =
      simModel === 'performance' ? 0.2 : simModel === 'hybrid' ? 0.12 : 0;
    const perfFee = profitAboveHwm * perfRate;
    return {
      tierLabel: tier?.label ?? 'Institutional',
      profitAboveHwm,
      baseFee,
      perfFee,
      totalFee: baseFee + perfFee,
      newHwm: Math.max(hwm, equity),
    };
  }, [dashboard?.tiers, simAum, simEquity, simHwm, simModel]);

  const handleSettle = async (accountId: string) => {
    setSettlingId(accountId);
    setNotice(null);
    try {
      const res = await fetch('/api/monetization/commission/settle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ accountId }),
      });
      const json = await res.json();
      if (res.ok && json.dashboard) {
        setDashboard(json.dashboard as CommissionDashboardState);
        setNotice(
          `Settled $${json.settlement.totalFeeUsd.toFixed(2)} (${json.settlement.stripeReference}) and updated HWM to $${json.settlement.newHwmUsd.toLocaleString('en-US')}.`
        );
      }
    } finally {
      setSettlingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          {
            id: 'performance' as const,
            title: 'Performance-Based (20% HWM)',
            fee: '20% of Net New Profits',
            desc: 'Pure alignment: charged monthly only on equity above each follower account’s High-Water Mark.',
          },
          {
            id: 'subscription' as const,
            title: 'AUM-Tiered Subscription',
            fee: '$29 – $299 / month',
            desc: 'Predictable flat monthly seat fee scaled by funded AUM bracket ($25k up to $500k+ desks).',
          },
          {
            id: 'hybrid' as const,
            title: 'Hybrid Desk Model',
            fee: 'AUM Base + 12% HWM',
            desc: 'Institutional standard combining predictable recurring base infrastructure fee with 12% profit share.',
          },
        ].map((card) => (
          <div
            key={card.id}
            onClick={() => setSimModel(card.id)}
            className={cn(
              'cursor-pointer rounded-xl border bg-white dark:bg-[#101318] p-5 transition-colors',
              simModel === card.id
                ? 'border-[#FFD700] ring-1 ring-[#FFD700]/40'
                : 'border-slate-200 dark:border-[#1E2430]'
            )}
          >
            <div className="text-xs font-semibold text-[#B45309] dark:text-[#FFD700]">
              {card.fee}
            </div>
            <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
              {card.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {card.desc}
            </p>
          </div>
        ))}
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Card
          className="xl:col-span-5"
          title="High-Water Mark & AUM Fee Simulator"
          subtitle="Preview monthly copy-trading settlement before Stripe billing"
        >
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {(['performance', 'subscription', 'hybrid'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSimModel(m)}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-xs font-semibold capitalize',
                    simModel === m
                      ? 'border-[#FFD700] bg-[#FFD700]/15 text-[#B45309] dark:text-[#FFD700]'
                      : 'border-slate-200 dark:border-[#242934] text-slate-500'
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <Input
              label="Allocated AUM ($)"
              type="number"
              value={simAum}
              onChange={(e) => setSimAum(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Previous HWM ($)"
                type="number"
                value={simHwm}
                onChange={(e) => setSimHwm(e.target.value)}
              />
              <Input
                label="Ending Equity ($)"
                type="number"
                value={simEquity}
                onChange={(e) => setSimEquity(e.target.value)}
              />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] p-4 space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">AUM Bracket</span>
                <span className="text-slate-900 dark:text-white">
                  {previewCalc.tierLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Profit Above HWM</span>
                <span className="text-emerald-500">
                  +${previewCalc.profitAboveHwm.toLocaleString('en-US')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Monthly Base Fee</span>
                <span>${previewCalc.baseFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Performance Fee</span>
                <span>${previewCalc.perfFee.toFixed(2)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-[#242934] flex justify-between font-bold text-sm">
                <span className="flex items-center gap-1.5 font-sans">
                  <Calculator className="h-3.5 w-3.5 text-[#D4AF37]" />
                  Monthly Settlement
                </span>
                <span className="text-[#D4AF37]">
                  ${previewCalc.totalFee.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card
          className="xl:col-span-7"
          title="Active Follower HWM Accounts & Monthly Stripe Settlements"
          subtitle={`Total settled volume: $${(
            dashboard?.totalRevenueSettledUsd ?? 0
          ).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
        >
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-[#242934] text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Follower Account</th>
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">HWM</th>
                    <th className="py-2 pr-3">Equity</th>
                    <th className="py-2 text-right">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2430]">
                  {(dashboard?.accounts ?? []).map((acc) => (
                    <tr key={acc.id}>
                      <td className="py-3 pr-3 font-medium text-slate-900 dark:text-white">
                        {acc.followerName}
                      </td>
                      <td className="py-3 pr-3 capitalize font-mono text-[#D4AF37]">
                        {acc.model}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums">
                        ${acc.highWaterMarkUsd.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums text-emerald-500">
                        ${acc.currentEquityUsd.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          loading={settlingId === acc.id}
                          onClick={() => handleSettle(acc.id)}
                        >
                          Settle Month
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-[#242934] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
                Recent Stripe Commission Settlements
              </div>
              {(dashboard?.settlements ?? []).slice(0, 4).map((st) => (
                <div
                  key={st.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {st.followerName}
                    </span>
                    <span className="ml-2 font-mono text-[11px] text-slate-400">
                      {st.periodLabel} · {st.stripeReference}
                    </span>
                  </div>
                  <div className="font-mono font-bold tabular-nums text-emerald-500">
                    +${st.totalFeeUsd.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
