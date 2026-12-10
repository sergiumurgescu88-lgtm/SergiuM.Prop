import type {
  CandlePoint,
  EquityCurvePoint,
  MacroEvent,
  NotificationItem,
  OrderBookLevel,
  PendingOrder,
  Position,
  QuoteTick,
  Timeframe,
} from '@/types/trading';

const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
  '1W': 604800,
};

const TIMEFRAME_VOLATILITY: Record<Timeframe, number> = {
  '1m': 0.95,
  '5m': 1.85,
  '15m': 3.1,
  '1H': 5.8,
  '4H': 11.4,
  '1D': 21.5,
  '1W': 42.0,
};

// Deterministic pseudo-random generator for stable initial candles
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const INITIAL_SPOT_MID = 3705.0;
export const BASE_SPREAD = 0.24;

export function createInitialQuote(): QuoteTick {
  const spread = BASE_SPREAD;
  const bid = Number((INITIAL_SPOT_MID - spread / 2).toFixed(2));
  const ask = Number((INITIAL_SPOT_MID + spread / 2).toFixed(2));
  return {
    symbol: 'XAUUSD',
    bid,
    ask,
    mid: INITIAL_SPOT_MID,
    spread,
    change24h: 21.8,
    changePercent24h: 0.59,
    high24h: 3716.4,
    low24h: 3684.2,
    timestamp: Date.now(),
  };
}

export function generateHistoricalCandles(
  timeframe: Timeframe,
  count = 160,
  anchorClose = INITIAL_SPOT_MID
): CandlePoint[] {
  const stepSec = TIMEFRAME_SECONDS[timeframe];
  const volatility = TIMEFRAME_VOLATILITY[timeframe];
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = nowSec - (nowSec % stepSec);

  const candles: CandlePoint[] = [];
  let runningClose = anchorClose;

  // Walk backwards from anchorClose so latest candle finishes cleanly at current spot
  const deltas: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = seededRandom(i + stepSec);
    const wave = Math.sin(i / 9) * volatility * 0.22;
    const change = (r - 0.485) * volatility + wave;
    deltas.push(change);
  }

  // Reconstruct forward from computed start
  const totalDrift = deltas.reduce((acc, d) => acc + d, 0);
  runningClose = anchorClose - totalDrift;

  for (let i = 0; i < count; i++) {
    const time = alignedEnd - (count - 1 - i) * stepSec;
    const open = Number(runningClose.toFixed(2));
    const close = Number((open + deltas[i]).toFixed(2));
    const wickUp = seededRandom(i * 3 + 11) * volatility * 0.55;
    const wickDown = seededRandom(i * 7 + 23) * volatility * 0.55;
    const high = Number((Math.max(open, close) + wickUp).toFixed(2));
    const low = Number((Math.min(open, close) - wickDown).toFixed(2));
    const volume = Math.round(450 + seededRandom(i * 5 + 3) * 2800);

    candles.push({ time, open, high, low, close, volume });
    runningClose = close;
  }

  return candles;
}

export function generateOrderBook(bid: number, ask: number): {
  asks: OrderBookLevel[];
  bids: OrderBookLevel[];
} {
  const asks: OrderBookLevel[] = [];
  const bids: OrderBookLevel[] = [];

  let cumulativeAsk = 0;
  let cumulativeBid = 0;

  for (let i = 0; i < 7; i++) {
    const step = i * 0.15;
    const askSize = Math.round(140 + seededRandom(i + Math.round(ask * 10)) * 560);
    cumulativeAsk += askSize;
    asks.push({
      price: Number((ask + step).toFixed(2)),
      sizeOz: askSize,
      totalOz: cumulativeAsk,
      side: 'ask',
    });

    const bidSize = Math.round(160 + seededRandom(i + 40 + Math.round(bid * 10)) * 580);
    cumulativeBid += bidSize;
    bids.push({
      price: Number((bid - step).toFixed(2)),
      sizeOz: bidSize,
      totalOz: cumulativeBid,
      side: 'bid',
    });
  }

  return {
    asks: asks.reverse(),
    bids,
  };
}

export const INITIAL_POSITIONS: Position[] = [
  {
    id: 'POS-90418',
    symbol: 'XAUUSD',
    side: 'BUY',
    volumeLots: 1.5,
    entryPrice: 3695.8,
    currentPrice: INITIAL_SPOT_MID,
    stopLoss: 3684.0,
    takeProfit: 3724.5,
    swap: -12.4,
    commission: -10.5,
    openedAt: '2026-12-10T07:15:00Z',
    status: 'OPEN',
  },
  {
    id: 'POS-90424',
    symbol: 'XAUUSD',
    side: 'BUY',
    volumeLots: 0.75,
    entryPrice: 3701.2,
    currentPrice: INITIAL_SPOT_MID,
    stopLoss: 3692.0,
    takeProfit: 3718.0,
    swap: 0,
    commission: -5.25,
    openedAt: '2026-12-10T09:42:00Z',
    status: 'OPEN',
  },
  {
    id: 'POS-90429',
    symbol: 'XAUUSD',
    side: 'SELL',
    volumeLots: 0.5,
    entryPrice: 3707.6,
    currentPrice: INITIAL_SPOT_MID,
    stopLoss: 3716.0,
    takeProfit: 3691.5,
    swap: 0,
    commission: -3.5,
    openedAt: '2026-12-10T10:55:00Z',
    status: 'OPEN',
  },
];

export const INITIAL_PENDING_ORDERS: PendingOrder[] = [
  {
    id: 'ORD-31102',
    symbol: 'XAUUSD',
    side: 'BUY',
    type: 'LIMIT',
    volumeLots: 1.0,
    triggerPrice: 3689.0,
    stopLoss: 3678.0,
    takeProfit: 3716.0,
    createdAt: '2026-12-10T08:10:00Z',
  },
  {
    id: 'ORD-31109',
    symbol: 'XAUUSD',
    side: 'SELL',
    type: 'STOP',
    volumeLots: 0.8,
    triggerPrice: 3681.0,
    stopLoss: 3691.0,
    takeProfit: 3660.0,
    createdAt: '2026-12-10T09:05:00Z',
  },
];

export const INITIAL_TRADE_HISTORY: Position[] = [
  {
    id: 'HIS-88912',
    symbol: 'XAUUSD',
    side: 'BUY',
    volumeLots: 1.2,
    entryPrice: 3668.4,
    currentPrice: 3684.9,
    stopLoss: 3660.0,
    takeProfit: 3684.9,
    swap: -6.2,
    commission: -8.4,
    openedAt: '2026-12-09T13:20:00Z',
    closedAt: '2026-12-09T18:45:00Z',
    status: 'CLOSED',
    realizedPnl: 1965.4,
  },
  {
    id: 'HIS-88904',
    symbol: 'XAUUSD',
    side: 'SELL',
    volumeLots: 0.8,
    entryPrice: 3681.6,
    currentPrice: 3686.1,
    stopLoss: 3686.1,
    takeProfit: 3667.0,
    swap: 0,
    commission: -5.6,
    openedAt: '2026-12-09T09:10:00Z',
    closedAt: '2026-12-09T11:02:00Z',
    status: 'CLOSED',
    realizedPnl: -365.6,
  },
  {
    id: 'HIS-88887',
    symbol: 'XAUUSD',
    side: 'BUY',
    volumeLots: 1.5,
    entryPrice: 3654.0,
    currentPrice: 3670.5,
    stopLoss: 3645.0,
    takeProfit: 3671.0,
    swap: -9.8,
    commission: -10.5,
    openedAt: '2026-12-08T14:30:00Z',
    closedAt: '2026-12-09T06:15:00Z',
    status: 'CLOSED',
    realizedPnl: 2454.7,
  },
  {
    id: 'HIS-88861',
    symbol: 'XAUUSD',
    side: 'SELL',
    volumeLots: 1.0,
    entryPrice: 3675.4,
    currentPrice: 3664.2,
    stopLoss: 3683.0,
    takeProfit: 3664.0,
    swap: 3.2,
    commission: -7.0,
    openedAt: '2026-12-07T15:00:00Z',
    closedAt: '2026-12-08T08:40:00Z',
    status: 'CLOSED',
    realizedPnl: 1116.2,
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Limit Fill Confirmed',
    detail: 'BUY 0.75 lots XAUUSD filled at $3,701.20',
    category: 'execution',
    timestamp: '09:42 UTC',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Price Level Reached',
    detail: 'XAUUSD crossed above $3,704.50 intraday resistance',
    category: 'price-alert',
    timestamp: '10:18 UTC',
    read: false,
  },
  {
    id: 'notif-3',
    title: 'US CPI Release Ahead',
    detail: 'High-impact USD volatility window opens at 13:30 UTC',
    category: 'macro',
    timestamp: '11:00 UTC',
    read: true,
  },
];

export const MACRO_EVENTS: MacroEvent[] = [
  {
    id: 'mac-1',
    time: '13:30 UTC',
    currency: 'USD',
    title: 'Core CPI (MoM)',
    impact: 'High',
    forecast: '0.3%',
    previous: '0.3%',
    goldBias: 'Bullish',
  },
  {
    id: 'mac-2',
    time: '13:30 UTC',
    currency: 'USD',
    title: 'Initial Jobless Claims',
    impact: 'Medium',
    forecast: '220K',
    previous: '217K',
    goldBias: 'Neutral',
  },
  {
    id: 'mac-3',
    time: '15:00 UTC',
    currency: 'USD',
    title: 'Treasury 10Y Real Yield Auction',
    impact: 'Medium',
    forecast: '1.98%',
    previous: '2.04%',
    goldBias: 'Bullish',
  },
  {
    id: 'mac-4',
    time: '19:00 UTC',
    currency: 'USD',
    title: 'FOMC Rate Decision & Statement',
    impact: 'High',
    forecast: '4.50%',
    previous: '4.75%',
    goldBias: 'Bullish',
  },
  {
    id: 'mac-5',
    time: '19:30 UTC',
    currency: 'USD',
    title: 'Federal Reserve Press Conference',
    impact: 'High',
    forecast: '—',
    previous: '—',
    goldBias: 'Neutral',
  },
  {
    id: 'mac-6',
    time: '01:30 UTC',
    currency: 'CNY',
    title: 'PBoC Monthly Gold Reserve Disclosure',
    impact: 'Low',
    forecast: '72.9M oz',
    previous: '72.8M oz',
    goldBias: 'Bullish',
  },
];

export const EQUITY_CURVE_DATA: EquityCurvePoint[] = [
  { date: 'Nov 28', equity: 112400, benchmark: 112000, dailyPnl: 840 },
  { date: 'Nov 29', equity: 113850, benchmark: 112600, dailyPnl: 1450 },
  { date: 'Dec 02', equity: 113210, benchmark: 112950, dailyPnl: -640 },
  { date: 'Dec 03', equity: 115490, benchmark: 113400, dailyPnl: 2280 },
  { date: 'Dec 04', equity: 116920, benchmark: 114100, dailyPnl: 1430 },
  { date: 'Dec 05', equity: 116410, benchmark: 114600, dailyPnl: -510 },
  { date: 'Dec 06', equity: 119120, benchmark: 115300, dailyPnl: 2710 },
  { date: 'Dec 09', equity: 123080, benchmark: 116200, dailyPnl: 3960 },
  { date: 'Dec 10', equity: 124850, benchmark: 116900, dailyPnl: 1770 },
];
