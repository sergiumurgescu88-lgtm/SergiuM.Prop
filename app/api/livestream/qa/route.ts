import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  answerOrDismissQuestion,
  selectStreamQuestion,
  submitStreamQuestion,
} from '@/lib/livestreamStore';
import type { StreamPlatform } from '@/lib/livestreamTypes';

const qaSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('submit'),
    author: z.string().min(1).max(48).default('Viewer'),
    platform: z
      .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
      .default('youtube'),
    question: z.string().min(4).max(260),
  }),
  z.object({
    action: z.literal('select'),
    questionId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('answer'),
    questionId: z.string().min(1).max(80),
    hostAnswer: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal('dismiss'),
    questionId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('upvote'),
    questionId: z.string().min(1).max(80),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = qaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid Q&A action payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'submit') {
      const submitted = submitStreamQuestion({
        author: parsed.data.author,
        platform: parsed.data.platform as StreamPlatform,
        question: parsed.data.question,
      });
      if (!submitted.ok) {
        return NextResponse.json(
          { error: submitted.reason || 'Question blocked by moderation.' },
          { status: 400 }
        );
      }
      return NextResponse.json(submitted.state, { status: 201 });
    }

    if (parsed.data.action === 'select') {
      const state = await selectStreamQuestion(parsed.data.questionId);
      return NextResponse.json(state);
    }

    return NextResponse.json(
      answerOrDismissQuestion({
        questionId: parsed.data.questionId,
        action:
          parsed.data.action === 'answer'
            ? 'answered'
            : parsed.data.action === 'dismiss'
            ? 'dismissed'
            : 'upvote',
        hostAnswer:
          parsed.data.action === 'answer' ? parsed.data.hostAnswer : undefined,
      })
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to update Q&A queue.' },
      { status: 500 }
    );
  }
}
