import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getLivestreamState,
  updateMultiStreamConfig,
} from '@/lib/livestreamStore';
import { generateNginxRtmpConfig } from '@/lib/multiStream';

const multiSchema = z.object({
  platform: z.enum(['youtube', 'twitch', 'facebook', 'tiktok']),
  enabled: z.boolean().optional(),
  rtmpUrl: z.string().max(240).optional(),
  streamKey: z.string().max(240).optional(),
});

export async function GET() {
  const state = getLivestreamState();
  return NextResponse.json({
    targets: state.multiStreamTargets,
    nginxRtmpConfig: generateNginxRtmpConfig(state.multiStreamTargets, true),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = multiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid multi-stream target payload.' },
        { status: 400 }
      );
    }
    const state = updateMultiStreamConfig(parsed.data);
    return NextResponse.json({
      targets: state.multiStreamTargets,
      nginxRtmpConfig: generateNginxRtmpConfig(state.multiStreamTargets, true),
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to update multi-stream config.' },
      { status: 500 }
    );
  }
}
