import { NextRequest, NextResponse } from 'next/server';
import {
  getOrCreateSubscription,
  getStripeClient,
  listInvoicesForSubscription,
} from '@/lib/stripe';
import { getDunningRecord } from '@/lib/dunning';
import { resolveNextBillingSubject } from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  const subscription = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  const invoices = listInvoicesForSubscription(subscription.id);
  const dunning = getDunningRecord(
    subject.userId,
    subscription.customerId,
    subject.email
  );

  return NextResponse.json({
    subscription,
    invoices,
    dunning,
    stripeConfigured: Boolean(getStripeClient()),
  });
}
