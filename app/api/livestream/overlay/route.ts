import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { updateOverlayConfig } from '@/lib/livestreamStore';

const overlaySchema = z.object({
  resetLayout: z.boolean().optional(),
  overlaySettings: z
    .object({
      showChart: z.boolean().optional(),
      showPositions: z.boolean().optional(),
      showPnl: z.boolean().optional(),
      showChat: z.boolean().optional(),
      showTrades: z.boolean().optional(),
      showAlerts: z.boolean().optional(),
      showPolls: z.boolean().optional(),
      showQa: z.boolean().optional(),
      showLeaderboard: z.boolean().optional(),
      showReactions: z.boolean().optional(),
    })
    .optional(),
  overlayWidgets: z
    .array(
      z.object({
        id: z.enum([
          'chart',
          'positions',
          'pnl',
          'trades',
          'chat',
          'alerts',
          'poll',
          'qa',
          'leaderboard',
        ]),
        title: z.string().min(1).max(60),
        visible: z.boolean(),
        xPct: z.number(),
        yPct: z.number(),
        wPct: z.number(),
        hPct: z.number(),
      })
    )
    .optional(),
  alertSettings: z
    .object({
      enabled: z.boolean().optional(),
      soundEnabled: z.boolean().optional(),
      animationStyle: z.enum(['slide', 'pop', 'gold-pulse']).optional(),
      durationMs: z.number().min(2000).max(15000).optional(),
      onTradeOpen: z.boolean().optional(),
      onTradeClose: z.boolean().optional(),
      onDailyTarget: z.boolean().optional(),
      onSubscriber: z.boolean().optional(),
    })
    .optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = overlaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid overlay settings payload.' },
        { status: 400 }
      );
    }
    return NextResponse.json(updateOverlayConfig(parsed.data));
  } catch {
    return NextResponse.json(
      { error: 'Unable to update overlay settings.' },
      { status: 500 }
    );
  }
}
