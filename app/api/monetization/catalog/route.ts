import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { paymentMethodTokenSchema } from '@/lib/billingValidation';
import {
  getMonetizationCatalogAndOrders,
  processMonetizationPurchase,
} from '@/lib/monetizationCatalog';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

const checkoutSchema = z.object({
  category: z.enum(['course', 'merch', 'indicator']),
  itemId: z.string().min(2).max(80),
  lmsMode: z.enum(['self-hosted', 'teachable', 'thinkific']).optional(),
  variantLabel: z.string().max(80).optional(),
  paymentMethod: paymentMethodTokenSchema.optional(),
});

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  return NextResponse.json(getMonetizationCatalogAndOrders(subject.userId));
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid monetization checkout payload.' },
      { status: 400 }
    );
  }
  const subject = resolveNextBillingSubject(request);
  try {
    const result = await processMonetizationPurchase({
      userId: subject.userId,
      email: subject.email,
      ...parsed.data,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Unable to complete purchase.',
      },
      { status: 400 }
    );
  }
}
