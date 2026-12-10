import { NextRequest, NextResponse } from 'next/server';
import { AIChatError, getChatHistory } from '@/lib/aiChat';
import { getOrCreateSubscription } from '@/lib/stripe';
import { resolveNextBillingSubject } from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get('conversationId') ?? undefined;
  const page = Number(searchParams.get('page') ?? '1');
  const limit = Number(searchParams.get('limit') ?? '30');

  try {
    const data = getChatHistory({
      userId: subject.userId,
      tier: sub.plan ?? 'free',
      conversationId,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 30,
    });
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof AIChatError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: 'Unable to load chat history.' },
      { status: 500 }
    );
  }
}
