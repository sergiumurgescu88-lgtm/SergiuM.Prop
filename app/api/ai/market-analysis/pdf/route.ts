import { NextRequest, NextResponse } from 'next/server';
import {
  generateMarketAnalysisPdfBuffer,
  type MarketAnalysisReport,
} from '@/lib/aiAnalysisService';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as MarketAnalysisReport | null;
  if (!body || !body.symbol || !body.aiAnalysisText) {
    return NextResponse.json(
      { error: 'Market analysis report payload is required.' },
      { status: 400 }
    );
  }
  try {
    const pdf = await generateMarketAnalysisPdfBuffer(body);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="PropPayouts Dashboard-${body.symbol}-${body.timeframe}-Analysis.pdf"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to generate PDF report.' },
      { status: 500 }
    );
  }
}
