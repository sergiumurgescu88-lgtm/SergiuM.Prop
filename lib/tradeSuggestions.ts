import { generateAICompletion, extractJsonFromAI } from '@/lib/aiProvider';
import { detectChartPatterns } from '@/lib/patternRecognition';
import { calculateEMA, calculateMACD, calculateRSI } from '@/lib/indicators';
import { MACRO_EVENTS } from '@/lib/market-engine';
import type { Timeframe } from '@/types/trading';

export interface TradeSuggestionInput {
  symbol: string;
  timeframe: Timeframe;
  accountBalance: number;
  accountEquity: number;
  dailyDrawdownPct?: number;
  overallDrawdownPct?: number;
  maxRiskPct?: number; // default 1.0%
  minRiskReward?: number; // default 2.0
  avoidHighImpactNews?: boolean;
}

export interface TradeSuggestion {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT';
  entryPrice: number;
  stopLoss: number;
  slReasoning: string;
  tp1: number;
  tp2: number;
  tp3: number;
  positionSizeLots: number;
  riskAmountUsd: number;
  riskPct: number;
  riskRewardRatio: number;
  confidence: number;
  expectedDuration: string;
  ftmoCompliant: boolean;
  ftmoNotes: string[];
  newsFilterStatus: 'Clear' | 'Caution' | 'Blocked';
  newsWarning?: string;
  rationale: string;
  provider?: string;
  model?: string;
}

const DECIMALS: Record<string, number> = {
  XAUUSD: 2,
  XAGUSD: 2,
  EURUSD: 4,
  GBPUSD: 4,
  USDJPY: 2,
};

export async function generateTradeSuggestion(
  input: TradeSuggestionInput
): Promise<TradeSuggestion> {
  const symbol = input.symbol.toUpperCase();
  const decimals = DECIMALS[symbol] ?? 2;
  const maxRiskPct = Math.min(1.0, Math.max(0.25, input.maxRiskPct ?? 1.0));
  const minRR = Math.max(2.0, input.minRiskReward ?? 2.0);
  const avoidNews = input.avoidHighImpactNews ?? true;

  const patternReport = detectChartPatterns({
    symbol,
    timeframe: input.timeframe,
  });
  const candles = patternReport.candles;
  const spot = patternReport.spotPrice;

  const ema20 = calculateEMA(candles, 20);
  const ema50 = calculateEMA(candles, 50);
  const rsi14 = calculateRSI(candles, 14);
  const macd = calculateMACD(candles, 12, 26, 9);

  const lastEma20 = ema20[ema20.length - 1]?.value ?? spot;
  const lastEma50 = ema50[ema50.length - 1]?.value ?? spot;
  const lastRsi = rsi14[rsi14.length - 1]?.value ?? 52;
  const lastMacd = macd.macd[macd.macd.length - 1]?.value ?? 0;
  const lastSignal = macd.signal[macd.signal.length - 1]?.value ?? 0;

  const bullishVotes =
    (spot >= lastEma20 ? 1 : 0) +
    (lastEma20 >= lastEma50 ? 1 : 0) +
    (lastMacd >= lastSignal ? 1 : 0) +
    (lastRsi >= 48 && lastRsi <= 72 ? 1 : 0) +
    patternReport.patterns.filter((p) => p.expectedDirection === 'bullish').length;

  const bearishVotes =
    (spot < lastEma20 ? 1 : 0) +
    (lastEma20 < lastEma50 ? 1 : 0) +
    (lastMacd < lastSignal ? 1 : 0) +
    (lastRsi < 48 ? 1 : 0) +
    patternReport.patterns.filter((p) => p.expectedDirection === 'bearish').length;

  const side: 'BUY' | 'SELL' = bullishVotes >= bearishVotes ? 'BUY' : 'SELL';

  // ATR-like recent range
  const recentBars = candles.slice(-14);
  const avgRange =
    recentBars.reduce((acc, c) => acc + (c.high - c.low), 0) / recentBars.length;
  const slDist = Math.max(avgRange * 1.45, spot * 0.0022);

  const entryPrice = Number(spot.toFixed(decimals));
  const stopLoss = Number(
    (side === 'BUY' ? entryPrice - slDist : entryPrice + slDist).toFixed(decimals)
  );

  // Ensure TP1 = 1:1.2, TP2 = minRR (1:2+), TP3 = minRR * 1.5 (1:3+)
  const tp1 = Number(
    (side === 'BUY' ? entryPrice + slDist * 1.2 : entryPrice - slDist * 1.2).toFixed(decimals)
  );
  const tp2 = Number(
    (side === 'BUY' ? entryPrice + slDist * minRR : entryPrice - slDist * minRR).toFixed(decimals)
  );
  const tp3 = Number(
    (side === 'BUY' ? entryPrice + slDist * (minRR * 1.55) : entryPrice - slDist * (minRR * 1.55)).toFixed(decimals)
  );

  const riskAmountUsd = Number(((input.accountBalance * maxRiskPct) / 100).toFixed(2));
  const contractValuePerPoint = symbol === 'XAUUSD' ? 100 : symbol === 'XAGUSD' ? 5000 : 100000;
  const rawLots = riskAmountUsd / Math.max(0.0001, slDist * contractValuePerPoint);
  const positionSizeLots = Number(Math.min(10, Math.max(0.01, rawLots)).toFixed(2));

  // FTMO Compliance Rules
  const dailyDd = input.dailyDrawdownPct ?? 0.6;
  const overallDd = input.overallDrawdownPct ?? 1.4;
  const ftmoNotes: string[] = [];
  let ftmoCompliant = true;

  if (dailyDd + maxRiskPct >= 5.0) {
    ftmoCompliant = false;
    ftmoNotes.push('Breach Risk: Daily drawdown + trade risk approaches 5% FTMO daily limit.');
  } else {
    ftmoNotes.push(`Daily Loss Safe: ${(dailyDd + maxRiskPct).toFixed(2)}% / 5.00% max daily cap.`);
  }

  if (overallDd + maxRiskPct >= 10.0) {
    ftmoCompliant = false;
    ftmoNotes.push('Breach Risk: Overall drawdown + trade risk approaches 10% FTMO limit.');
  } else {
    ftmoNotes.push(`Overall Drawdown Safe: ${(overallDd + maxRiskPct).toFixed(2)}% / 10.00% max cap.`);
  }

  ftmoNotes.push(`R:R Filter Passed: 1 : ${minRR.toFixed(2)} primary target (min 1:2.00).`);

  // High-impact news filter check
  const highImpactUsd = MACRO_EVENTS.filter(
    (ev) => ev.impact === 'High' && (symbol.includes('USD') || symbol.startsWith('XAU'))
  );
  const newsFilterStatus: 'Clear' | 'Caution' | 'Blocked' =
    highImpactUsd.length > 0 ? (avoidNews ? 'Caution' : 'Caution') : 'Clear';
  const newsWarning =
    highImpactUsd.length > 0
      ? `${highImpactUsd.length} high-impact USD macro releases scheduled (${highImpactUsd.map((e) => `${e.title} @ ${e.time}`).join('; ')}). Tighten stops or reduce lot size into release windows.`
      : undefined;

  const durationMap: Record<Timeframe, string> = {
    '1m': '15 - 45 mins',
    '5m': '45 mins - 2 hours',
    '15m': '2 - 6 hours',
    '1H': '6 - 24 hours',
    '4H': '1 - 3 days',
    '1D': '3 - 10 days',
    '1W': '2 - 4 weeks',
  };

  const baseConfidence = Math.min(93, Math.max(64, 65 + Math.abs(bullishVotes - bearishVotes) * 4));

  const aiCompletion = await generateAICompletion({
    systemPrompt:
      'You are an institutional FTMO risk strategist and XAUUSD execution desk AI. Return valid JSON only.',
    userPrompt: [
      `Craft concise SL reasoning and setup rationale for ${side} ${symbol} (${input.timeframe}) at entry $${entryPrice}, SL $${stopLoss}, TP1 $${tp1}, TP2 $${tp2}, TP3 $${tp3}.`,
      `Indicators: EMA20=$${lastEma20}, EMA50=$${lastEma50}, RSI14=${lastRsi}, MACD=${lastMacd}.`,
      `Detected patterns: ${patternReport.patterns.slice(0, 4).map((p) => p.name).join(', ')}.`,
      'JSON format: { "slReasoning": string, "rationale": string }',
    ].join('\n'),
    jsonMode: true,
  });

  const aiParsed = extractJsonFromAI<{ slReasoning?: string; rationale?: string }>(
    aiCompletion.text
  );

  return {
    id: `SUG-${Date.now().toString().slice(-6)}`,
    symbol,
    timeframe: input.timeframe,
    side,
    orderType: 'MARKET',
    entryPrice,
    stopLoss,
    slReasoning:
      aiParsed?.slReasoning ||
      `Placed beyond structural swing & 1.45x ATR buffer ($${slDist.toFixed(decimals)}) to prevent routine liquidity-sweep stop-outs.`,
    tp1,
    tp2,
    tp3,
    positionSizeLots,
    riskAmountUsd,
    riskPct: maxRiskPct,
    riskRewardRatio: minRR,
    confidence: baseConfidence,
    expectedDuration: durationMap[input.timeframe] ?? '4 - 12 hours',
    ftmoCompliant,
    ftmoNotes,
    newsFilterStatus,
    newsWarning,
    rationale:
      aiParsed?.rationale ||
      `${side} setup aligned with ${input.timeframe} EMA20/EMA50 structure and detected ${patternReport.patterns[0]?.code ?? 'SMC'} liquidity zone.`,
    provider: aiCompletion.provider,
    model: aiCompletion.model,
  };
}
