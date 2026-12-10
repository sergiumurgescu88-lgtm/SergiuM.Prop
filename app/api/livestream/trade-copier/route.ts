import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  publishStreamSharedTrade,
  recordStreamTradeCopy,
} from '@/lib/livestreamStore';
import type { StreamPlatform } from '@/lib/livestreamTypes';

const copierSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('publish'),
    symbol: z.string().min(3).max(12).default('XAUUSD'),
    side: z.enum(['BUY', 'SELL']),
    volumeLots: z.number().positive().max(100),
    entryPrice: z.number().positive(),
    stopLoss: z.number().positive(),
    takeProfit: z.number().positive(),
    rationale: z.string().min(3).max(200),
  }),
  z.object({
    action: z.literal('copy'),
    tradeId: z.string().min(1).max(80),
    viewer: z.string().min(1).max(48).default('Viewer'),
    platform: z
      .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
      .default('youtube'),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = copierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid trade copier payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'publish') {
      return NextResponse.json(publishStreamSharedTrade(parsed.data), {
        status: 201,
      });
    }

    const copied = recordStreamTradeCopy({
      tradeId: parsed.data.tradeId,
      viewer: parsed.data.viewer,
      platform: parsed.data.platform as StreamPlatform,
    });
    if (!copied.ok) {
      return NextResponse.json(
        { error: 'Shared trade setup not found.' },
        { status: 404 }
      );
    }
    return NextResponse.json(copied.state);
  } catch {
    return NextResponse.json(
      { error: 'Unable to process stream trade copier action.' },
      { status: 500 }
    );
  }
}
