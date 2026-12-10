import { NextRequest, NextResponse } from 'next/server';
import { AIProviderError } from '@/lib/aiProvider';
import { generateDailyInsights, listInsightsArchive } from '@/lib/aiAnalysisService';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';

export async function GET() {
  const archive = listInsightsArchive();
  return NextResponse.json({
    latest: archive[0] ?? null,
    archive,
  });
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    symbol?: string;
    accountBalance?: number;
    accountEquity?: number;
    openPositions?: Array<{ symbol: string; side: string; volumeLots: number; pnl: number }>;
    recentTrades?: Array<{ symbol: string; side: string; realizedPnl: number }>;
  };

  try {
    const brief = await generateDailyInsights({
      symbol: typeof body.symbol === 'string' ? body.symbol : 'XAUUSD',
      accountBalance: typeof body.accountBalance === 'number' ? body.accountBalance : undefined,
      accountEquity: typeof body.accountEquity === 'number' ? body.accountEquity : undefined,
      openPositions: Array.isArray(body.openPositions) ? body.openPositions : undefined,
      recentTrades: Array.isArray(body.recentTrades) ? body.recentTrades : undefined,
    });
    return NextResponse.json(
      { brief, archive: listInsightsArchive() },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to generate daily AI insights.' },
      { status: 500 }
    );
  }
}
