import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCommissionDashboard,
  settleMonthlyCommission,
} from '@/lib/commission';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

const settleSchema = z.object({
  accountId: z.string().min(2).max(60),
  model: z.enum(['performance', 'subscription', 'hybrid']).optional(),
  endingEquityUsd: z.number().nonnegative().max(10_000_000).optional(),
});

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  return NextResponse.json(getCommissionDashboard(subject.userId));
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = settleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid commission settlement payload.' },
      { status: 400 }
    );
  }
  const subject = resolveNextBillingSubject(request);
  try {
    return NextResponse.json(
      await settleMonthlyCommission({ userId: subject.userId, ...parsed.data }),
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Unable to settle fees.',
      },
      { status: 400 }
    );
  }
}
