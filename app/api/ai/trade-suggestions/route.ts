import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AIProviderError } from '@/lib/aiProvider';
import { generateTradeSuggestion } from '@/lib/tradeSuggestions';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';
import type { Timeframe } from '@/types/trading';

const schema = z.object({
  symbol: z.string().min(3).max(12).default('XAUUSD'),
  timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D', '1W']).default('1H'),
  accountBalance: z.number().positive().default(124850),
  accountEquity: z.number().positive().default(126140),
  dailyDrawdownPct: z.number().min(0).max(20).optional(),
  overallDrawdownPct: z.number().min(0).max(30).optional(),
  maxRiskPct: z.number().min(0.1).max(2).optional(),
  minRiskReward: z.number().min(1.5).max(10).optional(),
  avoidHighImpactNews: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid trade suggestion parameters.' },
      { status: 400 }
    );
  }

  try {
    const suggestion = await generateTradeSuggestion({
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe as Timeframe,
      accountBalance: parsed.data.accountBalance,
      accountEquity: parsed.data.accountEquity,
      dailyDrawdownPct: parsed.data.dailyDrawdownPct,
      overallDrawdownPct: parsed.data.overallDrawdownPct,
      maxRiskPct: parsed.data.maxRiskPct,
      minRiskReward: parsed.data.minRiskReward,
      avoidHighImpactNews: parsed.data.avoidHighImpactNews,
    });
    return NextResponse.json(suggestion);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Trade suggestion engine failed.' },
      { status: 500 }
    );
  }
}
