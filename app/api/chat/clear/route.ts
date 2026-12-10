import { NextRequest, NextResponse } from 'next/server';
import { clearChatHistory } from '@/lib/aiChat';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function DELETE(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json(
      { error: 'Forbidden request origin.' },
      { status: 403 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get('conversationId') ?? undefined;

  const result = clearChatHistory({
    userId: subject.userId,
    conversationId,
  });
  return NextResponse.json(result);
}
