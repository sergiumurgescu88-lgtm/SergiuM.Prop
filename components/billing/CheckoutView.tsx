'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  PLAN_CATALOG,
  calculateCheckoutPricing,
  getPromoDiscountRate,
  tokenizeCardDetails,
  type BillingCycle,
  type InvoiceRecord,
  type SubscriptionRecord,
} from '@/lib/billingPlans';
import { useAuth } from '@/contexts/AuthContext';
import type { SubscriptionTier } from '@/types';
import { cn } from '@/lib/utils';

export interface CheckoutViewProps {
  initialPlan?: SubscriptionTier;
  initialCycle?: BillingCycle;
  onBackToPricing: () => void;
  onOpenBillingPortal: () => void;
}

export function CheckoutView({
  initialPlan = 'pro',
  initialCycle = 'monthly',
  onBackToPricing,
  onOpenBillingPortal,
}: CheckoutViewProps) {
  const { user, token, isAuthenticated, refreshToken } = useAuth();

  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionTier>(initialPlan);
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [currentSub, setCurrentSub] = useState<SubscriptionRecord | null>(null);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  // Payment fields kept strictly in browser form state and tokenized before submission
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [cardholderName, setCardholderName] = useState(
    user?.name ?? 'Sergiu Murgescu'
  );
  const [line1, setLine1] = useState('14 Threadneedle Street');
  const [city, setCity] = useState('London');
  const [country, setCountry] = useState('GB');
  const [postalCode, setPostalCode] = useState('EC2R 8HP');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedInvoice, setCompletedInvoice] =
    useState<InvoiceRecord | null>(null);
  const [receiptEmail, setReceiptEmail] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPlan(initialPlan);
  }, [initialPlan]);

  useEffect(() => {
    setCycle(initialCycle);
  }, [initialCycle]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/billing/overview', {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { subscription?: SubscriptionRecord };
        if (active && data.subscription) {
          setCurrentSub(data.subscription);
        }
      } catch {
        // Non-blocking overview fetch
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const pricing = useMemo(
    () =>
      calculateCheckoutPricing({
        plan: selectedPlan,
        cycle,
        promoCode: appliedPromo,
        currentPlan: currentSub?.plan,
        currentCycle: currentSub?.cycle,
      }),
    [selectedPlan, cycle, appliedPromo, currentSub]
  );

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      setPromoFeedback(null);
      return;
    }
    const rate = getPromoDiscountRate(code);
    if (rate > 0) {
      setAppliedPromo(code);
      setPromoFeedback(`Promo ${code} applied (${Math.round(rate * 100)}% off).`);
    } else {
      setAppliedPromo('');
      setPromoFeedback('Unrecognized code. Valid preview codes: AURUM20, GOLD15, FTMO10.');
    }
  };

  const formatCardNumberInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 19);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError('Please accept the Terms & Conditions and recurring billing notice.');
      return;
    }

    setSubmitting(true);
    try {
      const paymentMethod =
        selectedPlan === 'free'
          ? undefined
          : tokenizeCardDetails({
              cardNumber,
              expiry,
              cvc,
              cardholderName,
              billingAddress: { line1, city, country, postalCode },
            });

      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          plan: selectedPlan,
          cycle,
          promoCode: appliedPromo || undefined,
          acceptedTerms: true,
          paymentMethod,
        }),
      });

      const data = (await res.json()) as {
        invoice?: InvoiceRecord;
        emailDispatch?: { recipient: string };
        error?: string;
      };

      if (!res.ok || !data.invoice) {
        throw new Error(data.error || 'Checkout authorization failed.');
      }

      // Immediately scrub sensitive transient inputs after tokenization & confirmation
      setCardNumber('');
      setCvc('');
      setCompletedInvoice(data.invoice);
      setReceiptEmail(data.emailDispatch?.recipient ?? null);

      if (isAuthenticated) {
        await refreshToken().catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete payment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (completedInvoice) {
    return (
      <div className="max-w-2xl mx-auto rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-emerald-500">
              Subscription Active
            </p>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Welcome to PropPayouts Dashboard {PLAN_CATALOG[completedInvoice.plan].name}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Invoice{' '}
              <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                {completedInvoice.invoiceNumber}
              </span>{' '}
              settled for{' '}
              <span className="font-mono font-semibold tabular-nums text-[#B45309] dark:text-[#FFD700]">
                ${completedInvoice.total.toFixed(2)} USD
              </span>
              {receiptEmail ? ` · Receipt queued to ${receiptEmail}` : ''}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-[#1E2430]">
          <a
            href={`/api/billing/invoices/${completedInvoice.id}/pdf`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download PDF Invoice</span>
          </a>
          <button
            type="button"
            onClick={onOpenBillingPortal}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors whitespace-nowrap"
          >
            <span>Open Billing Portal</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <button
            type="button"
            onClick={onBackToPricing}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Pricing</span>
          </button>
          <h1 className="mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
            Secure Subscription Checkout
          </h1>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Client-side PCI Tokenization · TLS 1.3</span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Plan + Payment Form */}
        <div className="xl:col-span-7 space-y-6">
          {/* Plan & Cycle Selector */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Plan &amp; Billing Cycle
              </h2>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-100 dark:bg-[#16181D] p-1">
                {(['monthly', 'yearly'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setCycle(opt)}
                    className={cn(
                      'px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap',
                      cycle === opt
                        ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {opt === 'yearly' ? 'Yearly (-20%)' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['free', 'pro', 'elite'] as SubscriptionTier[]).map((tierId) => {
                const item = PLAN_CATALOG[tierId];
                const active = selectedPlan === tierId;
                const price =
                  tierId === 'free'
                    ? 0
                    : cycle === 'yearly'
                    ? Number((item.yearlyTotalPrice / 12).toFixed(2))
                    : item.monthlyPrice;
                return (
                  <button
                    key={tierId}
                    type="button"
                    onClick={() => setSelectedPlan(tierId)}
                    className={cn(
                      'rounded-lg border p-3.5 text-left transition-colors',
                      active
                        ? 'border-[#FFD700] bg-[#FFD700]/10'
                        : 'border-slate-200 dark:border-[#242424] hover:border-slate-300 dark:hover:border-[#363636]'
                    )}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[#B45309] dark:text-[#FFD700]">
                      ${price}
                      <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        /mo
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Card & Billing Address */}
          {selectedPlan !== 'free' && (
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
                  <span>2. Payment Method &amp; Billing Address</span>
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Lock className="h-3 w-3" />
                  <span>Tokenized before dispatch</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Card Number
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    required
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) =>
                      setCardNumber(formatCardNumberInput(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Expiry Date (MM/YY)
                  </label>
                  <input
                    type="text"
                    autoComplete="cc-exp"
                    required
                    placeholder="12/28"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    CVC / Security Code
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    maxLength={4}
                    required
                    placeholder="•••"
                    value={cvc}
                    onChange={(e) =>
                      setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Cardholder Name
                  </label>
                  <input
                    type="text"
                    autoComplete="cc-name"
                    required
                    value={cardholderName}
                    onChange={(e) => setCardholderName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Country
                    </label>
                    <input
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Order Summary */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Order Summary
          </h2>

          <div className="space-y-2.5 text-xs border-b border-slate-200 dark:border-[#1E2430] pb-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Selected Plan
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {PLAN_CATALOG[selectedPlan].name} ({cycle})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                List Price
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                ${pricing.baseListPrice.toFixed(2)}
              </span>
            </div>
            {pricing.yearlySavings > 0 && (
              <div className="flex items-center justify-between text-emerald-500">
                <span>Yearly Discount (20% off)</span>
                <span className="font-mono tabular-nums">
                  -${pricing.yearlySavings.toFixed(2)}
                </span>
              </div>
            )}
            {pricing.promoDiscount > 0 && (
              <div className="flex items-center justify-between text-emerald-500">
                <span>Promo ({appliedPromo})</span>
                <span className="font-mono tabular-nums">
                  -${pricing.promoDiscount.toFixed(2)}
                </span>
              </div>
            )}
            {pricing.prorationCredit > 0 && (
              <div className="flex items-center justify-between text-emerald-500">
                <span>Proration Credit ({currentSub?.plan})</span>
                <span className="font-mono tabular-nums">
                  -${pricing.prorationCredit.toFixed(2)}
                </span>
              </div>
            )}
          </div>

          {/* Promo Code */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Promo Code (try AURUM20)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Enter promo code"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] pl-8 pr-3 py-1.5 font-mono text-xs uppercase text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyPromo}
                className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
              >
                Apply
              </button>
            </div>
            {promoFeedback && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {promoFeedback}
              </p>
            )}
          </div>

          {/* Total */}
          <div className="flex items-baseline justify-between pt-2 border-t border-slate-200 dark:border-[#1E2430]">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Total Due Today
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums text-[#B45309] dark:text-[#FFD700]">
              ${pricing.total.toFixed(2)}
            </span>
          </div>

          {/* Terms Checkbox */}
          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#FFD700]"
            />
            <span>
              I agree to the PropPayouts Dashboard Terms of Service and authorize automatic
              recurring {cycle} renewals until canceled.
            </span>
          </label>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#FFD700] hover:bg-[#FFC400] disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
          >
            {submitting
              ? 'Authorizing & Issuing Invoice...'
              : selectedPlan === 'free'
              ? 'Activate Free Plan'
              : `Pay $${pricing.total.toFixed(2)} & Subscribe`}
          </button>
        </div>
      </form>
    </div>
  );
}
