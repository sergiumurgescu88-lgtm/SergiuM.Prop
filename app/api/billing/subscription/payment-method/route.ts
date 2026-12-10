import { NextRequest, NextResponse } from 'next/server';
import {
  getOrCreateSubscription,
  updateSubscriptionPaymentMethod,
} from '@/lib/stripe';
import { updatePaymentMethodPayloadSchema } from '@/lib/billingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updatePaymentMethodPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid tokenized payment method payload.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const updated = updateSubscriptionPaymentMethod(
    subject.userId,
    parsed.data.paymentMethod
  );

  if (!updated) {
    return NextResponse.json(
      { error: 'Subscription not found.' },
      { status: 404 }
    );
  }
  return NextResponse.json({ subscription: updated });
}
