import { generateAICompletion, extractJsonFromAI } from '@/lib/aiProvider';
import { MACRO_EVENTS } from '@/lib/market-engine';

export interface NewsImpactInput {
  headline: string;
  timestamp?: string;
  symbol?: string;
}

export interface NewsImpactAnalysis {
  id: string;
  headline: string;
  timestamp: string;
  symbol: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  sentimentScore: number; // -100 to +100
  expectedDirection: 'Upside' | 'Downside' | 'Two-Way Chop';
  expectedVolatility: 'low' | 'medium' | 'high';
  historicalImpact: {
    avgMovePips: number;
    reactionWindowMinutes: number;
    similarEventsNote: string;
  };
  recommendation: 'Avoid Trading' | 'Reduce Size (50%)' | 'Trade Breakout' | 'Normal Execution';
  rationale: string;
  provider?: string;
  model?: string;
}

export async function analyzeNewsImpact(
  input: NewsImpactInput
): Promise<NewsImpactAnalysis> {
  const symbol = (input.symbol || 'XAUUSD').toUpperCase();
  const timestamp = input.timestamp || new Date().toISOString();

  const completion = await generateAICompletion({
    systemPrompt:
      'You are an institutional macro strategist analyzing economic news impact on XAUUSD (Spot Gold) and G10 FX. Return valid JSON only.',
    userPrompt: [
      `Analyze this market event for ${symbol}:`,
      `Headline: "${input.headline}"`,
      `Timestamp: ${timestamp}`,
      'Return JSON with exact keys:',
      '{',
      '  "sentiment": "bullish" | "bearish" | "neutral",',
      '  "sentimentScore": number (-100 to 100),',
      '  "expectedDirection": "Upside" | "Downside" | "Two-Way Chop",',
      '  "expectedVolatility": "low" | "medium" | "high",',
      '  "avgMovePips": number,',
      '  "reactionWindowMinutes": number,',
      '  "similarEventsNote": string,',
      '  "recommendation": "Avoid Trading" | "Reduce Size (50%)" | "Trade Breakout" | "Normal Execution",',
      '  "rationale": string',
      '}',
    ].join('\n'),
    jsonMode: true,
  });

  const parsed = extractJsonFromAI<{
    sentiment?: 'bullish' | 'bearish' | 'neutral';
    sentimentScore?: number;
    expectedDirection?: 'Upside' | 'Downside' | 'Two-Way Chop';
    expectedVolatility?: 'low' | 'medium' | 'high';
    avgMovePips?: number;
    reactionWindowMinutes?: number;
    similarEventsNote?: string;
    recommendation?: 'Avoid Trading' | 'Reduce Size (50%)' | 'Trade Breakout' | 'Normal Execution';
    rationale?: string;
  }>(completion.text);

  const sentiment = parsed?.sentiment ?? 'neutral';
  const expectedVolatility = parsed?.expectedVolatility ?? 'high';

  return {
    id: `NEWS-${Date.now().toString().slice(-6)}`,
    headline: input.headline,
    timestamp,
    symbol,
    sentiment,
    sentimentScore: Number(parsed?.sentimentScore ?? (sentiment === 'bullish' ? 62 : sentiment === 'bearish' ? -62 : 0)),
    expectedDirection:
      parsed?.expectedDirection ??
      (sentiment === 'bullish' ? 'Upside' : sentiment === 'bearish' ? 'Downside' : 'Two-Way Chop'),
    expectedVolatility,
    historicalImpact: {
      avgMovePips: Number(parsed?.avgMovePips ?? (expectedVolatility === 'high' ? 145 : expectedVolatility === 'medium' ? 75 : 30)),
      reactionWindowMinutes: Number(parsed?.reactionWindowMinutes ?? 45),
      similarEventsNote:
        parsed?.similarEventsNote ||
        `Historical ${symbol} releases of this category produced rapid spread widening within the first 15 minutes.`,
    },
    recommendation:
      parsed?.recommendation ??
      (expectedVolatility === 'high' ? 'Reduce Size (50%)' : 'Normal Execution'),
    rationale:
      parsed?.rationale ||
      `Macro release analyzed via ${completion.model} for ${symbol} yield and USD sensitivity.`,
    provider: completion.provider,
    model: completion.model,
  };
}

export async function analyzeCalendarEventsBatch(
  symbol = 'XAUUSD'
): Promise<NewsImpactAnalysis[]> {
  const topEvents = MACRO_EVENTS.slice(0, 4);
  const results = await Promise.all(
    topEvents.map((ev) =>
      analyzeNewsImpact({
        headline: `${ev.currency} ${ev.title} (Forecast ${ev.forecast}, Previous ${ev.previous}, Impact ${ev.impact})`,
        timestamp: ev.time,
        symbol,
      })
    )
  );
  return results;
}
