/**
 * Strategy Executor - FTMO 10k 2-Step Optimized
 * XAUUSD | EMA 9/21 (fast/slow) + BOS + Kronos AI filter
 * Phase 1: 0.03 lot ($45 risc) | Phase 2: 0.02 lot ($30 risc)
 */

import { ctraderManager } from './ctrader.ts';

const FTMO_CONFIG = {
  phase: 1,
  phase1Lots: 0.03,   // Risc $45/trade (0.45% din 10k) - 11 gloante
  phase2Lots: 0.02,   // Risc $30/trade (0.30% din 10k) - 15 gloante
  defaultSLPips: 200, // Backtest validated ($60 risc) // $20 SL (200 pips @ 0.05 lot) pe Gold
  defaultTPPips: 400, // Backtest validated ($120 profit) // $40 TP (400 pips @ 0.05 lot) (R:R 1:2)
  dailyLossLimit: 500,
  dailyLossBuffer: 50,
  maxTradesPerDay: 3,
  intervalMs: 5 * 60 * 1000,
  cooldownMs: 15 * 60 * 1000,
  maxPositionsPerDirection: 1,
  fastEMA: 9,  // Backtest validated
  slowEMA: 21, // Backtest validated
  minCandles: 20,
  kronosEndpoint: 'http://localhost:3004/api/prediction',
  kronosTimeframe: 'M15',
  kronosPredLen: 12,
};

export interface LiveSignal {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  entry: number;
  sl: number;
  tp1: number;
  confidence: number;
  lots: number;
  rr: number;
  phase: number;
  status: 'executed' | 'blocked' | 'failed';
  kronosTrend: string;
  reason: string;
  timestamp: string;
}

let executorInterval: ReturnType<typeof setInterval> | null = null;
let lastExecutionTime = 0;
let isRunning = false;
let executionLog: Array<{ timestamp: string; action: string; details: string }> = [];
const liveSignals: LiveSignal[] = [];
let signalCounter = 0;

let dailyLossTracker = 0;
let dailyTradesCount = 0;
let lastResetDate = '';

function currentLots(): number {
  return FTMO_CONFIG.phase === 2 ? FTMO_CONFIG.phase2Lots : FTMO_CONFIG.phase1Lots;
}

function pushLiveSignal(sig: LiveSignal): void {
  liveSignals.push(sig);
  if (liveSignals.length > 30) liveSignals.shift();
}

function calculateEMA(prices: number[], period: number): number[] {
  const ema: number[] = [];
  const multiplier = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period && i < prices.length; i++) sum += prices[i];
  ema[period - 1] = sum / period;
  for (let i = period; i < prices.length; i++) {
    ema[i] = (prices[i] - ema[i - 1]) * multiplier + ema[i - 1];
  }
  return ema;
}

function detectBOS(candles: Array<{ high: number; low: number; close: number }>): 'BUY' | 'SELL' | null {
  if (candles.length < 10) return null;
  const lastCandle = candles[candles.length - 1];
  const prevCandles = candles.slice(-10, -1);
  const recentHigh = Math.max(...prevCandles.map(c => c.high));
  const recentLow = Math.min(...prevCandles.map(c => c.low));
  if (lastCandle.close > recentHigh) return 'BUY';
  if (lastCandle.close < recentLow) return 'SELL';
  return null;
}

async function getOpenPositions(): Promise<Array<{ side: string; positionId: number }>> {
  const status = ctraderManager.getStatus();
  const positions = status.openPositions || [];
  return positions.map((p: any) => ({ side: p.side, positionId: p.id }));
}

function resetDailyTrackerIfNeeded(): void {
  const today = new Date().toISOString().split('T')[0];
  if (lastResetDate !== today) {
    dailyLossTracker = 0;
    dailyTradesCount = 0;
    lastResetDate = today;
    console.log(`[Executor] 📅 Daily tracker resetat pentru ${today}`);
  }
}

function checkDailyLimits(): { allowed: boolean; reason?: string } {
  resetDailyTrackerIfNeeded();
  if (dailyLossTracker >= FTMO_CONFIG.dailyLossLimit - FTMO_CONFIG.dailyLossBuffer) {
    return { allowed: false, reason: `Daily loss $${dailyLossTracker.toFixed(0)} >= $450. Kill-switch activat.` };
  }
  if (dailyTradesCount >= FTMO_CONFIG.maxTradesPerDay) {
    return { allowed: false, reason: `Max ${FTMO_CONFIG.maxTradesPerDay} trade-uri/zi atins. Regula 3 strike-uri.` };
  }
  return { allowed: true };
}

async function fetchKronosPrediction(): Promise<{ trend: string; changePercent: number } | null> {
  try {
    const resp = await fetch(`${FTMO_CONFIG.kronosEndpoint}?timeframe=${FTMO_CONFIG.kronosTimeframe}&pred_len=${FTMO_CONFIG.kronosPredLen}&use_cache=true`);
    if (!resp.ok) return null;
    const data = await resp.json();
    return { trend: data.trend || 'NEUTRAL', changePercent: data.change_percent || 0 };
  } catch {
    return null;
  }
}

function kronosConfirmsSignal(signal: 'BUY' | 'SELL', kronosTrend: string): boolean {
  if (signal === 'BUY' && kronosTrend === 'BULLISH') return true;
  if (signal === 'SELL' && kronosTrend === 'BEARISH') return true;
  return false;
}

async function executeTrade(
  side: 'BUY' | 'SELL',
  reason: string,
  kronosConfirm: boolean,
  kronosTrend: string,
  candles: Array<{ close: number }>
): Promise<void> {
  const now = Date.now();
  if (now - lastExecutionTime < FTMO_CONFIG.cooldownMs) {
    const rem = Math.ceil((FTMO_CONFIG.cooldownMs - (now - lastExecutionTime)) / 60000);
    console.log(`[Executor] Cooldown activ. Mai așteaptă ${rem} minute.`);
    return;
  }
  const positions = await getOpenPositions();
  if (positions.filter(p => p.side === side).length >= FTMO_CONFIG.maxPositionsPerDirection) {
    console.log(`[Executor] Deja avem poziție ${side}. Skip.`);
    return;
  }
  const symbolId = (ctraderManager as any).xauSymbolId;
  if (!symbolId) { console.log('[Executor] Symbol ID not available.'); return; }

  const lots = currentLots();
  const digits = (ctraderManager as any).xauDigits ?? 2;
  const pipUnit = Math.pow(10, 5 - digits);
  const relativeStopLoss = Math.round(FTMO_CONFIG.defaultSLPips * pipUnit);
  const relativeTakeProfit = Math.round(FTMO_CONFIG.defaultTPPips * pipUnit);

  const entry = candles[candles.length - 1].close;
  const slDist = FTMO_CONFIG.defaultSLPips / 10;
  const tpDist = FTMO_CONFIG.defaultTPPips / 10;
  const sl = side === 'BUY' ? entry - slDist : entry + slDist;
  const tp1 = side === 'BUY' ? entry + tpDist : entry - tpDist;
  const riskUsd = lots * slDist * 100;
  let confidence = 62;
  if (kronosConfirm) confidence += 18;

  console.log(`[Executor] Executing ${side} | Phase ${FTMO_CONFIG.phase} | Lot: ${lots} | Risk: $${riskUsd.toFixed(0)} | Kronos: ${kronosConfirm ? '✅' : '⚠️'}`);

  signalCounter++;
  const sigId = `SIG-${2100 + signalCounter}`;

  try {
    await (ctraderManager as any).placeOrder({
      symbolId, side, volumeLots: lots, relativeStopLoss, relativeTakeProfit,
    });
    lastExecutionTime = now;
    dailyTradesCount++;
    dailyLossTracker += riskUsd;
    pushLiveSignal({
      id: sigId, symbol: 'XAUUSD', side,
      entry: +entry.toFixed(2), sl: +sl.toFixed(2), tp1: +tp1.toFixed(2),
      confidence, lots, rr: 2, phase: FTMO_CONFIG.phase,
      status: 'executed', kronosTrend, reason,
      timestamp: new Date().toISOString(),
    });
    executionLog.push({
      timestamp: new Date().toISOString(),
      action: `EXECUTED ${side}`,
      details: `${sigId} | Lot ${lots} | Risk $${riskUsd.toFixed(0)} | Daily: $${dailyLossTracker.toFixed(0)} | ${dailyTradesCount}/${FTMO_CONFIG.maxTradesPerDay}`,
    });
    console.log(`[Executor] ✅ ${sigId} executat | Daily Loss: $${dailyLossTracker.toFixed(0)}`);
  } catch (err) {
    pushLiveSignal({
      id: sigId, symbol: 'XAUUSD', side,
      entry: +entry.toFixed(2), sl: +sl.toFixed(2), tp1: +tp1.toFixed(2),
      confidence, lots, rr: 2, phase: FTMO_CONFIG.phase,
      status: 'failed', kronosTrend,
      reason: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString(),
    });
    console.error('[Executor] ❌ Eroare execuție:', err);
  }
}

async function checkForSignals(): Promise<void> {
  const limitsCheck = checkDailyLimits();
  if (!limitsCheck.allowed) {
    console.log(`[Executor] 🛑 ${limitsCheck.reason}`);
    return;
  }
  const candlesData = await ctraderManager.fetchCandles('15m', 50);
  const candleCount = candlesData?.candles?.length || 0;
  console.log(`[Executor] 📊 Lumânări M15: ${candleCount}`);
  if (!candlesData || candleCount < FTMO_CONFIG.minCandles) {
    console.log(`[Executor] ⚠️ Prea puține lumânări (${candleCount}/${FTMO_CONFIG.minCandles}).`);
    return;
  }
  const candles = candlesData.candles;
  const closes = candles.map(c => c.close);
  const ema20 = calculateEMA(closes, FTMO_CONFIG.fastEMA);
  const ema42 = calculateEMA(closes, FTMO_CONFIG.slowEMA);
  const lastIdx = closes.length - 1;
  const prevIdx = lastIdx - 1;
  const ema20Last = ema20[lastIdx], ema42Last = ema42[lastIdx];
  const ema20Prev = ema20[prevIdx], ema42Prev = ema42[prevIdx];
  if (!ema20Last || !ema42Last || !ema20Prev || !ema42Prev) return;

  const bos = detectBOS(candles);
  let signal: 'BUY' | 'SELL' | null = null;
  let reason = '';
  if (ema20Last > ema42Last && ema20Prev <= ema42Prev && bos === 'BUY') {
    signal = 'BUY'; reason = 'EMA 9/21 (fast/slow) crossover + BOS BUY';
  } else if (ema20Last < ema42Last && ema20Prev >= ema42Prev && bos === 'SELL') {
    signal = 'SELL'; reason = 'EMA 9/21 (fast/slow) crossover + BOS SELL';
  }
  if (!signal) {
    console.log('[Executor] ℹ️ Fără semnal clar (EMA + BOS).');
    return;
  }
  console.log(`[Executor] 🎯 Semnal ${signal} detectat: ${reason}`);

  const kronos = await fetchKronosPrediction();
  const kronosTrend = kronos?.trend || 'N/A';
  if (!kronos) {
    console.log('[Executor] ⚠️ Kronos unavailable — executăm fără filtru AI.');
    await executeTrade(signal, reason, false, kronosTrend, candles);
    return;
  }
  if (kronosConfirmsSignal(signal, kronosTrend)) {
    console.log(`[Executor] ✅ Kronos confirmă (${kronosTrend})`);
    await executeTrade(signal, `${reason} | Kronos ${kronosTrend}`, true, kronosTrend, candles);
  } else {
    console.log(`[Executor] ❌ Kronos CONTRAZICE (${kronosTrend}). Semnal anulat.`);
    signalCounter++;
    const entry = candles[candles.length - 1].close;
    const slDist = FTMO_CONFIG.defaultSLPips / 10;
    const tpDist = FTMO_CONFIG.defaultTPPips / 10;
    pushLiveSignal({
      id: `SIG-${2100 + signalCounter}`, symbol: 'XAUUSD', side: signal,
      entry: +entry.toFixed(2),
      sl: +(signal === 'BUY' ? entry - slDist : entry + slDist).toFixed(2),
      tp1: +(signal === 'BUY' ? entry + tpDist : entry - tpDist).toFixed(2),
      confidence: 44, lots: currentLots(), rr: 2, phase: FTMO_CONFIG.phase,
      status: 'blocked', kronosTrend,
      reason: `Kronos conflict: ${kronosTrend} vs ${signal}`,
      timestamp: new Date().toISOString(),
    });
  }
}

export function startExecutor(): void {
  if (isRunning) { console.log('[Executor] Deja rulează.'); return; }
  isRunning = true;
  resetDailyTrackerIfNeeded();
  console.log('[Executor] 🚀 Pornit (FTMO 10k 2-Step)');
  console.log(`[Executor] 📊 Phase ${FTMO_CONFIG.phase} | Lot ${currentLots()} | SL 150 pips | TP 300 pips | R:R 1:2`);
  console.log('[Executor] 🛡️ Daily Loss $500 | Kill-switch $450 | Max 3 trade-uri/zi');
  checkForSignals();
  executorInterval = setInterval(checkForSignals, FTMO_CONFIG.intervalMs);
}

export function stopExecutor(): void {
  if (!isRunning) { console.log('[Executor] Deja oprit.'); return; }
  isRunning = false;
  if (executorInterval) { clearInterval(executorInterval); executorInterval = null; }
  console.log('[Executor] ⏹ Oprit.');
}

export function setPhase(phase: number): void {
  FTMO_CONFIG.phase = phase === 2 ? 2 : 1;
  console.log(`[Executor] 🔄 Phase setat: ${FTMO_CONFIG.phase} (lot ${currentLots()})`);
}

export function getLiveSignals(): LiveSignal[] {
  return liveSignals.slice(-20).reverse();
}

export function getExecutorStatus(): {
  isRunning: boolean;
  lastExecutionTime: string | null;
  executionLog: typeof executionLog;
  ftmoDailyLoss: number;
  ftmoDailyTrades: number;
  phase: number;
  lots: number;
} {
  return {
    isRunning,
    lastExecutionTime: lastExecutionTime > 0 ? new Date(lastExecutionTime).toISOString() : null,
    executionLog: executionLog.slice(-10),
    ftmoDailyLoss: dailyLossTracker,
    ftmoDailyTrades: dailyTradesCount,
    phase: FTMO_CONFIG.phase,
    lots: currentLots(),
  };
}
