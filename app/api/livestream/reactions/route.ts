import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  setReactionSoundEnabled,
  triggerStreamReaction,
} from '@/lib/livestreamStore';
import type { ReactionKind, StreamPlatform } from '@/lib/livestreamTypes';

const reactionSchema = z.object({
  kind: z.enum(['fire', 'rocket', 'gold', 'target', 'bull', 'clap']).optional(),
  author: z.string().min(1).max(48).default('Viewer'),
  platform: z
    .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
    .default('youtube'),
  soundEnabled: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = reactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid reaction payload.' },
        { status: 400 }
      );
    }

    if (typeof parsed.data.soundEnabled === 'boolean' && !parsed.data.kind) {
      return NextResponse.json({
        state: setReactionSoundEnabled(parsed.data.soundEnabled),
      });
    }

    if (typeof parsed.data.soundEnabled === 'boolean') {
      setReactionSoundEnabled(parsed.data.soundEnabled);
    }

    const result = triggerStreamReaction({
      kind: (parsed.data.kind ?? 'fire') as ReactionKind,
      author: parsed.data.author,
      platform: parsed.data.platform as StreamPlatform,
    });
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Unable to dispatch reaction.' },
      { status: 500 }
    );
  }
}
