import type { SignalDetailInput } from '@/components/modals/SignalDetailModal';

export type ChartType = 'candlestick' | 'line' | 'area';

export type DrawingTool =
  | 'none'
  | 'trendline'
  | 'horizontal'
  | 'fibonacci'
  | 'rectangle';

export interface IndicatorConfig {
  sma20: boolean;
  sma50: boolean;
  sma200: boolean;
  ema20: boolean;
  ema50: boolean;
  ema200: boolean;
  bollinger: boolean;
  rsi: boolean;
  macd: boolean;
  volumeProfile: boolean;
}

export interface ChartSettings {
  upColor: string;
  downColor: string;
  showGrid: boolean;
  showVolume: boolean;
  showMarkers: boolean;
}

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  tool: Exclude<DrawingTool, 'none'>;
  p1: DrawingPoint;
  p2?: DrawingPoint;
  color: string;
}

export interface ChartMarkerItem {
  id: string;
  kind: 'trade-buy' | 'trade-sell' | 'ai-signal' | 'news';
  time: number;
  price: number;
  title: string;
  subtitle: string;
  direction?: 'BUY' | 'SELL';
  stopLoss?: number;
  takeProfit?: number;
  signalPayload?: SignalDetailInput;
}

export const DEFAULT_INDICATORS: IndicatorConfig = {
  sma20: true,
  sma50: false,
  sma200: false,
  ema20: false,
  ema50: false,
  ema200: false,
  bollinger: false,
  rsi: false,
  macd: false,
  volumeProfile: false,
};

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  upColor: '#10B981',
  downColor: '#EF4444',
  showGrid: true,
  showVolume: true,
  showMarkers: true,
};
