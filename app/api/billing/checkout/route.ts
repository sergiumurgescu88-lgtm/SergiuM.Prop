import { NextRequest, NextResponse } from 'next/server';
import {
  createOrUpdateSubscription,
  listInvoicesForSubscription,
} from '@/lib/stripe';
import { dispatchInvoiceEmail } from '@/lib/invoice';
import { getDunningRecord } from '@/lib/dunning';
import { checkoutPayloadSchema } from '@/lib/billingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = checkoutPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          'Invalid checkout submission. Ensure terms are accepted and card details are tokenized.',
      },
      { status: 400 }
    );
  }

  if (parsed.data.plan !== 'free' && !parsed.data.paymentMethod) {
    return NextResponse.json(
      { error: 'A tokenized payment method is required for paid plans.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  const result = await createOrUpdateSubscription({
    userId: subject.userId,
    email: subject.email,
    name: parsed.data.paymentMethod?.cardholderName || subject.name,
    plan: parsed.data.plan,
    cycle: parsed.data.cycle,
    promoCode: parsed.data.promoCode,
    paymentMethod: parsed.data.paymentMethod,
  });

  const emailDispatch = await dispatchInvoiceEmail(result.invoice);
  const dunning = getDunningRecord(
    subject.userId,
    result.subscription.customerId,
    subject.email
  );

  return NextResponse.json(
    {
      subscription: result.subscription,
      invoice: result.invoice,
      invoices: listInvoicesForSubscription(result.subscription.id),
      dunning,
      emailDispatch,
    },
    { status: 201 }
  );
}
