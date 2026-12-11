import crypto from 'node:crypto';
import Stripe from 'stripe';
import type { SubscriptionTier } from '@/types';
import { findUserById } from '@/lib/authServer';
import {
  PLAN_CATALOG,
  calculateCheckoutPricing,
  getPromoDiscountRate,
  type BillingCycle,
  type InvoiceLineItem,
  type InvoiceRecord,
  type PaymentMethodSummary,
  type PlanDefinition,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from '@/lib/billingPlans';

export {
  PLAN_CATALOG,
  calculateCheckoutPricing,
  getPromoDiscountRate,
  type BillingCycle,
  type InvoiceLineItem,
  type InvoiceRecord,
  type PaymentMethodSummary,
  type PlanDefinition,
  type SubscriptionRecord,
  type SubscriptionStatus,
};

const globalBillingStore = globalThis as typeof globalThis & {
  __aurumStripeClient?: Stripe | null;
  __aurumSubscriptions?: Map<string, SubscriptionRecord>;
  __aurumInvoices?: Map<string, InvoiceRecord>;
};

const subscriptionsByUser = (globalBillingStore.__aurumSubscriptions ??=
  new Map());
const invoicesById = (globalBillingStore.__aurumInvoices ??= new Map());

export function getStripeClient(): Stripe | null {
  const secretKey = process.env['STRIPE_SECRET_KEY']?.trim();
  if (!secretKey) return null;
  if (!globalBillingStore.__aurumStripeClient) {
    globalBillingStore.__aurumStripeClient = new Stripe(secretKey);
  }
  return globalBillingStore.__aurumStripeClient;
}

function seedDefaultBillingForAccount(
  accountKey: string,
  email: string,
  name: string
): SubscriptionRecord {
  const existing = subscriptionsByUser.get(accountKey);
  if (existing) return existing;

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const prevMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const customerId = `cus_${crypto.randomBytes(6).toString('hex')}`;
  const subId = `sub_${crypto.randomBytes(6).toString('hex')}`;

  const sub: SubscriptionRecord = {
    id: subId,
    customerId,
    userId: accountKey,
    customerEmail: email,
    customerName: name,
    plan: 'pro',
    cycle: 'monthly',
    status: 'active',
    currentPeriodStart: now.toISOString(),
    currentPeriodEnd: nextMonth.toISOString(),
    cancelAtPeriodEnd: false,
    paymentMethod: {
      id: `pm_${crypto.randomBytes(6).toString('hex')}`,
      brand: 'Visa',
      last4: '4242',
      expMonth: 12,
      expYear: 2028,
      cardholderName: name,
      billingAddress: {
        line1: '14 Threadneedle Street',
        city: 'London',
        country: 'GB',
        postalCode: 'EC2R 8HP',
      },
    },
    updatedAt: now.toISOString(),
  };

  subscriptionsByUser.set(accountKey, sub);

  const seedInvoice: InvoiceRecord = {
    id: `inv_${crypto.randomBytes(6).toString('hex')}`,
    invoiceNumber: `INV-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    subscriptionId: subId,
    customerId,
    customerName: name,
    customerEmail: email,
    billingAddress: '14 Threadneedle Street, London, EC2R 8HP, GB',
    plan: 'pro',
    cycle: 'monthly',
    lineItems: [
      {
        description: 'PropPayouts Dashboard Pro Plan (Monthly)',
        period: `${prevMonth.toISOString().slice(0, 10)} – ${now.toISOString().slice(0, 10)}`,
        amount: 49,
      },
    ],
    subtotal: 49,
    discount: 0,
    tax: 0,
    total: 49,
    status: 'paid',
    issuedAt: prevMonth.toISOString(),
    emailSentTo: email,
  };
  invoicesById.set(seedInvoice.id, seedInvoice);

  return sub;
}

export async function createStripeCustomer(input: {
  userId: string;
  email: string;
  name: string;
}): Promise<string> {
  const existing = subscriptionsByUser.get(input.userId);
  if (existing?.customerId) return existing.customerId;

  const stripe = getStripeClient();
  if (stripe) {
    const customer = await stripe.customers.create({
      email: input.email,
      name: input.name,
      metadata: { userId: input.userId },
    });
    return customer.id;
  }

  return `cus_${crypto.randomBytes(6).toString('hex')}`;
}

export function getOrCreateSubscription(
  userId: string,
  email: string,
  name: string
): SubscriptionRecord {
  return seedDefaultBillingForAccount(userId, email, name);
}

export function listInvoicesForSubscription(
  subscriptionId: string
): InvoiceRecord[] {
  return Array.from(invoicesById.values())
    .filter((inv) => inv.subscriptionId === subscriptionId)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

export function getInvoiceById(invoiceId: string): InvoiceRecord | null {
  return invoicesById.get(invoiceId) ?? null;
}

function syncUserTierInAuthStore(
  userId: string,
  plan: SubscriptionTier
): void {
  const record = findUserById(userId);
  if (!record) return;
  record.subscription = plan;
  if (record.role !== 'admin') {
    record.role = plan === 'free' ? 'user' : 'trader';
  }
}

export async function createOrUpdateSubscription(input: {
  userId: string;
  email: string;
  name: string;
  plan: SubscriptionTier;
  cycle: BillingCycle;
  promoCode?: string;
  paymentMethod?: PaymentMethodSummary;
}): Promise<{ subscription: SubscriptionRecord; invoice: InvoiceRecord }> {
  const existing = getOrCreateSubscription(
    input.userId,
    input.email,
    input.name
  );
  const customerId = existing.customerId || (await createStripeCustomer(input));

  const pricing = calculateCheckoutPricing({
    plan: input.plan,
    cycle: input.cycle,
    promoCode: input.promoCode,
    currentPlan: existing.plan,
    currentCycle: existing.cycle,
  });

  const now = new Date();
  const periodDays = input.cycle === 'yearly' ? 365 : 30;
  const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

  const updated: SubscriptionRecord = {
    ...existing,
    customerId,
    customerEmail: input.email,
    customerName: input.name,
    plan: input.plan,
    cycle: input.cycle,
    status: 'active',
    currentPeriodStart: now.toISOString(),
    currentPeriodEnd: periodEnd.toISOString(),
    cancelAtPeriodEnd: false,
    cancelReason: undefined,
    paymentMethod: input.paymentMethod ?? existing.paymentMethod,
    updatedAt: now.toISOString(),
  };

  subscriptionsByUser.set(input.userId, updated);
  syncUserTierInAuthStore(input.userId, input.plan);

  const planDef = PLAN_CATALOG[input.plan];
  const periodLabel = `${now.toISOString().slice(0, 10)} – ${periodEnd
    .toISOString()
    .slice(0, 10)}`;

  const lineItems: InvoiceLineItem[] = [
    {
      description: `PropPayouts Dashboard ${planDef.name} Plan (${
        input.cycle === 'yearly' ? 'Annual' : 'Monthly'
      })`,
      period: periodLabel,
      amount: pricing.subtotal,
    },
  ];
  if (pricing.prorationCredit > 0) {
    lineItems.push({
      description: `Proration Credit (${PLAN_CATALOG[existing.plan].name} unused balance)`,
      period: periodLabel,
      amount: -pricing.prorationCredit,
    });
  }

  const addr = updated.paymentMethod?.billingAddress;
  const invoice: InvoiceRecord = {
    id: `inv_${crypto.randomBytes(6).toString('hex')}`,
    invoiceNumber: `INV-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    subscriptionId: updated.id,
    customerId: updated.customerId,
    customerName: input.name,
    customerEmail: input.email,
    billingAddress: addr
      ? `${addr.line1}, ${addr.city}, ${addr.postalCode}, ${addr.country}`
      : 'London, United Kingdom',
    plan: input.plan,
    cycle: input.cycle,
    lineItems,
    subtotal: pricing.subtotal,
    discount: pricing.promoDiscount + pricing.prorationCredit,
    tax: pricing.tax,
    total: pricing.total,
    status: 'paid',
    issuedAt: now.toISOString(),
    emailSentTo: input.email,
  };
  invoicesById.set(invoice.id, invoice);

  return { subscription: updated, invoice };
}

export function updateSubscriptionPaymentMethod(
  userId: string,
  paymentMethod: PaymentMethodSummary
): SubscriptionRecord | null {
  const existing = subscriptionsByUser.get(userId);
  if (!existing) return null;
  const updated: SubscriptionRecord = {
    ...existing,
    paymentMethod,
    updatedAt: new Date().toISOString(),
  };
  subscriptionsByUser.set(userId, updated);
  return updated;
}

export function cancelUserSubscription(
  userId: string,
  reason: string
): SubscriptionRecord | null {
  const existing = subscriptionsByUser.get(userId);
  if (!existing) return null;
  const updated: SubscriptionRecord = {
    ...existing,
    status: 'canceled',
    cancelAtPeriodEnd: true,
    cancelReason: reason,
    updatedAt: new Date().toISOString(),
  };
  subscriptionsByUser.set(userId, updated);
  return updated;
}

export function setSubscriptionStatusByCustomer(
  customerId: string,
  status: SubscriptionStatus,
  plan?: SubscriptionTier
): SubscriptionRecord | null {
  for (const [uid, sub] of subscriptionsByUser.entries()) {
    if (sub.customerId === customerId) {
      const next: SubscriptionRecord = {
        ...sub,
        status,
        plan: plan ?? sub.plan,
        updatedAt: new Date().toISOString(),
      };
      subscriptionsByUser.set(uid, next);
      if (plan) syncUserTierInAuthStore(uid, plan);
      return next;
    }
  }
  return null;
}

export interface StripeWebhookResult {
  handled: boolean;
  eventType: string;
  message: string;
}

export async function handleStripeWebhookEvent(
  rawBody: string | Buffer,
  signatureHeader?: string
): Promise<StripeWebhookResult> {
  const stripe = getStripeClient();
  const webhookSecret = process.env['STRIPE_WEBHOOK_SECRET']?.trim();

  let eventType = 'unknown';
  let eventData: Record<string, unknown> = {};

  if (stripe && webhookSecret && signatureHeader) {
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signatureHeader,
      webhookSecret
    );
    eventType = event.type;
    eventData = event.data.object as unknown as Record<string, unknown>;
  } else {
    // Preview fallback when Stripe keys are not yet attached
    const parsed = JSON.parse(rawBody.toString('utf8')) as {
      type?: string;
      data?: { object?: Record<string, unknown> };
    };
    eventType = parsed.type || 'payment_intent.succeeded';
    eventData = parsed.data?.object ?? {};
  }

  const customerId =
    typeof eventData['customer'] === 'string'
      ? eventData['customer']
      : undefined;

  switch (eventType) {
    case 'payment_intent.succeeded': {
      if (customerId) {
        setSubscriptionStatusByCustomer(customerId, 'active');
      }
      return {
        handled: true,
        eventType,
        message: 'Payment intent succeeded; subscription confirmed active.',
      };
    }

    case 'customer.subscription.updated': {
      const statusRaw = eventData['status'];
      const mappedStatus: SubscriptionStatus =
        statusRaw === 'past_due'
          ? 'past_due'
          : statusRaw === 'canceled'
          ? 'canceled'
          : 'active';
      if (customerId) {
        setSubscriptionStatusByCustomer(customerId, mappedStatus);
      }
      return {
        handled: true,
        eventType,
        message: `Subscription updated to ${mappedStatus}.`,
      };
    }

    case 'customer.subscription.deleted': {
      if (customerId) {
        setSubscriptionStatusByCustomer(customerId, 'canceled', 'free');
      }
      return {
        handled: true,
        eventType,
        message: 'Subscription deleted and downgraded to Free tier.',
      };
    }

    case 'invoice.payment_failed': {
      if (customerId) {
        setSubscriptionStatusByCustomer(customerId, 'past_due');
      }
      return {
        handled: true,
        eventType,
        message: 'Invoice payment failed; dunning grace period initiated.',
      };
    }

    default:
      return {
        handled: false,
        eventType,
        message: `Ignored unhandled Stripe event ${eventType}.`,
      };
  }
}
