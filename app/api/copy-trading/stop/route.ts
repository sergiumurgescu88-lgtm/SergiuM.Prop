import { NextRequest, NextResponse } from 'next/server';
import { stopCopyRelationship } from '@/lib/copyTrading';
import { stopCopySchema } from '@/lib/copyTradingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = stopCopySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid stop request payload.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  try {
    return NextResponse.json(
      stopCopyRelationship({
        userId: subject.userId,
        relationshipId: parsed.data.relationshipId,
        closeAllPositions: parsed.data.closeAllPositions,
      })
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Relationship not found.' },
      { status: 404 }
    );
  }
}
