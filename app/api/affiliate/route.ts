import { NextRequest, NextResponse } from 'next/server';
import {
  getAffiliateDashboard,
  recordAffiliateClick,
  requestAffiliatePayout,
  trackAffiliateReferral,
} from '@/lib/affiliate';
import {
  affiliatePayoutSchema,
  affiliateTrackSchema,
} from '@/lib/billingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  return NextResponse.json(getAffiliateDashboard(subject.userId));
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const subject = resolveNextBillingSubject(request);

  if (body?.action === 'click') {
    return NextResponse.json(recordAffiliateClick(subject.userId));
  }

  if (body?.action === 'track') {
    const parsed = affiliateTrackSchema.safeParse({
      referredEmail: body.referredEmail,
      plan: body.plan,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid referral email and plan are required.' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      trackAffiliateReferral({
        userId: subject.userId,
        referredEmail: parsed.data.referredEmail,
        plan: parsed.data.plan,
      }),
      { status: 201 }
    );
  }

  const parsedPayout = affiliatePayoutSchema.safeParse({
    method: body?.method,
    destination: body?.destination,
    amount: body?.amount,
  });
  if (!parsedPayout.success) {
    return NextResponse.json(
      { error: 'Valid payout method, destination, and amount are required.' },
      { status: 400 }
    );
  }

  try {
    return NextResponse.json(
      requestAffiliatePayout({
        userId: subject.userId,
        method: parsedPayout.data.method,
        destination: parsedPayout.data.destination,
        amount: parsedPayout.data.amount,
      }),
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to process payout request.',
      },
      { status: 400 }
    );
  }
}
