import { NextRequest, NextResponse } from 'next/server';
import { startCopyRelationship } from '@/lib/copyTrading';
import { startCopySchema } from '@/lib/copyTradingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = startCopySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          'Valid trader, account, subscription tier, and risk settings (0.1% - 2.0%) are required.',
      },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  try {
    const result = startCopyRelationship({
      userId: subject.userId,
      email: subject.email,
      name: subject.name,
      masterTraderId: parsed.data.masterTraderId,
      accountId: parsed.data.accountId,
      tier: parsed.data.tier,
      settings: parsed.data.settings,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to start copy trading subscription.',
      },
      { status: 400 }
    );
  }
}
