import { NextRequest, NextResponse } from 'next/server';
import { AIChatError, sendChatMessage } from '@/lib/aiChat';
import { sendChatSchema } from '@/lib/chatValidation';
import { getOrCreateSubscription } from '@/lib/stripe';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';
import type { SubscriptionTier } from '@/types';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json(
      { error: 'Forbidden request origin.' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = sendChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid chat message payload.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const tier: SubscriptionTier = sub.plan ?? 'free';

  try {
    const result = await sendChatMessage({
      userId: subject.userId,
      tier,
      message: parsed.data.message,
      conversationId: parsed.data.conversationId,
      attachments: parsed.data.attachments,
      context: parsed.data.context,
      regenerateMessageId: parsed.data.regenerateMessageId,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AIChatError) {
      return NextResponse.json(
        {
          error: err.message,
          retryAfterSeconds: err.retryAfterSeconds,
        },
        {
          status: err.statusCode,
          headers: err.retryAfterSeconds
            ? { 'Retry-After': String(err.retryAfterSeconds) }
            : undefined,
        }
      );
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to generate AI response.',
      },
      { status: 500 }
    );
  }
}
