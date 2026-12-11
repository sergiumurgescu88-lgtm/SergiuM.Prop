'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  Cpu,
  CreditCard,
  GraduationCap,
  Layers,
  Minus,
  Share2,
  ShoppingBag,
} from 'lucide-react';
import {
  PLAN_CATALOG,
  type BillingCycle,
} from '@/lib/billingPlans';
import { useAuth } from '@/contexts/AuthContext';
import { useTradingStore } from '@/hooks/useTradingStore';
import { CommissionModelPanel } from '@/components/billing/CommissionModelPanel';
import { SponsorsSection } from '@/components/monetization/SponsorsSection';
import type { SponsorPartner } from '@/lib/sponsors';
import type { SubscriptionTier } from '@/types';
import { cn } from '@/lib/utils';

export interface PricingViewProps {
  onSelectPlan: (plan: SubscriptionTier, cycle: BillingCycle) => void;
  onOpenBillingPortal?: () => void;
  onOpenAffiliate?: () => void;
  onOpenCourses?: () => void;
  onOpenMerch?: () => void;
  onOpenIndicators?: () => void;
}

const COMPARISON_ROWS: Array<{
  label: string;
  free: string | boolean;
  pro: string | boolean;
  elite: string | boolean;
}> = [
  {
    label: 'Active Positions',
    free: '1 active',
    pro: 'Unlimited',
    elite: 'Unlimited',
  },
  {
    label: 'Market Data Feed',
    free: '15-min delayed',
    pro: 'Real-time WS',
    elite: 'Real-time WS + DOM',
  },
  {
    label: 'AI Trading Signals',
    free: false,
    pro: '10 signals / day',
    elite: 'Unlimited',
  },
  {
    label: 'Copy Trading Engine',
    free: false,
    pro: true,
    elite: true,
  },
  {
    label: 'Custom Pine & Quant Indicators',
    free: false,
    pro: false,
    elite: true,
  },
  {
    label: 'Institutional REST & WS API Access',
    free: false,
    pro: false,
    elite: true,
  },
  {
    label: 'White-Label Desk Licensing',
    free: false,
    pro: false,
    elite: true,
  },
  {
    label: 'Support SLA',
    free: 'Community',
    pro: 'Email support',
    elite: '24/7 Priority',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How does the 20% annual billing discount work?',
    a: 'Choosing Yearly billing locks in a 20% reduction across Pro ($470.40/year, saving $117.60) and Elite ($1,430.40/year, saving $357.60) immediately at checkout.',
  },
  {
    q: 'Can I upgrade or downgrade mid-cycle?',
    a: 'Yes. Unused time on your active paid tier is calculated automatically as a proration credit and deducted from your new plan invoice at checkout.',
  },
  {
    q: 'What happens if a recurring renewal charge fails?',
    a: 'PropPayouts Dashboard initiates a 7-day grace window with up to 3 automatic retries and email/push alerts before pausing desk execution permissions. You can update your card anytime in the Billing Portal.',
  },
  {
    q: 'Are downloadable PDF VAT/tax invoices provided?',
    a: 'Every completed checkout and renewal generates a signed PDF invoice accessible instantly inside the Billing Portal and dispatched to your account email.',
  },
];

type PricingSectionTab = 'tiers' | 'commission' | 'sponsors';

export function PricingView({
  onSelectPlan,
  onOpenBillingPortal,
  onOpenAffiliate,
  onOpenCourses,
  onOpenMerch,
  onOpenIndicators,
}: PricingViewProps) {
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [activeTab, setActiveTab] = useState<PricingSectionTab>('tiers');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [sponsorsState, setSponsorsState] = useState<{
    partners: SponsorPartner[];
    totalClicks: number;
    totalConversions: number;
  }>({ partners: [], totalClicks: 0, totalConversions: 0 });
  const { user } = useAuth();
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const currentTier = user?.subscription;

  const tiers: SubscriptionTier[] = ['free', 'pro', 'elite'];

  const loadSponsors = useCallback(async () => {
    try {
      const res = await fetch('/api/monetization/sponsors');
      if (res.ok) {
        setSponsorsState(await res.json());
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'sponsors' && sponsorsState.partners.length === 0) {
      void loadSponsors();
    }
  }, [activeTab, loadSponsors, sponsorsState.partners.length]);

  return (
    <div className="space-y-8">
      {/* Header + Billing Cycle Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-6">
        <div>
          <p className="text-xs font-medium tracking-wider uppercase text-[#B45309] dark:text-[#FFD700]">
            Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Membership Plans &amp; Desk Monetization Hub
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Transparent subscriptions, copy trading HWM commissions, broker partnerships, academy courses, indicators, and merch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenBillingPortal && (
            <button
              type="button"
              onClick={onOpenBillingPortal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
            >
              <CreditCard className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
              <span>Billing Portal</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenAffiliate ? onOpenAffiliate() : setActiveRoute('affiliate')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>Affiliate (20%)</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenCourses ? onOpenCourses() : setActiveRoute('courses')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
          >
            <GraduationCap className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>Courses</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenIndicators
                ? onOpenIndicators()
                : setActiveRoute('indicators')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
          >
            <Cpu className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>Indicators</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenMerch ? onOpenMerch() : setActiveRoute('merch')
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>Merch</span>
          </button>

          {activeTab === 'tiers' && (
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-100 dark:bg-[#101318] p-1"
            >
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                  cycle === 'monthly'
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCycle('yearly')}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                  cycle === 'yearly'
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                Yearly · Save 20%
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Monetization Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <button
          type="button"
          onClick={() => setActiveTab('tiers')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'tiers'
              ? 'border-[#FFD700] bg-[#FFD700] text-[#090B0E]'
              : 'border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300'
          )}
        >
          <CreditCard className="h-3.5 w-3.5" />
          Subscription Tiers
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('commission')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'commission'
              ? 'border-[#FFD700] bg-[#FFD700] text-[#090B0E]'
              : 'border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300'
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          Copy Trading Commission (HWM &amp; AUM)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sponsors')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors',
            activeTab === 'sponsors'
              ? 'border-[#FFD700] bg-[#FFD700] text-[#090B0E]'
              : 'border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300'
          )}
        >
          <Award className="h-3.5 w-3.5" />
          Sponsored Brokers &amp; Webinars
        </button>
      </div>

      {activeTab === 'commission' && <CommissionModelPanel />}

      {activeTab === 'sponsors' && (
        <SponsorsSection
          partners={sponsorsState.partners}
          totalClicks={sponsorsState.totalClicks}
          totalConversions={sponsorsState.totalConversions}
          onRefresh={(next) => setSponsorsState(next)}
        />
      )}

      {activeTab === 'tiers' && (
        <>
      {/* 3 Pricing Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {tiers.map((tierId) => {
          const plan = PLAN_CATALOG[tierId];
          const isFeatured = tierId === 'pro';
          const isCurrent = currentTier === tierId;
          const displayMonthly =
            plan.monthlyPrice === 0
              ? 0
              : cycle === 'yearly'
              ? Number((plan.yearlyTotalPrice / 12).toFixed(2))
              : plan.monthlyPrice;

          return (
            <div
              key={tierId}
              className={cn(
                'flex flex-col justify-between rounded-xl border bg-white dark:bg-[#101318] p-6 transition-colors',
                isFeatured
                  ? 'border-[#FFD700] ring-1 ring-[#FFD700]/40'
                  : 'border-slate-200 dark:border-[#1E2430]'
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {plan.audience}
                  </span>
                  {isFeatured && (
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#FFD700]">
                      Recommended
                    </span>
                  )}
                </div>

                <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {plan.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 min-h-[2.25rem]">
                  {plan.tagline}
                </p>

                <div className="mt-5 pb-5 border-b border-slate-200 dark:border-[#1E2430]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      ${displayMonthly}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      / month
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {plan.monthlyPrice === 0
                      ? 'No credit card required'
                      : cycle === 'yearly'
                      ? `Billed $${plan.yearlyTotalPrice.toFixed(2)} annually (20% off)`
                      : 'Billed monthly · Cancel anytime'}
                  </div>
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        className="h-4 w-4 shrink-0 text-[#D97706] dark:text-[#FFD700] mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => onSelectPlan(tierId, cycle)}
                  className={cn(
                    'w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap',
                    isFeatured
                      ? 'bg-[#FFD700] hover:bg-[#FFC400] text-[#090B0E]'
                      : 'border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] hover:border-[#FFD700]/60 text-slate-900 dark:text-slate-100'
                  )}
                >
                  <span>
                    {isCurrent
                      ? `Renew ${plan.name}`
                      : tierId === 'free'
                      ? 'Select Free Tier'
                      : `Upgrade to ${plan.name}`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Feature Comparison Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1E2430]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Feature &amp; Entitlement Comparison
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                <th className="px-6 py-3 font-medium">Capability</th>
                <th className="px-6 py-3 font-medium">Free ($0)</th>
                <th className="px-6 py-3 font-medium text-[#B45309] dark:text-[#FFD700]">
                  Pro ($49/mo)
                </th>
                <th className="px-6 py-3 font-medium">Elite ($149/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.label}
                  className="hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                    {row.label}
                  </td>
                  {(['free', 'pro', 'elite'] as const).map((tierKey) => {
                    const cell = row[tierKey];
                    return (
                      <td
                        key={tierKey}
                        className="px-6 py-3.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums"
                      >
                        {typeof cell === 'boolean' ? (
                          cell ? (
                            <Check
                              className="h-4 w-4 text-emerald-500"
                              aria-label="Included"
                            />
                          ) : (
                            <Minus
                              className="h-4 w-4 text-slate-400 dark:text-slate-600"
                              aria-label="Not included"
                            />
                          )
                        ) : (
                          cell
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Billing FAQ */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-[#1E2430]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={item.q} className="py-3.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left text-xs font-medium text-slate-900 dark:text-slate-100 hover:text-[#B45309] dark:hover:text-[#FFD700] transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-slate-400 transition-transform',
                      isOpen && 'rotate-180 text-[#FFD700]'
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
