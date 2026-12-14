/**
 * Strategy Executor - Auto Trading Bot
 * Detectează semnale SMC BOS + EMA și execută automat pe cTrader
 */

import { ctraderManager } from './ctrader.ts';

// ═══════════════════════════════════════════
// CONFIGURARE EXECUTOR
// ═══════════════════════════════════════════
const EXECUTOR_CONFIG = {
  intervalMs: 5 * 60 * 1000, // 5 minute
  cooldownMs: 15 * 60 * 1000, // 15 minute după execuție
  maxPositionsPerDirection: 1, // One position per direction
  defaultSLPips: 120,
  defaultTPPips: 240,
  defaultVolumeLots: 0.5,
  fastEMA: 20,
  slowEMA: 42,
  minCandles: 30,
};

// ═══════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════
let executorInterval: ReturnType<typeof setInterval> | null = null;
let lastExecutionTime = 0;
let isRunning = false;
let executionLog: Array<{
  timestamp: string;
  action: string;
  details: string;
}> = [];

// ═══════════════════════════════════════════
// FUNCȚII AUXILIARE
// ═══════════════════════════════════════════

function calculateEMA(prices: number[], period: number): number[] {
  const ema: number[] = [];
  const multiplier = 2 / (period + 1);
  
  // Primul EMA = SMA
  let sum = 0;
  for (let i = 0; i < period && i < prices.length; i++) {
    sum += prices[i];
  }
  ema[period - 1] = sum / period;
  
  // Restul EMA-urilor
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
  
  // BOS BUY: prețul sparge swing high
  if (lastCandle.close > recentHigh) {
    return 'BUY';
  }
  
  // BOS SELL: prețul sparge swing low
  if (lastCandle.close < recentLow) {
    return 'SELL';
  }
  
  return null;
}

async function getOpenPositions(): Promise<Array<{ side: string; positionId: number }>> {
  const status = ctraderManager.getStatus();
  const positions = status.openPositions || [];
  return positions.map((p: any) => ({
    side: p.side,
    positionId: p.id,
  }));
}

async function executeTrade(side: 'BUY' | 'SELL', reason: string): Promise<void> {
  const now = Date.now();
  
  // Verifică cooldown
  if (now - lastExecutionTime < EXECUTOR_CONFIG.cooldownMs) {
    const cooldownRemaining = Math.ceil((EXECUTOR_CONFIG.cooldownMs - (now - lastExecutionTime)) / 60000);
    console.log(`[Executor] Cooldown activ. Mai așteaptă ${cooldownRemaining} minute.`);
    return;
  }
  
  // Verifică one-position-per-direction
  const positions = await getOpenPositions();
  const existingPositions = positions.filter(p => p.side === side);
  if (existingPositions.length >= EXECUTOR_CONFIG.maxPositionsPerDirection) {
    console.log(`[Executor] Deja avem ${existingPositions.length} poziții ${side}. Skip.`);
    return;
  }
  
  // Obține symbolId
  const symbolId = (ctraderManager as any).xauSymbolId;
  if (!symbolId) {
    console.log('[Executor] Symbol ID not available.');
    return;
  }
  
  // Calculează relativeStopLoss și relativeTakeProfit
  const digits = (ctraderManager as any).xauDigits ?? 2;
  const pipUnit = Math.pow(10, 5 - digits);
  const relativeStopLoss = Math.round(EXECUTOR_CONFIG.defaultSLPips * pipUnit);
  const relativeTakeProfit = Math.round(EXECUTOR_CONFIG.defaultTPPips * pipUnit);
  
  console.log(`[Executor] Executing ${side} | SL: ${EXECUTOR_CONFIG.defaultSLPips} pips | TP: ${EXECUTOR_CONFIG.defaultTPPips} pips | Reason: ${reason}`);
  
  try {
    await (ctraderManager as any).placeOrder({
      symbolId,
      side,
      volumeLots: EXECUTOR_CONFIG.defaultVolumeLots,
      relativeStopLoss,
      relativeTakeProfit,
    });
    
    lastExecutionTime = now;
    executionLog.push({
      timestamp: new Date().toISOString(),
      action: `EXECUTED ${side}`,
      details: reason,
    });
    
    console.log(`[Executor] ✅ Trade executat: ${side}`);
  } catch (err) {
    console.error('[Executor] ❌ Eroare execuție:', err);
    executionLog.push({
      timestamp: new Date().toISOString(),
      action: `FAILED ${side}`,
      details: err instanceof Error ? err.message : String(err),
    });
  }
}

async function checkForSignals(): Promise<void> {
  console.log('[Executor] Verificăm semnale...');
  
  // Obține lumânări 1H
  const candlesData = await ctraderManager.fetchCandles('1H', 50);
  if (!candlesData || candlesData.candles.length < EXECUTOR_CONFIG.minCandles) {
    console.log('[Executor] Nu avem suficiente lumânări.');
    return;
  }
  
  const candles = candlesData.candles;
  const closes = candles.map(c => c.close);
  
  // Calculează EMA
  const ema20 = calculateEMA(closes, EXECUTOR_CONFIG.fastEMA);
  const ema42 = calculateEMA(closes, EXECUTOR_CONFIG.slowEMA);
  
  const lastIdx = closes.length - 1;
  const prevIdx = lastIdx - 1;
  
  // Verifică EMA crossover
  const ema20Last = ema20[lastIdx];
  const ema42Last = ema42[lastIdx];
  const ema20Prev = ema20[prevIdx];
  const ema42Prev = ema42[prevIdx];
  
  if (!ema20Last || !ema42Last || !ema20Prev || !ema42Prev) {
    console.log('[Executor] EMA values not ready.');
    return;
  }
  
  // Detectează BOS
  const bos = detectBOS(candles);
  
  // BUY signal: EMA 20 > EMA 42 + BOS BUY
  if (ema20Last > ema42Last && ema20Prev <= ema42Prev && bos === 'BUY') {
    console.log('[Executor] 🟢 Semnal BUY detectat: EMA crossover + BOS');
    await executeTrade('BUY', 'EMA 20/42 crossover + BOS BUY');
    return;
  }
  
  // SELL signal: EMA 20 < EMA 42 + BOS SELL
  if (ema20Last < ema42Last && ema20Prev >= ema42Prev && bos === 'SELL') {
    console.log('[Executor] 🔴 Semnal SELL detectat: EMA crossover + BOS SELL');
    await executeTrade('SELL', 'EMA 20/42 crossover + BOS SELL');
    return;
  }
  
  console.log('[Executor] ℹ️ Fără semnal clar.');
}

// ═══════════════════════════════════════════
// EXPORTURI PUBLICE
// ═══════════════════════════════════════════

export function startExecutor(): void {
  if (isRunning) {
    console.log('[Executor] Deja rulează.');
    return;
  }
  
  isRunning = true;
  console.log('[Executor] 🚀 Pornit. Verifică semnale la fiecare 5 minute.');
  
  // Verifică imediat
  checkForSignals();
  
  // Apoi la fiecare 5 minute
  executorInterval = setInterval(checkForSignals, EXECUTOR_CONFIG.intervalMs);
}

export function stopExecutor(): void {
  if (!isRunning) {
    console.log('[Executor] Deja oprit.');
    return;
  }
  
  isRunning = false;
  if (executorInterval) {
    clearInterval(executorInterval);
    executorInterval = null;
  }
  console.log('[Executor] ⏹ Oprit.');
}

export function getExecutorStatus(): {
  isRunning: boolean;
  lastExecutionTime: string | null;
  executionLog: typeof executionLog;
} {
  return {
    isRunning,
    lastExecutionTime: lastExecutionTime > 0 ? new Date(lastExecutionTime).toISOString() : null,
    executionLog: executionLog.slice(-10), // Ultimele 10 execuții
  };
}
