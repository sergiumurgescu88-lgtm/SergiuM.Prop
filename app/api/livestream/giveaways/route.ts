import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createStreamGiveawayAction,
  drawStreamGiveawayWinnerAction,
  enterStreamGiveawayAction,
  submitContestTradeEntry,
} from '@/lib/livestreamStore';
import type { StreamPlatform } from '@/lib/livestreamTypes';

const giveawaySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    title: z.string().min(3).max(100),
    prize: z.string().min(2).max(120),
    keyword: z.string().min(2).max(24).optional(),
  }),
  z.object({
    action: z.literal('enter'),
    viewer: z.string().min(1).max(48),
    platform: z
      .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
      .default('youtube'),
  }),
  z.object({
    action: z.literal('draw'),
  }),
  z.object({
    action: z.literal('submit_contest'),
    viewer: z.string().min(1).max(48),
    platform: z
      .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
      .default('youtube'),
    symbol: z.string().min(3).max(12).default('XAUUSD'),
    side: z.enum(['BUY', 'SELL']),
    returnPct: z.number().min(-100).max(500),
    pnlUsd: z.number().min(-100000).max(500000),
    notes: z.string().min(3).max(140),
  }),
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = giveawaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid giveaway or contest payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'create') {
      return NextResponse.json(createStreamGiveawayAction(parsed.data), {
        status: 201,
      });
    }
    if (parsed.data.action === 'enter') {
      const entered = enterStreamGiveawayAction({
        viewer: parsed.data.viewer,
        platform: parsed.data.platform as StreamPlatform,
      });
      if (!entered.ok) {
        return NextResponse.json(
          { error: entered.reason || 'Unable to enter giveaway.' },
          { status: 400 }
        );
      }
      return NextResponse.json(entered.state);
    }
    if (parsed.data.action === 'draw') {
      return NextResponse.json(drawStreamGiveawayWinnerAction());
    }

    return NextResponse.json(
      submitContestTradeEntry({
        viewer: parsed.data.viewer,
        platform: parsed.data.platform as StreamPlatform,
        symbol: parsed.data.symbol,
        side: parsed.data.side,
        returnPct: parsed.data.returnPct,
        pnlUsd: parsed.data.pnlUsd,
        notes: parsed.data.notes,
      }),
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to update giveaways and contests.' },
      { status: 500 }
    );
  }
}
