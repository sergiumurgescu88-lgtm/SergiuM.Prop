import { NextRequest, NextResponse } from 'next/server';
import { updateCopyRelationshipSettings } from '@/lib/copyTrading';
import { updateCopySettingsSchema } from '@/lib/copyTradingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateCopySettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          'Valid relationship ID and risk settings (0.1% - 2.0%) are required.',
      },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  try {
    return NextResponse.json(
      updateCopyRelationshipSettings({
        userId: subject.userId,
        relationshipId: parsed.data.relationshipId,
        settings: parsed.data.settings,
      })
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to update copy settings.',
      },
      { status: 404 }
    );
  }
}
