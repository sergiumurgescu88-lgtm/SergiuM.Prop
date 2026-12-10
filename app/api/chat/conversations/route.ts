import { NextRequest, NextResponse } from 'next/server';
import { createConversation, listUserConversations } from '@/lib/aiChat';
import { createConversationSchema } from '@/lib/chatValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  return NextResponse.json({
    conversations: listUserConversations(subject.userId),
  });
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json(
      { error: 'Forbidden request origin.' },
      { status: 403 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid conversation title.' },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  const conversation = createConversation(subject.userId, parsed.data.title);
  return NextResponse.json(
    {
      conversation,
      conversations: listUserConversations(subject.userId),
    },
    { status: 201 }
  );
}
