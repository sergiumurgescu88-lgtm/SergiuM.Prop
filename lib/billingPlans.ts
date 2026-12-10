import type { SubscriptionTier } from '@/types';

export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionStatus =
  | 'active'
  | 'canceled'
  | 'past_due'
  | 'suspended';

export interface PlanDefinition {
  id: SubscriptionTier;
  name: string;
  audience: string;
  monthlyPrice: number;
  yearlyDiscountPct: number;
  yearlyTotalPrice: number;
  tagline: string;
  features: string[];
  limits: {
    activePositions: string;
    dataFeed: string;
    aiSignalsPerDay: string;
    copyTrading: boolean;
    customIndicators: boolean;
    apiAccess: boolean;
    whiteLabel: boolean;
    support: string;
  };
}

export const PLAN_CATALOG: Record<SubscriptionTier, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    audience: 'For Casual Observers',
    monthlyPrice: 0,
    yearlyDiscountPct: 20,
    yearlyTotalPrice: 0,
    tagline: 'Starter workspace for observing XAUUSD sessions',
    features: [
      'Basic dashboard',
      '1 active position',
      'Delayed data (15 min)',
      'Community support',
    ],
    limits: {
      activePositions: '1 active position',
      dataFeed: '15-min delayed feed',
      aiSignalsPerDay: 'None',
      copyTrading: false,
      customIndicators: false,
      apiAccess: false,
      whiteLabel: false,
      support: 'Community support',
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    audience: 'For Active FTMO Traders',
    monthlyPrice: 49,
    yearlyDiscountPct: 20,
    yearlyTotalPrice: Number((49 * 12 * 0.8).toFixed(2)),
    tagline: 'Full real-time FTMO execution desk for active gold traders',
    features: [
      'All Free features',
      'Unlimited positions',
      'Real-time data',
      'AI signals (10/day)',
      'Copy trading',
      'Email support',
    ],
    limits: {
      activePositions: 'Unlimited positions',
      dataFeed: 'Real-time WebSocket',
      aiSignalsPerDay: '10 signals / day',
      copyTrading: true,
      customIndicators: false,
      apiAccess: false,
      whiteLabel: false,
      support: 'Email support',
    },
  },
  elite: {
    id: 'elite',
    name: 'Elite',
    audience: 'For Quant Desks & Props',
    monthlyPrice: 149,
    yearlyDiscountPct: 20,
    yearlyTotalPrice: Number((149 * 12 * 0.8).toFixed(2)),
    tagline: 'Institutional quantitative suite with API & white-label rights',
    features: [
      'All Pro features',
      'Unlimited AI signals',
      'Priority support',
      'Custom indicators',
      'API access',
      'White-label option',
    ],
    limits: {
      activePositions: 'Unlimited positions',
      dataFeed: 'Real-time WebSocket + DOM',
      aiSignalsPerDay: 'Unlimited signals',
      copyTrading: true,
      customIndicators: true,
      apiAccess: true,
      whiteLabel: true,
      support: '24/7 priority support',
    },
  },
};

export interface BillingAddress {
  line1: string;
  city: string;
  country: string;
  postalCode: string;
}

export interface PaymentMethodSummary {
  id: string;
  brand: 'Visa' | 'Mastercard' | 'Amex' | 'Card';
  last4: string;
  expMonth: number;
  expYear: number;
  cardholderName: string;
  billingAddress: BillingAddress;
}

export interface SubscriptionRecord {
  id: string;
  customerId: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  plan: SubscriptionTier;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  cancelReason?: string;
  paymentMethod: PaymentMethodSummary | null;
  updatedAt: string;
}

export interface InvoiceLineItem {
  description: string;
  period: string;
  amount: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  subscriptionId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  billingAddress: string;
  plan: SubscriptionTier;
  cycle: BillingCycle;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  status: 'paid' | 'open' | 'past_due' | 'void';
  issuedAt: string;
  emailSentTo?: string;
}

export const PROMO_DISCOUNTS: Record<string, number> = {
  AURUM20: 0.2,
  FTMO10: 0.1,
  GOLD15: 0.15,
};

export function getPromoDiscountRate(promoCode?: string): number {
  if (!promoCode) return 0;
  return PROMO_DISCOUNTS[promoCode.trim().toUpperCase()] ?? 0;
}

export function calculateCheckoutPricing(input: {
  plan: SubscriptionTier;
  cycle: BillingCycle;
  promoCode?: string;
  currentPlan?: SubscriptionTier;
  currentCycle?: BillingCycle;
}) {
  const planDef = PLAN_CATALOG[input.plan];
  const basePeriodPrice =
    input.cycle === 'yearly'
      ? planDef.yearlyTotalPrice
      : planDef.monthlyPrice;
  const fullYearlyUndiscounted =
    input.cycle === 'yearly' ? planDef.monthlyPrice * 12 : planDef.monthlyPrice;
  const yearlySavings = Number(
    (fullYearlyUndiscounted - basePeriodPrice).toFixed(2)
  );

  const promoRate = getPromoDiscountRate(input.promoCode);
  const promoDiscount = Number((basePeriodPrice * promoRate).toFixed(2));

  let prorationCredit = 0;
  if (
    input.currentPlan &&
    input.currentPlan !== 'free' &&
    input.currentPlan !== input.plan
  ) {
    const prevDef = PLAN_CATALOG[input.currentPlan];
    const prevCost =
      input.currentCycle === 'yearly'
        ? prevDef.yearlyTotalPrice
        : prevDef.monthlyPrice;
    prorationCredit = Number((prevCost * 0.5).toFixed(2));
  }

  const netSubtotal = Math.max(
    0,
    Number((basePeriodPrice - promoDiscount - prorationCredit).toFixed(2))
  );
  const tax = 0;
  const total = Number((netSubtotal + tax).toFixed(2));

  return {
    baseListPrice: fullYearlyUndiscounted,
    yearlySavings,
    promoRate,
    promoDiscount,
    prorationCredit,
    subtotal: basePeriodPrice,
    tax,
    total,
  };
}

/**
 * Browser-side PCI tokenization helper: strips PAN & CVC immediately and emits
 * only an opaque PaymentMethod token + masked brand/last4 metadata.
 */
export function tokenizeCardDetails(input: {
  cardNumber: string;
  expiry: string;
  cvc: string;
  cardholderName: string;
  billingAddress: BillingAddress;
}): PaymentMethodSummary {
  const digits = input.cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) {
    throw new Error('Please enter a valid 13–19 digit card number.');
  }

  const cvcDigits = input.cvc.replace(/\D/g, '');
  if (cvcDigits.length < 3 || cvcDigits.length > 4) {
    throw new Error('Please enter a valid 3 or 4 digit security code.');
  }

  const match = input.expiry.trim().match(/^(\d{1,2})\s*\/\s*(\d{2,4})$/);
  if (!match) {
    throw new Error('Expiry date must be formatted as MM/YY.');
  }

  const expMonth = Number(match[1]);
  const rawYear = Number(match[2]);
  const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;
  if (expMonth < 1 || expMonth > 12 || expYear < 2026) {
    throw new Error('Please enter a valid non-expired card date.');
  }

  if (input.cardholderName.trim().length < 2) {
    throw new Error('Cardholder name is required.');
  }

  const brand: PaymentMethodSummary['brand'] = digits.startsWith('4')
    ? 'Visa'
    : digits.startsWith('5') || digits.startsWith('2')
    ? 'Mastercard'
    : digits.startsWith('34') || digits.startsWith('37')
    ? 'Amex'
    : 'Card';

  const last4 = digits.slice(-4);
  const tokenEntropy = `${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  return {
    id: `pm_tok_${tokenEntropy}`,
    brand,
    last4,
    expMonth,
    expYear,
    cardholderName: input.cardholderName.trim(),
    billingAddress: {
      line1: input.billingAddress.line1.trim(),
      city: input.billingAddress.city.trim(),
      country: input.billingAddress.country.trim().toUpperCase(),
      postalCode: input.billingAddress.postalCode.trim(),
    },
  };
}
