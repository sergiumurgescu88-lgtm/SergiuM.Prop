import { NextRequest, NextResponse } from 'next/server';
import { cancelUserSubscription, getOrCreateSubscription } from '@/lib/stripe';
import { cancelSubscriptionSchema } from '@/lib/billingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = cancelSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please select a cancellation reason.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const updated = cancelUserSubscription(subject.userId, parsed.data.reason);

  if (!updated) {
    return NextResponse.json(
      { error: 'Subscription not found.' },
      { status: 404 }
    );
  }
  return NextResponse.json({ subscription: updated });
}
