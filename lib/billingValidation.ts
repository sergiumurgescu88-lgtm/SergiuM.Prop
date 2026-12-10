import { z } from 'zod';

export const paymentMethodTokenSchema = z
  .object({
    id: z.string().min(6).max(80),
    brand: z.enum(['Visa', 'Mastercard', 'Amex', 'Card']),
    last4: z.string().regex(/^\d{4}$/, 'Last 4 digits must be numeric.'),
    expMonth: z.number().int().min(1).max(12),
    expYear: z.number().int().min(2026).max(2050),
    cardholderName: z.string().min(2).max(100),
    billingAddress: z.object({
      line1: z.string().min(3).max(120),
      city: z.string().min(2).max(80),
      country: z.string().min(2).max(60),
      postalCode: z.string().min(2).max(24),
    }),
  })
  .strict();

export const checkoutPayloadSchema = z
  .object({
    plan: z.enum(['free', 'pro', 'elite']),
    cycle: z.enum(['monthly', 'yearly']),
    promoCode: z.string().max(32).optional(),
    acceptedTerms: z.literal(true),
    paymentMethod: paymentMethodTokenSchema.optional(),
  })
  .strict();

export const updatePaymentMethodPayloadSchema = z
  .object({
    paymentMethod: paymentMethodTokenSchema,
  })
  .strict();

export const cancelSubscriptionSchema = z
  .object({
    reason: z.string().min(3).max(300),
  })
  .strict();

export const dunningRetrySchema = z
  .object({
    succeed: z.boolean().optional(),
  })
  .strict();

export const affiliateTrackSchema = z
  .object({
    referredEmail: z.string().email(),
    plan: z.enum(['free', 'pro', 'elite']),
  })
  .strict();

export const affiliatePayoutSchema = z
  .object({
    method: z.enum(['PayPal', 'Bank Transfer', 'Crypto (USDT)']),
    destination: z.string().min(3).max(140),
    amount: z.number().positive().max(100000),
  })
  .strict();
