import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AIProviderError } from '@/lib/aiProvider';
import { analyzeCalendarEventsBatch, analyzeNewsImpact } from '@/lib/newsAnalyzer';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';

const schema = z.object({
  mode: z.enum(['single', 'calendar']).default('single'),
  headline: z.string().optional(),
  timestamp: z.string().optional(),
  symbol: z.string().default('XAUUSD'),
});

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid news impact request.' }, { status: 400 });
  }

  try {
    if (parsed.data.mode === 'calendar') {
      const items = await analyzeCalendarEventsBatch(parsed.data.symbol);
      return NextResponse.json({ items });
    }
    if (!parsed.data.headline?.trim()) {
      return NextResponse.json(
        { error: 'Headline is required for single event analysis.' },
        { status: 400 }
      );
    }
    const analysis = await analyzeNewsImpact({
      headline: parsed.data.headline.trim(),
      timestamp: parsed.data.timestamp,
      symbol: parsed.data.symbol,
    });
    return NextResponse.json(analysis);
  } catch (err) {
    if (err instanceof AIProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'News impact analysis failed.' },
      { status: 500 }
    );
  }
}
