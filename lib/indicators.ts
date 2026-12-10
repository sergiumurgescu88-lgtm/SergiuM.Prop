import type { CandlePoint } from '@/types/trading';

export interface IndicatorPoint {
  time: number;
  value: number;
}

export interface BollingerOutput {
  upper: IndicatorPoint[];
  middle: IndicatorPoint[];
  lower: IndicatorPoint[];
}

export interface MacdOutput {
  macd: IndicatorPoint[];
  signal: IndicatorPoint[];
  histogram: Array<{ time: number; value: number; color: string }>;
}

export interface VolumeProfileBucket {
  priceLow: number;
  priceHigh: number;
  priceMid: number;
  volume: number;
  buyVolume: number;
  sellVolume: number;
  pctOfMax: number;
}

export interface DistributionStats {
  mean: number;
  median: number;
  mode: number;
  stdDev: number;
  skewness: number;
  kurtosis: number;
}

export function calculateSMA(
  candles: CandlePoint[],
  period: number
): IndicatorPoint[] {
  if (candles.length < period || period <= 0) return [];
  const result: IndicatorPoint[] = [];
  let sum = 0;

  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      result.push({
        time: candles[i].time,
        value: Number((sum / period).toFixed(2)),
      });
    }
  }
  return result;
}

export function calculateEMA(
  candles: CandlePoint[],
  period: number
): IndicatorPoint[] {
  if (candles.length < period || period <= 0) return [];
  const k = 2 / (period + 1);
  const result: IndicatorPoint[] = [];

  let seed = 0;
  for (let i = 0; i < period; i++) {
    seed += candles[i].close;
  }
  let prevEma = seed / period;
  result.push({
    time: candles[period - 1].time,
    value: Number(prevEma.toFixed(2)),
  });

  for (let i = period; i < candles.length; i++) {
    prevEma = candles[i].close * k + prevEma * (1 - k);
    result.push({
      time: candles[i].time,
      value: Number(prevEma.toFixed(2)),
    });
  }
  return result;
}

export function calculateBollingerBands(
  candles: CandlePoint[],
  period = 20,
  multiplier = 2
): BollingerOutput {
  if (candles.length < period) {
    return { upper: [], middle: [], lower: [] };
  }
  const upper: IndicatorPoint[] = [];
  const middle: IndicatorPoint[] = [];
  const lower: IndicatorPoint[] = [];

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    const mean = sum / period;

    let sqDiff = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - mean;
      sqDiff += diff * diff;
    }
    const std = Math.sqrt(sqDiff / period);
    const t = candles[i].time;

    middle.push({ time: t, value: Number(mean.toFixed(2)) });
    upper.push({ time: t, value: Number((mean + multiplier * std).toFixed(2)) });
    lower.push({ time: t, value: Number((mean - multiplier * std).toFixed(2)) });
  }

  return { upper, middle, lower };
}

export function calculateRSI(
  candles: CandlePoint[],
  period = 14
): IndicatorPoint[] {
  if (candles.length <= period) return [];
  const result: IndicatorPoint[] = [];

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const toRsi = (g: number, l: number) => {
    if (l === 0) return 100;
    const rs = g / l;
    return Number((100 - 100 / (1 + rs)).toFixed(2));
  };

  result.push({ time: candles[period].time, value: toRsi(avgGain, avgLoss) });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result.push({ time: candles[i].time, value: toRsi(avgGain, avgLoss) });
  }

  return result;
}

export function calculateMACD(
  candles: CandlePoint[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdOutput {
  const fastEma = calculateEMA(candles, fastPeriod);
  const slowEma = calculateEMA(candles, slowPeriod);
  if (fastEma.length === 0 || slowEma.length === 0) {
    return { macd: [], signal: [], histogram: [] };
  }

  const fastMap = new Map<number, number>();
  fastEma.forEach((p) => fastMap.set(p.time, p.value));

  const macdSeries: IndicatorPoint[] = [];
  for (const slowPt of slowEma) {
    const f = fastMap.get(slowPt.time);
    if (f !== undefined) {
      macdSeries.push({
        time: slowPt.time,
        value: Number((f - slowPt.value).toFixed(3)),
      });
    }
  }

  if (macdSeries.length < signalPeriod) {
    return { macd: macdSeries, signal: [], histogram: [] };
  }

  const k = 2 / (signalPeriod + 1);
  let seed = 0;
  for (let i = 0; i < signalPeriod; i++) seed += macdSeries[i].value;
  let sig = seed / signalPeriod;

  const signal: IndicatorPoint[] = [
    { time: macdSeries[signalPeriod - 1].time, value: Number(sig.toFixed(3)) },
  ];

  for (let i = signalPeriod; i < macdSeries.length; i++) {
    sig = macdSeries[i].value * k + sig * (1 - k);
    signal.push({ time: macdSeries[i].time, value: Number(sig.toFixed(3)) });
  }

  const signalMap = new Map<number, number>();
  signal.forEach((p) => signalMap.set(p.time, p.value));

  const histogram: Array<{ time: number; value: number; color: string }> = [];
  for (const m of macdSeries) {
    const s = signalMap.get(m.time);
    if (s !== undefined) {
      const diff = Number((m.value - s).toFixed(3));
      histogram.push({
        time: m.time,
        value: diff,
        color:
          diff >= 0
            ? 'rgba(16, 185, 129, 0.72)'
            : 'rgba(239, 68, 68, 0.72)',
      });
    }
  }

  return { macd: macdSeries, signal, histogram };
}

export function calculateVolumeProfile(
  candles: CandlePoint[],
  bucketCount = 18
): VolumeProfileBucket[] {
  if (candles.length === 0) return [];
  let minPrice = Infinity;
  let maxPrice = -Infinity;

  for (const c of candles) {
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
  }

  const range = Math.max(0.5, maxPrice - minPrice);
  const step = range / bucketCount;

  const buckets: VolumeProfileBucket[] = Array.from(
    { length: bucketCount },
    (_, idx) => {
      const low = Number((minPrice + idx * step).toFixed(2));
      const high = Number((low + step).toFixed(2));
      return {
        priceLow: low,
        priceHigh: high,
        priceMid: Number(((low + high) / 2).toFixed(2)),
        volume: 0,
        buyVolume: 0,
        sellVolume: 0,
        pctOfMax: 0,
      };
    }
  );

  for (const c of candles) {
    const typical = (c.high + c.low + c.close) / 3;
    const idx = Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor((typical - minPrice) / step))
    );
    buckets[idx].volume += c.volume;
    if (c.close >= c.open) buckets[idx].buyVolume += c.volume;
    else buckets[idx].sellVolume += c.volume;
  }

  const maxVol = Math.max(1, ...buckets.map((b) => b.volume));
  return buckets.map((b) => ({
    ...b,
    pctOfMax: Number(((b.volume / maxVol) * 100).toFixed(1)),
  }));
}

export function calculateDistributionStats(values: number[]): DistributionStats {
  if (values.length === 0) {
    return { mean: 0, median: 0, mode: 0, stdDev: 0, skewness: 0, kurtosis: 0 };
  }
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;

  const sorted = [...values].sort((a, b) => a - b);
  const median =
    n % 2 === 0
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      : sorted[Math.floor(n / 2)];

  // Mode by 0.5% rounded bucket
  const freq = new Map<number, number>();
  let mode = sorted[0];
  let bestCount = 0;
  for (const v of values) {
    const bucket = Math.round(v * 2) / 2;
    const next = (freq.get(bucket) ?? 0) + 1;
    freq.set(bucket, next);
    if (next > bestCount) {
      bestCount = next;
      mode = bucket;
    }
  }

  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  let kurtosis = 0;
  if (stdDev > 0) {
    skewness =
      values.reduce((acc, v) => acc + Math.pow((v - mean) / stdDev, 3), 0) / n;
    kurtosis =
      values.reduce((acc, v) => acc + Math.pow((v - mean) / stdDev, 4), 0) /
        n -
      3;
  }

  return {
    mean: Number(mean.toFixed(2)),
    median: Number(median.toFixed(2)),
    mode: Number(mode.toFixed(2)),
    stdDev: Number(stdDev.toFixed(2)),
    skewness: Number(skewness.toFixed(2)),
    kurtosis: Number(kurtosis.toFixed(2)),
  };
}

export function calculatePearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Number((num / denom).toFixed(2));
}
