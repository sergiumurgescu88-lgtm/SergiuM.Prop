import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { triggerStreamAlert } from '@/lib/livestreamStore';

const alertSchema = z.object({
  kind: z.enum(['trade_open', 'trade_close', 'daily_target', 'subscriber']),
  title: z.string().max(80).optional(),
  message: z.string().max(240).optional(),
  symbol: z.string().max(12).optional(),
  side: z.enum(['BUY', 'SELL']).optional(),
  volumeLots: z.number().positive().optional(),
  pnl: z.number().optional(),
  subscriberName: z.string().max(60).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = alertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid alert trigger payload.' },
        { status: 400 }
      );
    }
    return NextResponse.json(triggerStreamAlert(parsed.data), { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Unable to dispatch stream alert.' },
      { status: 500 }
    );
  }
}
