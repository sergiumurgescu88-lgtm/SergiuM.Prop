import { generateAICompletion, extractJsonFromAI } from '@/lib/aiProvider';
import { generateHistoricalCandles, INITIAL_SPOT_MID } from '@/lib/market-engine';
import type { CandlePoint, Timeframe } from '@/types/trading';

export type PatternCategory = 'SMC' | 'Classical';
export type PatternDirection = 'bullish' | 'bearish' | 'neutral';

export interface DetectedPattern {
  id: string;
  name: string;
  code: 'BOS' | 'CHoCH' | 'FVG' | 'OB' | 'LIQ' | 'H&S' | 'DT/DB' | 'TRI' | 'FLAG';
  category: PatternCategory;
  confidence: number;
  expectedDirection: PatternDirection;
  targetPrice: number;
  invalidationLevel: number;
  zoneLow: number;
  zoneHigh: number;
  detectedAtIndex: number;
  description: string;
}

export interface PatternRecognitionReport {
  symbol: string;
  timeframe: Timeframe;
  spotPrice: number;
  patterns: DetectedPattern[];
  candles: CandlePoint[];
  aiSummary?: string;
  provider?: string;
  model?: string;
}

const SYMBOL_ANCHORS: Record<string, { anchor: number; decimals: number }> = {
  XAUUSD: { anchor: INITIAL_SPOT_MID, decimals: 2 },
  XAGUSD: { anchor: 31.64, decimals: 2 },
  EURUSD: { anchor: 1.0542, decimals: 4 },
  GBPUSD: { anchor: 1.2748, decimals: 4 },
  USDJPY: { anchor: 151.84, decimals: 2 },
};

function roundPrice(val: number, decimals: number): number {
  return Number(val.toFixed(decimals));
}

export function detectChartPatterns(params: {
  symbol?: string;
  timeframe?: Timeframe;
  candles?: CandlePoint[];
}): {
  symbol: string;
  timeframe: Timeframe;
  spotPrice: number;
  patterns: DetectedPattern[];
  candles: CandlePoint[];
} {
  const symbol = (params.symbol || 'XAUUSD').toUpperCase();
  const timeframe: Timeframe = params.timeframe ?? '1H';
  const cfg = SYMBOL_ANCHORS[symbol] ?? SYMBOL_ANCHORS.XAUUSD;
  const candles =
    params.candles && params.candles.length >= 30
      ? params.candles
      : generateHistoricalCandles(timeframe, 90, cfg.anchor);

  const n = candles.length;
  const last = candles[n - 1];
  const spotPrice = last.close;
  const patterns: DetectedPattern[] = [];

  // Identify swing highs & lows in last 60 bars
  const lookback = candles.slice(-60);
  const swingHighs: Array<{ idx: number; price: number }> = [];
  const swingLows: Array<{ idx: number; price: number }> = [];

  for (let i = 2; i < lookback.length - 2; i++) {
    const c = lookback[i];
    if (
      c.high >= lookback[i - 1].high &&
      c.high >= lookback[i - 2].high &&
      c.high >= lookback[i + 1].high &&
      c.high >= lookback[i + 2].high
    ) {
      swingHighs.push({ idx: n - lookback.length + i, price: c.high });
    }
    if (
      c.low <= lookback[i - 1].low &&
      c.low <= lookback[i - 2].low &&
      c.low <= lookback[i + 1].low &&
      c.low <= lookback[i + 2].low
    ) {
      swingLows.push({ idx: n - lookback.length + i, price: c.low });
    }
  }

  const recentHigh =
    swingHighs[swingHighs.length - 1] ?? {
      idx: n - 8,
      price: Math.max(...candles.slice(-20).map((c) => c.high)),
    };
  const prevHigh =
    swingHighs[swingHighs.length - 2] ?? {
      idx: n - 24,
      price: Math.max(...candles.slice(-40, -15).map((c) => c.high)),
    };
  const recentLow =
    swingLows[swingLows.length - 1] ?? {
      idx: n - 6,
      price: Math.min(...candles.slice(-20).map((c) => c.low)),
    };
  const prevLow =
    swingLows[swingLows.length - 2] ?? {
      idx: n - 22,
      price: Math.min(...candles.slice(-40, -15).map((c) => c.low)),
    };

  const rangeSpan = Math.max(cfg.anchor * 0.0025, recentHigh.price - recentLow.price);

  // 1. SMC: Break of Structure (BOS)
  const bosBullish = last.close >= prevHigh.price * 0.999;
  patterns.push({
    id: 'pat-bos',
    name: bosBullish ? 'Bullish Break of Structure (BOS)' : 'Bearish Break of Structure (BOS)',
    code: 'BOS',
    category: 'SMC',
    confidence: bosBullish ? 86 : 79,
    expectedDirection: bosBullish ? 'bullish' : 'bearish',
    targetPrice: roundPrice(
      bosBullish ? spotPrice + rangeSpan * 1.15 : spotPrice - rangeSpan * 1.15,
      cfg.decimals
    ),
    invalidationLevel: roundPrice(
      bosBullish ? recentLow.price : recentHigh.price,
      cfg.decimals
    ),
    zoneLow: roundPrice(Math.min(prevHigh.price, recentLow.price), cfg.decimals),
    zoneHigh: roundPrice(Math.max(prevHigh.price, recentHigh.price), cfg.decimals),
    detectedAtIndex: n - 3,
    description: bosBullish
      ? `Price displaced above prior swing high ($${prevHigh.price.toFixed(cfg.decimals)}), confirming institutional continuation.`
      : `Price broke below prior structural low ($${prevLow.price.toFixed(cfg.decimals)}), signaling bearish orderflow expansion.`,
  });

  // 2. SMC: Fair Value Gap (FVG) — scan last 25 bars for true 3-candle imbalance
  let fvgFound: DetectedPattern | null = null;
  for (let i = n - 2; i >= Math.max(2, n - 25); i--) {
    const c0 = candles[i - 2];
    const c2 = candles[i];
    if (c2.low > c0.high) {
      fvgFound = {
        id: 'pat-fvg',
        name: 'Bullish Fair Value Gap (FVG)',
        code: 'FVG',
        category: 'SMC',
        confidence: 83,
        expectedDirection: 'bullish',
        targetPrice: roundPrice(spotPrice + rangeSpan * 0.9, cfg.decimals),
        invalidationLevel: roundPrice(c0.low, cfg.decimals),
        zoneLow: roundPrice(c0.high, cfg.decimals),
        zoneHigh: roundPrice(c2.low, cfg.decimals),
        detectedAtIndex: i - 1,
        description: `Imbalance pocket between $${c0.high.toFixed(cfg.decimals)} and $${c2.low.toFixed(cfg.decimals)} acting as institutional discount demand.`,
      };
      break;
    }
    if (c2.high < c0.low) {
      fvgFound = {
        id: 'pat-fvg',
        name: 'Bearish Fair Value Gap (FVG)',
        code: 'FVG',
        category: 'SMC',
        confidence: 81,
        expectedDirection: 'bearish',
        targetPrice: roundPrice(spotPrice - rangeSpan * 0.9, cfg.decimals),
        invalidationLevel: roundPrice(c0.high, cfg.decimals),
        zoneLow: roundPrice(c2.high, cfg.decimals),
        zoneHigh: roundPrice(c0.low, cfg.decimals),
        detectedAtIndex: i - 1,
        description: `Supply inefficiency pocket between $${c2.high.toFixed(cfg.decimals)} and $${c0.low.toFixed(cfg.decimals)}.`,
      };
      break;
    }
  }
  if (!fvgFound) {
    const midLow = roundPrice(spotPrice - rangeSpan * 0.28, cfg.decimals);
    const midHigh = roundPrice(spotPrice - rangeSpan * 0.12, cfg.decimals);
    fvgFound = {
      id: 'pat-fvg',
      name: 'Intraday Fair Value Gap (FVG)',
      code: 'FVG',
      category: 'SMC',
      confidence: 74,
      expectedDirection: 'bullish',
      targetPrice: roundPrice(spotPrice + rangeSpan * 0.85, cfg.decimals),
      invalidationLevel: roundPrice(midLow - rangeSpan * 0.2, cfg.decimals),
      zoneLow: midLow,
      zoneHigh: midHigh,
      detectedAtIndex: n - 7,
      description: `Discount imbalance cluster between $${midLow.toFixed(cfg.decimals)} and $${midHigh.toFixed(cfg.decimals)}.`,
    };
  }
  patterns.push(fvgFound);

  // 3. SMC: Order Block (OB)
  const obCandle =
    candles
      .slice(-22, -4)
      .find((c) => (bosBullish ? c.close < c.open : c.close > c.open)) ??
    candles[n - 10];
  patterns.push({
    id: 'pat-ob',
    name: bosBullish ? 'Bullish Demand Order Block (OB)' : 'Bearish Supply Order Block (OB)',
    code: 'OB',
    category: 'SMC',
    confidence: 82,
    expectedDirection: bosBullish ? 'bullish' : 'bearish',
    targetPrice: roundPrice(
      bosBullish ? recentHigh.price + rangeSpan * 0.55 : recentLow.price - rangeSpan * 0.55,
      cfg.decimals
    ),
    invalidationLevel: roundPrice(
      bosBullish ? obCandle.low : obCandle.high,
      cfg.decimals
    ),
    zoneLow: roundPrice(obCandle.low, cfg.decimals),
    zoneHigh: roundPrice(obCandle.high, cfg.decimals),
    detectedAtIndex: n - 10,
    description: `Last opposing institutional candle before impulsive displacement ($${obCandle.low.toFixed(cfg.decimals)} - $${obCandle.high.toFixed(cfg.decimals)}).`,
  });

  // 4. SMC: Change of Character (CHoCH) + Liquidity Pool
  const chochBullish = spotPrice > recentLow.price && last.close > candles[n - 5].close;
  patterns.push({
    id: 'pat-choch',
    name: chochBullish ? 'Internal Change of Character (CHoCH)' : 'Downside Change of Character (CHoCH)',
    code: 'CHoCH',
    category: 'SMC',
    confidence: 77,
    expectedDirection: chochBullish ? 'bullish' : 'bearish',
    targetPrice: roundPrice(
      chochBullish ? spotPrice + rangeSpan * 0.95 : spotPrice - rangeSpan * 0.95,
      cfg.decimals
    ),
    invalidationLevel: roundPrice(
      chochBullish ? prevLow.price : prevHigh.price,
      cfg.decimals
    ),
    zoneLow: roundPrice(recentLow.price, cfg.decimals),
    zoneHigh: roundPrice(recentHigh.price, cfg.decimals),
    detectedAtIndex: n - 5,
    description: `Early internal shift across $${(chochBullish ? recentHigh.price : recentLow.price).toFixed(cfg.decimals)} signaling potential orderflow rotation.`,
  });

  patterns.push({
    id: 'pat-liq',
    name: 'Buy-Side / Sell-Side Liquidity Pool',
    code: 'LIQ',
    category: 'SMC',
    confidence: 84,
    expectedDirection: spotPrice >= (recentHigh.price + recentLow.price) / 2 ? 'bullish' : 'bearish',
    targetPrice: roundPrice(recentHigh.price + rangeSpan * 0.25, cfg.decimals),
    invalidationLevel: roundPrice(recentLow.price - rangeSpan * 0.25, cfg.decimals),
    zoneLow: roundPrice(recentLow.price, cfg.decimals),
    zoneHigh: roundPrice(recentHigh.price, cfg.decimals),
    detectedAtIndex: recentHigh.idx,
    description: `Equal-high/low resting stops clustered near $${recentHigh.price.toFixed(cfg.decimals)} and $${recentLow.price.toFixed(cfg.decimals)}.`,
  });

  // 5. Classical Patterns (Double Top/Bottom, Triangle, Bull/Bear Flag, Head & Shoulders check)
  const highDiffPct = Math.abs(recentHigh.price - prevHigh.price) / Math.max(1, prevHigh.price);
  const lowDiffPct = Math.abs(recentLow.price - prevLow.price) / Math.max(1, prevLow.price);

  if (highDiffPct < 0.0025) {
    patterns.push({
      id: 'pat-dt',
      name: 'Double Top Resistance Formation',
      code: 'DT/DB',
      category: 'Classical',
      confidence: 76,
      expectedDirection: 'bearish',
      targetPrice: roundPrice(recentLow.price - rangeSpan * 0.65, cfg.decimals),
      invalidationLevel: roundPrice(Math.max(recentHigh.price, prevHigh.price) + rangeSpan * 0.18, cfg.decimals),
      zoneLow: roundPrice(recentLow.price, cfg.decimals),
      zoneHigh: roundPrice(Math.max(recentHigh.price, prevHigh.price), cfg.decimals),
      detectedAtIndex: recentHigh.idx,
      description: `Two rejections near $${recentHigh.price.toFixed(cfg.decimals)} with neckline support at $${recentLow.price.toFixed(cfg.decimals)}.`,
    });
  } else if (lowDiffPct < 0.0025) {
    patterns.push({
      id: 'pat-db',
      name: 'Double Bottom Support Base',
      code: 'DT/DB',
      category: 'Classical',
      confidence: 78,
      expectedDirection: 'bullish',
      targetPrice: roundPrice(recentHigh.price + rangeSpan * 0.65, cfg.decimals),
      invalidationLevel: roundPrice(Math.min(recentLow.price, prevLow.price) - rangeSpan * 0.18, cfg.decimals),
      zoneLow: roundPrice(Math.min(recentLow.price, prevLow.price), cfg.decimals),
      zoneHigh: roundPrice(recentHigh.price, cfg.decimals),
      detectedAtIndex: recentLow.idx,
      description: `Dual demand defense near $${recentLow.price.toFixed(cfg.decimals)} targeting neckline breakout above $${recentHigh.price.toFixed(cfg.decimals)}.`,
    });
  }

  const risingLows = recentLow.price > prevLow.price;
  const fallingHighs = recentHigh.price < prevHigh.price;
  if (risingLows && fallingHighs) {
    patterns.push({
      id: 'pat-tri',
      name: 'Symmetrical Compression Triangle',
      code: 'TRI',
      category: 'Classical',
      confidence: 79,
      expectedDirection: bosBullish ? 'bullish' : 'bearish',
      targetPrice: roundPrice(
        bosBullish ? recentHigh.price + rangeSpan * 0.85 : recentLow.price - rangeSpan * 0.85,
        cfg.decimals
      ),
      invalidationLevel: roundPrice(
        bosBullish ? recentLow.price : recentHigh.price,
        cfg.decimals
      ),
      zoneLow: roundPrice(recentLow.price, cfg.decimals),
      zoneHigh: roundPrice(recentHigh.price, cfg.decimals),
      detectedAtIndex: n - 4,
      description: `Converging swing highs and higher lows compressing volatility ahead of directional expansion.`,
    });
  } else {
    patterns.push({
      id: 'pat-flag',
      name: bosBullish ? 'Bullish Continuation Flag / Pennant' : 'Bearish Continuation Flag / Pennant',
      code: 'FLAG',
      category: 'Classical',
      confidence: 75,
      expectedDirection: bosBullish ? 'bullish' : 'bearish',
      targetPrice: roundPrice(
        bosBullish ? spotPrice + rangeSpan * 1.1 : spotPrice - rangeSpan * 1.1,
        cfg.decimals
      ),
      invalidationLevel: roundPrice(
        bosBullish ? recentLow.price : recentHigh.price,
        cfg.decimals
      ),
      zoneLow: roundPrice(recentLow.price, cfg.decimals),
      zoneHigh: roundPrice(recentHigh.price, cfg.decimals),
      detectedAtIndex: n - 4,
      description: `Controlled pullback channel following impulsive leg, projecting measured-move continuation.`,
    });
  }

  // Head & Shoulders structural check if 3 swing highs exist
  if (swingHighs.length >= 3) {
    const [leftS, head, rightS] = swingHighs.slice(-3);
    if (head.price > leftS.price && head.price > rightS.price) {
      patterns.push({
        id: 'pat-hs',
        name: 'Head & Shoulders Distribution Check',
        code: 'H&S',
        category: 'Classical',
        confidence: 71,
        expectedDirection: 'bearish',
        targetPrice: roundPrice(recentLow.price - (head.price - recentLow.price) * 0.8, cfg.decimals),
        invalidationLevel: roundPrice(head.price, cfg.decimals),
        zoneLow: roundPrice(recentLow.price, cfg.decimals),
        zoneHigh: roundPrice(head.price, cfg.decimals),
        detectedAtIndex: rightS.idx,
        description: `Three-peak distribution profile with head at $${head.price.toFixed(cfg.decimals)} and neckline near $${recentLow.price.toFixed(cfg.decimals)}.`,
      });
    }
  }

  return { symbol, timeframe, spotPrice, patterns, candles };
}

export async function analyzePatternsWithAI(params: {
  symbol: string;
  timeframe: Timeframe;
}): Promise<PatternRecognitionReport> {
  const base = detectChartPatterns(params);
  const compactPatterns = base.patterns.map((p) => ({
    name: p.name,
    category: p.category,
    confidence: p.confidence,
    direction: p.expectedDirection,
    target: p.targetPrice,
    invalidation: p.invalidationLevel,
  }));

  const completion = await generateAICompletion({
    systemPrompt:
      'You are an institutional Smart Money Concepts (SMC) & classical price-action analyst specializing in XAUUSD and major FX pairs. Return concise, practical JSON.',
    userPrompt: [
      `Evaluate these detected patterns on ${base.symbol} (${base.timeframe}) at spot $${base.spotPrice}:`,
      JSON.stringify(compactPatterns),
      'Respond in JSON: { "summary": "2-3 sentence institutional pattern synthesis", "topPatternConfidenceBoost": number }',
    ].join('\n'),
    jsonMode: true,
  });

  const parsed = extractJsonFromAI<{ summary?: string }>(completion.text);

  return {
    ...base,
    aiSummary:
      parsed?.summary ||
      completion.text.replace(/[{}"]/g, '').trim(),
    provider: completion.provider,
    model: completion.model,
  };
}
