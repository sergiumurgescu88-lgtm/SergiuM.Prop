import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  castStreamPollVote,
  createStreamPoll,
  endStreamPoll,
} from '@/lib/livestreamStore';

const pollSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    question: z.string().min(4).max(160),
    options: z.array(z.string().min(1).max(80)).min(2).max(5),
    durationSec: z.union([z.literal(30), z.literal(60), z.literal(300)]),
  }),
  z.object({
    action: z.literal('vote'),
    optionIndex: z.number().int().min(1).max(5),
    voter: z.string().min(1).max(48).default('Viewer'),
  }),
  z.object({
    action: z.literal('end'),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = pollSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid poll request payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'create') {
      return NextResponse.json(createStreamPoll(parsed.data), { status: 201 });
    }
    if (parsed.data.action === 'vote') {
      const result = castStreamPollVote({
        optionIndex: parsed.data.optionIndex,
        voter: parsed.data.voter,
      });
      if (!result.ok) {
        return NextResponse.json(
          { error: result.reason || 'Unable to record vote.' },
          { status: 400 }
        );
      }
      return NextResponse.json(result.state);
    }
    return NextResponse.json(endStreamPoll());
  } catch {
    return NextResponse.json(
      { error: 'Unable to update live poll.' },
      { status: 500 }
    );
  }
}
