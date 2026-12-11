'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CreditCard,
  Download,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  PLAN_CATALOG,
  tokenizeCardDetails,
  type BillingCycle,
  type InvoiceRecord,
  type SubscriptionRecord,
} from '@/lib/billingPlans';
import type { DunningRecord } from '@/lib/dunning';
import { useAuth } from '@/contexts/AuthContext';
import type { SubscriptionTier } from '@/types';
import { cn } from '@/lib/utils';

export interface BillingPortalViewProps {
  onGoToCheckout: (plan: SubscriptionTier, cycle: BillingCycle) => void;
  onGoToPricing: () => void;
}

const CANCEL_REASONS = [
  'Too expensive for current trading size',
  'Completed my FTMO evaluation',
  'Missing specific broker or indicator integration',
  'Taking a temporary trading break',
  'Other',
];

export function BillingPortalView({
  onGoToCheckout,
  onGoToPricing,
}: BillingPortalViewProps) {
  const { token, isAuthenticated, refreshToken } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(
    null
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [dunning, setDunning] = useState<DunningRecord | null>(null);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Payment method update drawer state
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardSaving, setCardSaving] = useState(false);

  // Cancel modal state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [canceling, setCanceling] = useState(false);

  // Dunning trigger state
  const [dunningBusy, setDunningBusy] = useState(false);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/overview', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error('Unable to load billing overview.');
      const data = (await res.json()) as {
        subscription: SubscriptionRecord;
        invoices: InvoiceRecord[];
        dunning: DunningRecord;
        stripeConfigured: boolean;
      };
      setSubscription(data.subscription);
      setInvoices(data.invoices);
      setDunning(data.dunning);
      setStripeConfigured(data.stripeConfigured);
      if (data.subscription.customerName && !cardholderName) {
        setCardholderName(data.subscription.customerName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load billing.');
    } finally {
      setLoading(false);
    }
  }, [token, cardholderName]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const handleUpdateCard = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setCardSaving(true);

    try {
      const addr = subscription?.paymentMethod?.billingAddress ?? {
        line1: '14 Threadneedle Street',
        city: 'London',
        country: 'GB',
        postalCode: 'EC2R 8HP',
      };
      const tokenized = tokenizeCardDetails({
        cardNumber,
        expiry,
        cvc,
        cardholderName,
        billingAddress: addr,
      });

      const res = await fetch('/api/billing/subscription/payment-method', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ paymentMethod: tokenized }),
      });

      const data = (await res.json()) as {
        subscription?: SubscriptionRecord;
        error?: string;
      };
      if (!res.ok || !data.subscription) {
        throw new Error(data.error || 'Unable to update card.');
      }

      setSubscription(data.subscription);
      setCardNumber('');
      setExpiry('');
      setCvc('');
      setShowCardForm(false);
      setFeedback(
        `Payment method updated to ${tokenized.brand} •••• ${tokenized.last4}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update card.');
    } finally {
      setCardSaving(false);
    }
  };

  const handleCancelSubscription = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setCanceling(true);

    try {
      const res = await fetch('/api/billing/subscription/cancel', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: cancelReason }),
      });

      const data = (await res.json()) as {
        subscription?: SubscriptionRecord;
        error?: string;
      };
      if (!res.ok || !data.subscription) {
        throw new Error(data.error || 'Cancellation failed.');
      }

      setSubscription(data.subscription);
      setShowCancelModal(false);
      setFeedback(
        `Subscription scheduled to cancel at period end (${data.subscription.currentPeriodEnd.slice(
          0,
          10
        )}).`
      );
      if (isAuthenticated) await refreshToken().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCanceling(false);
    }
  };

  const handleSimulateFailure = async () => {
    setDunningBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/dunning/simulate-failure', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = (await res.json()) as {
        dunning: DunningRecord;
        subscription: SubscriptionRecord;
      };
      if (res.ok) {
        setDunning(data.dunning);
        setSubscription(data.subscription);
        setFeedback('Payment failure simulated; 7-day grace period active.');
      }
    } finally {
      setDunningBusy(false);
    }
  };

  const handleRetryDunning = async (succeed: boolean) => {
    setDunningBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/dunning/retry', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ succeed }),
      });
      const data = (await res.json()) as {
        dunning: DunningRecord;
        subscription: SubscriptionRecord;
      };
      if (res.ok) {
        setDunning(data.dunning);
        setSubscription(data.subscription);
        setFeedback(
          succeed
            ? 'Payment recovered. Subscription restored to Active.'
            : `Dunning retry processed (Attempt ${data.dunning.attemptCount}/${data.dunning.maxAttempts}).`
        );
      }
    } finally {
      setDunningBusy(false);
    }
  };

  if (loading || !subscription) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 text-xs text-slate-500 dark:text-slate-400">
        Loading subscription billing desk...
      </div>
    );
  }

  const planDef = PLAN_CATALOG[subscription.plan];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Billing Portal &amp; Invoices
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manage plan renewals, tokenized cards, PDF VAT invoices, and payment retries
            {stripeConfigured ? ' · Live Stripe Connected' : ' · Preview Billing Engine'}.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToPricing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-2 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
        >
          <span>Compare Plans</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-400">
          {feedback}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Top Grid: Subscription Overview + Upgrade/Downgrade */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Current Subscription
              </div>
              <div className="mt-1 flex items-center gap-3">
                <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                  {planDef.name} Plan
                </span>
                <span
                  className={cn(
                    'text-xs font-mono font-semibold uppercase',
                    subscription.status === 'active'
                      ? 'text-emerald-500'
                      : subscription.status === 'past_due'
                      ? 'text-amber-500'
                      : 'text-red-500'
                  )}
                >
                  {subscription.status.replace('_', ' ')}
                </span>
              </div>
            </div>

            <div className="text-right">
              <div className="font-mono text-xl font-bold tabular-nums text-[#B45309] dark:text-[#FFD700]">
                $
                {subscription.cycle === 'yearly'
                  ? planDef.yearlyTotalPrice.toFixed(2)
                  : planDef.monthlyPrice.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Billed {subscription.cycle}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-[#1E2430] text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {subscription.cancelAtPeriodEnd
                  ? 'Access Ends On'
                  : 'Next Renewal Date'}
              </span>
              <div className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100">
                {subscription.currentPeriodEnd.slice(0, 10)}
              </div>
            </div>

            <div>
              <span className="text-slate-500 dark:text-slate-400">
                Payment Method
              </span>
              <div className="mt-1 font-mono font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <CreditCard className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
                {subscription.paymentMethod
                  ? `${subscription.paymentMethod.brand} •••• ${subscription.paymentMethod.last4} (${String(
                      subscription.paymentMethod.expMonth
                    ).padStart(2, '0')}/${subscription.paymentMethod.expYear})`
                  : 'No card attached'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowCardForm((v) => !v)}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
            >
              {showCardForm ? 'Hide Card Form' : 'Update Payment Method'}
            </button>

            {subscription.status !== 'canceled' && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="rounded-lg border border-red-500/30 px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap"
              >
                Cancel Subscription
              </button>
            )}
          </div>

          {showCardForm && (
            <form
              onSubmit={handleUpdateCard}
              className="mt-4 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#16181D] p-4 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Replace Tokenized Payment Card
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Card Number"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  placeholder="MM/YY"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="password"
                  required
                  maxLength={4}
                  placeholder="CVC"
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  required
                  placeholder="Cardholder"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCardForm(false)}
                  className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={cardSaving}
                  className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 py-1.5 text-xs font-semibold text-[#090B0E]"
                >
                  {cardSaving ? 'Tokenizing...' : 'Save Card'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Upgrade / Downgrade Switcher */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Upgrade / Downgrade Plan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switching plans calculates an immediate mid-cycle proration credit on checkout.
          </p>

          <div className="space-y-2.5">
            {(['free', 'pro', 'elite'] as SubscriptionTier[]).map((tierId) => {
              const tier = PLAN_CATALOG[tierId];
              const isCurrent = subscription.plan === tierId;
              return (
                <div
                  key={tierId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-[#242424] px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tier.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      ${tier.monthlyPrice}/mo · {tier.limits.activePositions}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => onGoToCheckout(tierId, subscription.cycle)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors',
                      isCurrent
                        ? 'border border-slate-200 dark:border-[#2a2a2a] text-slate-400 cursor-default'
                        : 'bg-[#FFD700] hover:bg-[#FFC400] text-[#090B0E]'
                    )}
                  >
                    {isCurrent
                      ? 'Active'
                      : tier.monthlyPrice > planDef.monthlyPrice
                      ? 'Upgrade'
                      : 'Switch'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dunning & Payment Recovery Card */}
      {dunning && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              {dunning.status === 'suspended' ? (
                <ShieldAlert className="h-5 w-5 text-red-500" />
              ) : dunning.status === 'grace_period' ||
                dunning.status === 'retrying' ? (
                <AlertTriangle className="h-5 w-5 text-amber-500" />
              ) : (
                <RefreshCw className="h-5 w-5 text-emerald-500" />
              )}
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Dunning &amp; Retry Protection
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Status:{' '}
                  <span className="font-mono font-medium uppercase text-slate-800 dark:text-slate-200">
                    {dunning.status.replace('_', ' ')}
                  </span>{' '}
                  · Retries: {dunning.attemptCount}/{dunning.maxAttempts} · 7-day grace window
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={dunningBusy}
                onClick={handleSimulateFailure}
                className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-amber-500/60 whitespace-nowrap"
              >
                Simulate Failed Charge
              </button>
              <button
                type="button"
                disabled={dunningBusy || dunning.status === 'healthy'}
                onClick={() => handleRetryDunning(false)}
                className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 whitespace-nowrap"
              >
                Step Retry (Fail)
              </button>
              <button
                type="button"
                disabled={dunningBusy || dunning.status === 'healthy'}
                onClick={() => handleRetryDunning(true)}
                className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-1.5 text-xs font-semibold text-[#090B0E] disabled:opacity-50 whitespace-nowrap"
              >
                Retry &amp; Recover
              </button>
            </div>
          </div>

          {dunning.events.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#16181D] p-3 space-y-1.5 max-h-40 overflow-y-auto">
              {dunning.events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    {ev.message}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {ev.timestamp.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Invoices Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1E2430]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Invoice History &amp; PDF Statements
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                <th className="px-6 py-3 font-medium">Invoice #</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Plan</th>
                <th className="px-6 py-3 font-medium">Amount</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1E2430]">
              {invoices.map((inv) => (
                <tr
                  key={inv.id}
                  className="hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                >
                  <td className="px-6 py-3.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-slate-500 dark:text-slate-400">
                    {inv.issuedAt.slice(0, 10)}
                  </td>
                  <td className="px-6 py-3.5 capitalize text-slate-700 dark:text-slate-300">
                    {inv.plan} · {inv.cycle}
                  </td>
                  <td className="px-6 py-3.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    ${inv.total.toFixed(2)}
                  </td>
                  <td className="px-6 py-3.5 font-mono uppercase text-emerald-500">
                    {inv.status}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <a
                      href={`/api/billing/invoices/${inv.id}/pdf`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download PDF</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cancel Subscription Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cancel Subscription
              </h3>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your {planDef.name} benefits will stay active until{' '}
              <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {subscription.currentPeriodEnd.slice(0, 10)}
              </span>
              . Tell us why you are leaving:
            </p>

            <form onSubmit={handleCancelSubscription} className="space-y-3">
              <div className="space-y-2">
                {CANCEL_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelReason === reason}
                      onChange={() => setCancelReason(reason)}
                      className="accent-[#FFD700]"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2430]">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Keep Subscription
                </button>
                <button
                  type="submit"
                  disabled={canceling}
                  className="rounded-lg bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  {canceling ? 'Canceling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
