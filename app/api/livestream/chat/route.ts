import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { processIncomingChatMessage } from '@/lib/livestreamStore';

const chatSchema = z.object({
  author: z.string().min(1).max(48).default('Sergiu Murgescu'),
  message: z.string().min(1).max(400),
  platform: z
    .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
    .default('youtube'),
  role: z.enum(['host', 'ai', 'bot', 'mod', 'viewer']).optional(),
  isNewViewer: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid livestream chat payload.' },
        { status: 400 }
      );
    }
    const result = await processIncomingChatMessage(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Unable to process livestream chat message.' },
      { status: 500 }
    );
  }
}
