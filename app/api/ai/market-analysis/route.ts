import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AIProviderError } from '@/lib/aiProvider';
import { runMarketAnalysis, type MarketAnalysisType } from '@/lib/aiAnalysisService';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';
import type { Timeframe } from '@/types/trading';

const schema = z.object({
  symbol: z.string().min(3).max(12).default('XAUUSD'),
  timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D', '1W']).default('1H'),
  analysisType: z
    .enum(['Trend', 'SMC', 'Support/Resistance', 'Momentum', 'Multi-Factor'])
    .default('Multi-Factor'),
});

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid market analysis parameters.' }, { status: 400 });
  }

  try {
    const report = await runMarketAnalysis({
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe as Timeframe,
      analysisType: parsed.data.analysisType as MarketAnalysisType,
    });
    return NextResponse.json(report);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Market analysis failed.' },
      { status: 500 }
    );
  }
}
