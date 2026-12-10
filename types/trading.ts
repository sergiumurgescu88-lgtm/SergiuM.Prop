export type Timeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D' | '1W';

export type OrderSide = 'BUY' | 'SELL';

export type OrderType = 'MARKET' | 'LIMIT' | 'STOP';

export type PositionStatus = 'OPEN' | 'CLOSED';

export type NavRoute =
  | 'overview'
  | 'terminal'
  | 'signals'
  | 'copy-trading'
  | 'trader-profile'
  | 'copy-trades'
  | 'apply-trader'
  | 'trader-dashboard'
  | 'positions'
  | 'analytics'
  | 'analysis'
  | 'risk-analysis'
  | 'backtest'
  | 'insights'
  | 'calendar'
  | 'livestream'
  | 'livestream-schedule'
  | 'chat'
  | 'settings'
  | 'pricing'
  | 'subscription'
  | 'checkout'
  | 'billing'
  | 'affiliate'
  | 'courses'
  | 'merch'
  | 'indicators'
  | 'docs'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'admin';

export type AccountTier = 'Standard' | 'Institutional';

export interface CandlePoint {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface QuoteTick {
  symbol: 'XAUUSD';
  bid: number;
  ask: number;
  mid: number;
  spread: number;
  change24h: number;
  changePercent24h: number;
  high24h: number;
  low24h: number;
  timestamp: number;
}

export interface Position {
  id: string;
  symbol: 'XAUUSD';
  side: OrderSide;
  volumeLots: number;
  entryPrice: number;
  currentPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  swap: number;
  commission: number;
  openedAt: string;
  status: PositionStatus;
  realizedPnl?: number;
  closedAt?: string;
}

export interface PendingOrder {
  id: string;
  symbol: 'XAUUSD';
  side: OrderSide;
  type: Exclude<OrderType, 'MARKET'>;
  volumeLots: number;
  triggerPrice: number;
  stopLoss?: number;
  takeProfit?: number;
  createdAt: string;
}

export interface AccountSummary {
  balance: number;
  equity: number;
  unrealizedPnl: number;
  marginUsed: number;
  freeMargin: number;
  marginLevel: number;
  leverage: number;
  currency: 'USD';
  tier: AccountTier;
  status: 'Active' | 'Margin Watch';
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  category: 'execution' | 'price-alert' | 'macro';
  timestamp: string;
  read: boolean;
}

export interface MacroEvent {
  id: string;
  time: string;
  currency: string;
  title: string;
  impact: 'High' | 'Medium' | 'Low';
  forecast: string;
  previous: string;
  actual?: string;
  goldBias: 'Bullish' | 'Bearish' | 'Neutral';
}

export interface OrderBookLevel {
  price: number;
  sizeOz: number;
  totalOz: number;
  side: 'bid' | 'ask';
}

export interface EquityCurvePoint {
  date: string;
  equity: number;
  benchmark: number;
  dailyPnl: number;
}

export interface TraderSettings {
  defaultLots: number;
  maxRiskPercent: number;
  confirmOrders: boolean;
  soundAlerts: boolean;
  wsUrl: string;
  apiUrl: string;
}

export interface OrderSubmitPayload {
  side: OrderSide;
  type: OrderType;
  volumeLots: number;
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}
