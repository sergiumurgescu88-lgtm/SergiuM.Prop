'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { tokenizeCardDetails } from '@/lib/billingPlans';
import type {
  CoursePlatformMode,
  MonetizationOrderRecord,
} from '@/lib/monetizationCatalog';

export interface ProductCheckoutTarget {
  category: 'course' | 'merch' | 'indicator';
  itemId: string;
  itemName: string;
  priceUsd: number;
  subtitle?: string;
  lmsMode?: CoursePlatformMode;
  variantLabel?: string;
}

interface StripeProductCheckoutModalProps {
  target: ProductCheckoutTarget | null;
  onClose: () => void;
  onPurchased: (result: {
    order: MonetizationOrderRecord;
    catalog: unknown;
  }) => void;
}

export function StripeProductCheckoutModal({
  target,
  onClose,
  onPurchased,
}: StripeProductCheckoutModalProps) {
  const [cardholderName, setCardholderName] = useState('Sergiu Murgescu');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('424');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!target) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const paymentMethod = tokenizeCardDetails({
        cardNumber,
        expiry,
        cvc,
        cardholderName,
        billingAddress: {
          line1: '14 Threadneedle Street',
          city: 'London',
          country: 'GB',
          postalCode: 'EC2R 8HP',
        },
      });

      const res = await fetch('/api/monetization/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          category: target.category,
          itemId: target.itemId,
          lmsMode: target.lmsMode,
          variantLabel: target.variantLabel,
          paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Stripe checkout failed.');
      }
      onPurchased(json);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to process payment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Stripe Product Checkout"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#0F141C] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#D4AF37]">
              Stripe Instant Checkout
            </span>
            <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              {target.itemName}
            </h3>
            {target.subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {target.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#191E29]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] px-4 py-3 text-xs">
          <span className="text-slate-500">One-Time Total</span>
          <span className="font-mono text-lg font-bold tabular-nums text-[#D4AF37]">
            ${target.priceUsd.toFixed(2)} USD
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <Input
            label="Cardholder Name"
            required
            value={cardholderName}
            onChange={(e) => setCardholderName(e.target.value)}
          />
          <Input
            label="Card Number (Tokenized Client-Side)"
            required
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Expiry (MM/YY)"
              required
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
            />
            <Input
              label="CVC"
              type="password"
              required
              value={cvc}
              onChange={(e) => setCvc(e.target.value)}
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-500">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>
              Secured by Stripe · Card PAN is tokenized before submission.
            </span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              leftIcon={<Lock className="h-3.5 w-3.5" />}
            >
              Pay ${target.priceUsd.toFixed(2)}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
