import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { generateAICompletion, extractJsonFromAI } from '@/lib/aiProvider';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
} from '@/lib/indicators';
import { MACRO_EVENTS, INITIAL_SPOT_MID } from '@/lib/market-engine';
import { analyzeCalendarEventsBatch, type NewsImpactAnalysis } from '@/lib/newsAnalyzer';
import { detectChartPatterns, type DetectedPattern } from '@/lib/patternRecognition';
import { generateTradeSuggestion, type TradeSuggestion } from '@/lib/tradeSuggestions';
import type { CandlePoint, Timeframe } from '@/types/trading';

export type MarketAnalysisType =
  | 'Trend'
  | 'SMC'
  | 'Support/Resistance'
  | 'Momentum'
  | 'Multi-Factor';

export interface KeyPriceLevel {
  label: string;
  price: number;
  kind: 'support' | 'resistance' | 'pivot';
  strength: 'Strong' | 'Moderate';
}

export interface MarketAnalysisReport {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  analysisType: MarketAnalysisType;
  spotPrice: number;
  trendDirection: 'bullish' | 'bearish' | 'neutral';
  suggestedAction: 'Buy' | 'Sell' | 'Wait';
  confidence: number;
  aiAnalysisText: string;
  keyTakeaways: string[];
  keyLevels: KeyPriceLevel[];
  patterns: DetectedPattern[];
  candles: CandlePoint[];
  indicators: {
    sma20: number;
    ema50: number;
    rsi14: number;
    macdHistogram: number;
    bbUpper: number;
    bbLower: number;
  };
  generatedAt: string;
  provider?: string;
  model?: string;
}

export interface InsightsDailyBrief {
  id: string;
  dateLabel: string;
  generatedAt: string;
  headline: string;
  marketOutlook: Array<{
    symbol: string;
    spot: string;
    bias: 'Bullish' | 'Bearish' | 'Neutral';
    keySupport: string;
    keyResistance: string;
    summary: string;
  }>;
  keyLevelsToWatch: Array<{
    symbol: string;
    level: string;
    note: string;
  }>;
  upcomingNews: NewsImpactAnalysis[];
  opportunities: TradeSuggestion[];
  personalizedRecommendations: Array<{
    category: 'Execution' | 'Risk' | 'Psychology' | 'FTMO Discipline';
    title: string;
    advice: string;
  }>;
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

export async function runMarketAnalysis(params: {
  symbol: string;
  timeframe: Timeframe;
  analysisType: MarketAnalysisType;
}): Promise<MarketAnalysisReport> {
  const symbol = params.symbol.toUpperCase();
  const decimals = DECIMALS[symbol] ?? 2;

  const patternReport = detectChartPatterns({
    symbol,
    timeframe: params.timeframe,
  });
  const candles = patternReport.candles;
  const spotPrice = patternReport.spotPrice;

  const sma20Arr = calculateSMA(candles, 20);
  const ema50Arr = calculateEMA(candles, 50);
  const rsi14Arr = calculateRSI(candles, 14);
  const macd = calculateMACD(candles, 12, 26, 9);
  const bb = calculateBollingerBands(candles, 20, 2);

  const sma20 = sma20Arr[sma20Arr.length - 1]?.value ?? spotPrice;
  const ema50 = ema50Arr[ema50Arr.length - 1]?.value ?? spotPrice;
  const rsi14 = rsi14Arr[rsi14Arr.length - 1]?.value ?? 52;
  const macdHistogram = macd.histogram[macd.histogram.length - 1]?.value ?? 0;
  const bbUpper = bb.upper[bb.upper.length - 1]?.value ?? spotPrice * 1.005;
  const bbLower = bb.lower[bb.lower.length - 1]?.value ?? spotPrice * 0.995;

  const recent40 = candles.slice(-40);
  const majorHigh = Math.max(...recent40.map((c) => c.high));
  const majorLow = Math.min(...recent40.map((c) => c.low));
  const midPivot = Number(((majorHigh + majorLow + spotPrice) / 3).toFixed(decimals));

  const keyLevels: KeyPriceLevel[] = [
    {
      label: 'R2 Institutional Supply',
      price: Number((majorHigh + (majorHigh - majorLow) * 0.18).toFixed(decimals)),
      kind: 'resistance',
      strength: 'Strong',
    },
    {
      label: 'R1 Swing High Liquidity',
      price: Number(majorHigh.toFixed(decimals)),
      kind: 'resistance',
      strength: 'Strong',
    },
    {
      label: 'Intraday Equilibrium Pivot',
      price: midPivot,
      kind: 'pivot',
      strength: 'Moderate',
    },
    {
      label: 'S1 Demand Order Block',
      price: Number(majorLow.toFixed(decimals)),
      kind: 'support',
      strength: 'Strong',
    },
    {
      label: 'S2 Discount Liquidity Pool',
      price: Number((majorLow - (majorHigh - majorLow) * 0.18).toFixed(decimals)),
      kind: 'support',
      strength: 'Moderate',
    },
  ];

  const bullScore =
    (spotPrice > sma20 ? 1 : 0) +
    (sma20 > ema50 ? 1 : 0) +
    (macdHistogram > 0 ? 1 : 0) +
    (rsi14 > 50 && rsi14 < 72 ? 1 : 0) +
    patternReport.patterns.filter((p) => p.expectedDirection === 'bullish').length;
  const bearScore =
    (spotPrice < sma20 ? 1 : 0) +
    (sma20 < ema50 ? 1 : 0) +
    (macdHistogram < 0 ? 1 : 0) +
    (rsi14 < 50 && rsi14 > 28 ? 1 : 0) +
    patternReport.patterns.filter((p) => p.expectedDirection === 'bearish').length;

  const diff = bullScore - bearScore;
  const trendDirection: 'bullish' | 'bearish' | 'neutral' =
    diff >= 2 ? 'bullish' : diff <= -2 ? 'bearish' : 'neutral';
  const suggestedAction: 'Buy' | 'Sell' | 'Wait' =
    trendDirection === 'bullish' ? 'Buy' : trendDirection === 'bearish' ? 'Sell' : 'Wait';
  const confidence = Math.min(94, Math.max(58, 64 + Math.abs(diff) * 5));

  const completion = await generateAICompletion({
    systemPrompt:
      'You are PropPayouts Dashboard Senior Market Strategist advising Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate on institutional XAUUSD and G10 FX markets. Respond strictly in JSON.',
    userPrompt: [
      `Perform a ${params.analysisType} market analysis on ${symbol} (${params.timeframe}).`,
      `Spot: ${spotPrice}, EMA9: ${sma20}, EMA21: ${ema50}, RSI14: ${rsi14}, MACD Hist: ${macdHistogram}, BB: [${bbLower}, ${bbUpper}].`,
      `Key levels: R1=${majorHigh}, Pivot=${midPivot}, S1=${majorLow}.`,
      `Detected patterns: ${patternReport.patterns.map((p) => `${p.name} (${p.confidence}%)`).join('; ')}.`,
      'Return JSON:',
      '{',
      '  "analysisText": "3-4 crisp paragraphs covering market structure, key levels, SMC/pattern confluence, and invalidation risk",',
      '  "keyTakeaways": ["3 concise bullet strings"],',
      '  "confidence": number (55-95)',
      '}',
    ].join('\n'),
    jsonMode: true,
  });

  const parsed = extractJsonFromAI<{
    analysisText?: string;
    keyTakeaways?: string[];
    confidence?: number;
  }>(completion.text);

  return {
    id: `ANL-${Date.now().toString().slice(-6)}`,
    symbol,
    timeframe: params.timeframe,
    analysisType: params.analysisType,
    spotPrice,
    trendDirection,
    suggestedAction,
    confidence:
      typeof parsed?.confidence === 'number'
        ? Math.min(96, Math.max(52, Math.round(parsed.confidence)))
        : confidence,
    aiAnalysisText:
      parsed?.analysisText ||
      completion.text.replace(/[{}"]/g, '').trim(),
    keyTakeaways:
      Array.isArray(parsed?.keyTakeaways) && parsed.keyTakeaways.length > 0
        ? parsed.keyTakeaways.slice(0, 4)
        : [
            `${symbol} (${params.timeframe}) holds ${trendDirection} structure relative to EMA21 ($${ema50}).`,
            `Primary resistance sits at $${majorHigh.toFixed(decimals)} with institutional support near $${majorLow.toFixed(decimals)}.`,
            `RSI(14) at ${rsi14} and ${patternReport.patterns[0]?.code ?? 'SMC'} alignment support a ${suggestedAction} posture.`,
          ],
    keyLevels,
    patterns: patternReport.patterns,
    candles: candles.slice(-60),
    indicators: {
      sma20,
      ema50,
      rsi14,
      macdHistogram,
      bbUpper,
      bbLower,
    },
    generatedAt: new Date().toISOString(),
    provider: completion.provider,
    model: completion.model,
  };
}

export function generateMarketAnalysisPdfBuffer(
  report: MarketAnalysisReport
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.rect(48, 42, 32, 32).fill('#FFD700');
    doc.fillColor('#090B0E').font('Helvetica-Bold').fontSize(13).text('Au', 54, 52);

    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(17)
      .text(`PropPayouts Dashboard AI Market Analysis — ${report.symbol}`, 90, 44);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `Timeframe: ${report.timeframe}  ·  Mode: ${report.analysisType}  ·  Prepared for Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate  ·  ${report.generatedAt.slice(0, 16).replace('T', ' ')} UTC`,
        90,
        66
      );

    doc.moveTo(48, 92).lineTo(547, 92).strokeColor('#CBD5E1').lineWidth(1).stroke();

    // Summary row
    let y = 108;
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(
        `Spot: $${report.spotPrice}   |   Trend: ${report.trendDirection.toUpperCase()}   |   Action: ${report.suggestedAction.toUpperCase()}   |   Confidence: ${report.confidence}%`,
        48,
        y
      );

    y += 28;
    doc.fillColor('#334155').font('Helvetica-Bold').fontSize(10).text('AI Desk Thesis', 48, y);
    y += 16;
    doc
      .fillColor('#1E293B')
      .font('Helvetica')
      .fontSize(9.5)
      .text(report.aiAnalysisText, 48, y, { width: 499, lineGap: 3 });

    y = doc.y + 18;
    doc.fillColor('#334155').font('Helvetica-Bold').fontSize(10).text('Key Institutional Levels', 48, y);
    y += 16;
    for (const lvl of report.keyLevels) {
      doc
        .fillColor('#0F172A')
        .font('Helvetica')
        .fontSize(9)
        .text(`• ${lvl.label} (${lvl.kind.toUpperCase()}): $${lvl.price} [${lvl.strength}]`, 54, y);
      y += 15;
    }

    y += 12;
    doc.fillColor('#334155').font('Helvetica-Bold').fontSize(10).text('Detected SMC & Classical Patterns', 48, y);
    y += 16;
    for (const pat of report.patterns.slice(0, 6)) {
      doc
        .fillColor('#0F172A')
        .font('Helvetica')
        .fontSize(9)
        .text(
          `• [${pat.category}] ${pat.name} (${pat.confidence}% ${pat.expectedDirection}) — Target $${pat.targetPrice} | Inv $${pat.invalidationLevel}`,
          54,
          y,
          { width: 490 }
        );
      y = doc.y + 4;
    }

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `Generated by PropPayouts Dashboard AI (${report.model || 'OpenRouter'}) for Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate.`,
        48,
        755,
        { align: 'center', width: 499 }
      );

    doc.end();
  });
}

/* ============================================================================
 * Daily AI Insights & Persistent Archive
 * ========================================================================== */

const INSIGHTS_DB_PATH = path.join('/tmp', 'aurumdesk-insights-db.json');

function createSeededArchive(): InsightsDailyBrief[] {
  const mkNews = (id: string, headline: string, sentiment: 'bullish' | 'bearish' | 'neutral'): NewsImpactAnalysis => ({
    id,
    headline,
    timestamp: '13:30 UTC',
    symbol: 'XAUUSD',
    sentiment,
    sentimentScore: sentiment === 'bullish' ? 68 : sentiment === 'bearish' ? -54 : 8,
    expectedDirection: sentiment === 'bullish' ? 'Upside' : sentiment === 'bearish' ? 'Downside' : 'Two-Way Chop',
    expectedVolatility: 'high',
    historicalImpact: {
      avgMovePips: 140,
      reactionWindowMinutes: 45,
      similarEventsNote: 'Gold spread historically widens during the opening 15 minutes post-release.',
    },
    recommendation: 'Reduce Size (50%)',
    rationale: 'Treasury yield reaction drives immediate XAUUSD impulse.',
  });

  return [
    {
      id: 'INS-2026-12-09',
      dateLabel: 'Dec 09, 2026',
      generatedAt: '2026-12-09T07:30:00Z',
      headline: 'Bullion Holds Higher-Low Structure Ahead of US CPI & FOMC Week',
      marketOutlook: [
        {
          symbol: 'XAUUSD',
          spot: '$3,694.80',
          bias: 'Bullish',
          keySupport: '$3,678.00',
          keyResistance: '$3,714.50',
          summary: 'Buy-side liquidity sweeps below $3,682 absorbed by London session institutional bids.',
        },
        {
          symbol: 'EURUSD',
          spot: '1.0535',
          bias: 'Neutral',
          keySupport: '1.0480',
          keyResistance: '1.0610',
          summary: 'Range compression ahead of rate differential catalysts.',
        },
      ],
      keyLevelsToWatch: [
        { symbol: 'XAUUSD', level: '$3,714.50', note: 'Weekly swing high liquidity pool' },
        { symbol: 'XAUUSD', level: '$3,678.00', note: '4H Demand Order Block invalidation' },
      ],
      upcomingNews: [
        mkNews('arch-1', 'USD Core CPI (MoM) Forecast 0.3%', 'bullish'),
        mkNews('arch-2', 'USD FOMC Rate Decision & Powell Press Conference', 'neutral'),
      ],
      opportunities: [],
      personalizedRecommendations: [
        {
          category: 'Risk',
          title: 'Trim Gross Gold Lot Exposure Before 13:30 UTC',
          advice: 'Keep combined open XAUUSD lots below 2.50 into Tier-1 CPI releases to preserve FTMO daily buffer.',
        },
        {
          category: 'Execution',
          title: 'Prefer Limit Pullbacks to 15m FVG',
          advice: 'Your profitable closed trades averaged +1.9R when entered on London/NY pullback discounts.',
        },
      ],
      provider: 'openrouter',
      model: 'anthropic/claude-haiku-5.5',
    },
    {
      id: 'INS-2026-12-08',
      dateLabel: 'Dec 08, 2026',
      generatedAt: '2026-12-08T07:30:00Z',
      headline: 'Real Yields Ease as Central Bank Bullion Accumulation Continues',
      marketOutlook: [
        {
          symbol: 'XAUUSD',
          spot: '$3,674.40',
          bias: 'Bullish',
          keySupport: '$3,654.00',
          keyResistance: '$3,692.00',
          summary: 'Clean bullish BOS on 4H timeframe following Asian session sweep.',
        },
      ],
      keyLevelsToWatch: [
        { symbol: 'XAUUSD', level: '$3,692.00', note: 'Prior week distribution ceiling' },
      ],
      upcomingNews: [mkNews('arch-3', 'CNY PBoC Monthly Gold Reserve Disclosure', 'bullish')],
      opportunities: [],
      personalizedRecommendations: [
        {
          category: 'FTMO Discipline',
          title: 'Maintain Minimum 1:2.0 Risk-to-Reward',
          advice: 'Recent closed wins show high consistency when trailing stops only after +1.2R partial.',
        },
      ],
      provider: 'openrouter',
      model: 'anthropic/claude-haiku-5.5',
    },
  ];
}

function readInsightsArchive(): InsightsDailyBrief[] {
  try {
    if (fs.existsSync(INSIGHTS_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(INSIGHTS_DB_PATH, 'utf8')) as InsightsDailyBrief[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to seed
  }
  const seeded = createSeededArchive();
  try {
    fs.writeFileSync(INSIGHTS_DB_PATH, JSON.stringify(seeded, null, 2), 'utf8');
  } catch {
    // Ignore read-only tmp issues
  }
  return seeded;
}

function saveInsightsArchive(list: InsightsDailyBrief[]): void {
  try {
    fs.writeFileSync(INSIGHTS_DB_PATH, JSON.stringify(list.slice(0, 12), null, 2), 'utf8');
  } catch {
    // Non-fatal
  }
}

export function listInsightsArchive(): InsightsDailyBrief[] {
  return readInsightsArchive();
}

export async function generateDailyInsights(params: {
  symbol?: string;
  accountBalance?: number;
  accountEquity?: number;
  openPositions?: Array<{ symbol: string; side: string; volumeLots: number; pnl: number }>;
  recentTrades?: Array<{ symbol: string; side: string; realizedPnl: number }>;
}): Promise<InsightsDailyBrief> {
  const symbol = (params.symbol || 'XAUUSD').toUpperCase();
  const balance = params.accountBalance ?? 124850;
  const equity = params.accountEquity ?? 126140;
  const openPositions = params.openPositions ?? [];
  const recentTrades = params.recentTrades ?? [];

  const [xauSuggestion, eurSuggestion, newsAnalyses] = await Promise.all([
    generateTradeSuggestion({
      symbol: 'XAUUSD',
      timeframe: '1H',
      accountBalance: balance,
      accountEquity: equity,
      maxRiskPct: 0.75,
      minRiskReward: 2.2,
    }),
    generateTradeSuggestion({
      symbol: 'EURUSD',
      timeframe: '4H',
      accountBalance: balance,
      accountEquity: equity,
      maxRiskPct: 0.75,
      minRiskReward: 2.0,
    }),
    analyzeCalendarEventsBatch(symbol),
  ]);

  const winCount = recentTrades.filter((t) => t.realizedPnl > 0).length;
  const recentWinRate =
    recentTrades.length > 0 ? Math.round((winCount / recentTrades.length) * 100) : 75;
  const totalOpenLots = openPositions.reduce((s, p) => s + p.volumeLots, 0);

  const aiBrief = await generateAICompletion({
    systemPrompt:
      'You are PropPayouts Dashboard Head of Research preparing a daily institutional brief for Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate. Return strict JSON only.',
    userPrompt: [
      `Prepare today's institutional brief focused on ${symbol} (Spot ~$${INITIAL_SPOT_MID}) and G10 FX.`,
      `User account: Balance $${balance}, Equity $${equity}, Open Lots ${totalOpenLots.toFixed(2)}, Recent Win Rate ${recentWinRate}%.`,
      `Scheduled high-impact news: ${MACRO_EVENTS.slice(0, 4).map((e) => `${e.title} @ ${e.time}`).join('; ')}.`,
      'Return JSON:',
      '{',
      '  "headline": string,',
      '  "marketOutlook": [{ "symbol": "XAUUSD"|"EURUSD"|"GBPUSD"|"USDJPY", "spot": string, "bias": "Bullish"|"Bearish"|"Neutral", "keySupport": string, "keyResistance": string, "summary": string }],',
      '  "personalizedRecommendations": [{ "category": "Execution"|"Risk"|"Psychology"|"FTMO Discipline", "title": string, "advice": string }]',
      '}',
    ].join('\n'),
    jsonMode: true,
  });

  const parsed = extractJsonFromAI<{
    headline?: string;
    marketOutlook?: InsightsDailyBrief['marketOutlook'];
    personalizedRecommendations?: InsightsDailyBrief['personalizedRecommendations'];
  }>(aiBrief.text);

  const now = new Date();
  const brief: InsightsDailyBrief = {
    id: `INS-${now.toISOString().slice(0, 10)}-${now.getTime().toString().slice(-4)}`,
    dateLabel: now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    generatedAt: now.toISOString(),
    headline:
      parsed?.headline ||
      'XAUUSD Structural Accumulation Ahead of High-Impact USD CPI & FOMC Windows',
    marketOutlook:
      Array.isArray(parsed?.marketOutlook) && parsed.marketOutlook.length > 0
        ? parsed.marketOutlook
        : [
            {
              symbol: 'XAUUSD',
              spot: `$${INITIAL_SPOT_MID.toFixed(2)}`,
              bias: xauSuggestion.side === 'BUY' ? 'Bullish' : 'Bearish',
              keySupport: `$${xauSuggestion.stopLoss.toFixed(2)}`,
              keyResistance: `$${xauSuggestion.tp2.toFixed(2)}`,
              summary: xauSuggestion.rationale,
            },
            {
              symbol: 'EURUSD',
              spot: '1.0542',
              bias: eurSuggestion.side === 'BUY' ? 'Bullish' : 'Bearish',
              keySupport: eurSuggestion.stopLoss.toFixed(4),
              keyResistance: eurSuggestion.tp2.toFixed(4),
              summary: eurSuggestion.rationale,
            },
            {
              symbol: 'GBPUSD',
              spot: '1.2748',
              bias: 'Neutral',
              keySupport: '1.2685',
              keyResistance: '1.2820',
              summary: 'Consolidating near mid-range liquidity pending US CPI data.',
            },
            {
              symbol: 'USDJPY',
              spot: '151.84',
              bias: 'Bearish',
              keySupport: '150.40',
              keyResistance: '152.90',
              summary: 'Yield sensitivity creates downside pullback risk on softer US prints.',
            },
          ],
    keyLevelsToWatch: [
      {
        symbol: 'XAUUSD',
        level: `$${xauSuggestion.tp2.toFixed(2)}`,
        note: 'Primary institutional take-profit & buy-side liquidity target',
      },
      {
        symbol: 'XAUUSD',
        level: `$${xauSuggestion.stopLoss.toFixed(2)}`,
        note: 'Structural swing invalidation & demand defense',
      },
      {
        symbol: 'EURUSD',
        level: eurSuggestion.tp1.toFixed(4),
        note: 'Intraday fair value gap fill objective',
      },
    ],
    upcomingNews: newsAnalyses,
    opportunities: [xauSuggestion, eurSuggestion],
    personalizedRecommendations:
      Array.isArray(parsed?.personalizedRecommendations) &&
      parsed.personalizedRecommendations.length > 0
        ? parsed.personalizedRecommendations
        : [
            {
              category: 'Risk',
              title: `Manage ${totalOpenLots.toFixed(2)} Open Lots Into CPI`,
              advice:
                totalOpenLots > 2
                  ? 'Consider securing partials or tightening stops to breakeven ahead of 13:30 UTC volatility.'
                  : 'Current lot exposure leaves ample FTMO daily drawdown cushion for A+ NY setups.',
            },
            {
              category: 'Execution',
              title: `Capitalize on ${recentWinRate}% Recent Win Rate`,
              advice:
                'Maintain selective patience for 1H FVG + BOS confirmation rather than chasing mid-range candles.',
            },
          ],
    provider: aiBrief.provider,
    model: aiBrief.model,
  };

  const archive = readInsightsArchive();
  saveInsightsArchive([brief, ...archive]);
  return brief;
}
