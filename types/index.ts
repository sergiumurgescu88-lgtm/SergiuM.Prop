/**
 * @fileoverview Comprehensive TypeScript types and interfaces for the XAUUSD FTMO Trading Dashboard.
 * Covers market data feeds, order execution, trading signals, FTMO challenge & funded account rules,
 * user authentication, AI assistant chat, live streaming, and standardized API envelopes.
 */

/* ============================================================================
 * 1. Market Data Types
 * ============================================================================ */

/**
 * Supported chart timeframes for XAUUSD historical and live candlestick data.
 */
export type MarketTimeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d' | '1w';

/**
 * OHLCV candlestick bar representing price and volume activity over a single interval.
 */
export interface Candle {
  /** Opening price of the interval (USD per troy ounce). */
  open: number;
  /** Highest price traded during the interval. */
  high: number;
  /** Lowest price traded during the interval. */
  low: number;
  /** Closing price of the interval. */
  close: number;
  /** Aggregated trading volume during the interval. */
  volume: number;
  /** Unix epoch timestamp (milliseconds or seconds depending on feed adapter). */
  timestamp: number;
}

/**
 * Single price level entry in a Level 2 order book.
 */
export interface OrderBookLevel {
  /** Limit price at this book level. */
  price: number;
  /** Aggregated quantity available at this price level. */
  quantity: number;
}

/**
 * Aggregated Level 2 order book snapshot for an instrument.
 */
export interface OrderBook {
  /** Trading symbol (e.g., "XAUUSD"). */
  symbol?: string;
  /** Bid levels sorted from highest to lowest price. */
  bids: OrderBookLevel[];
  /** Ask levels sorted from lowest to highest price. */
  asks: OrderBookLevel[];
  /** Timestamp of the order book snapshot (Unix ms). */
  timestamp?: number;
}

/**
 * Real-time 24-hour market summary and top-of-book quote for an instrument.
 */
export interface Ticker {
  /** Trading symbol (e.g., "XAUUSD"). */
  symbol?: string;
  /** Most recent traded or mid-market price. */
  lastPrice: number;
  /** Current best bid price. */
  bid: number;
  /** Current best ask price. */
  ask: number;
  /** Highest price over the rolling 24-hour window. */
  high24h: number;
  /** Lowest price over the rolling 24-hour window. */
  low24h: number;
  /** Total traded volume over the rolling 24-hour window. */
  volume24h: number;
  /** Percentage price change over the rolling 24-hour window. */
  changePercent: number;
  /** Timestamp of the ticker update (Unix ms). */
  timestamp?: number;
}

/**
 * Individual executed market trade tick from the time-and-sales tape.
 */
export interface Trade {
  /** Unique trade execution identifier. */
  id: string;
  /** Execution price in quote currency. */
  price: number;
  /** Executed trade size/quantity. */
  quantity: number;
  /** Aggressor trade direction. */
  side: 'buy' | 'sell';
  /** Execution timestamp (Unix ms). */
  timestamp: number;
}

/* ============================================================================
 * 2. Trading Types
 * ============================================================================ */

/**
 * Trade direction for positions and orders.
 */
export type TradeSide = 'buy' | 'sell';

/**
 * Supported order execution types.
 */
export type OrderType = 'market' | 'limit' | 'stop';

/**
 * Lifecycle statuses for submitted trading orders.
 */
export type OrderStatus = 'pending' | 'filled' | 'cancelled';

/**
 * Origin of a trading signal.
 */
export type SignalSource = 'AI' | 'manual';

/**
 * Active open position held in the trading account.
 */
export interface Position {
  /** Unique position identifier. */
  id: string;
  /** Instrument symbol (e.g., "XAUUSD"). */
  symbol: string;
  /** Position direction ("buy" for long, "sell" for short). */
  side: TradeSide;
  /** Weighted average entry price. */
  entryPrice: number;
  /** Current mark-to-market price. */
  currentPrice: number;
  /** Position size in lots or contract units. */
  quantity: number;
  /** Effective account leverage applied to the position. */
  leverage: number;
  /** Current unrealized profit or loss in account currency. */
  pnl: number;
  /** Unrealized profit or loss expressed as a percentage of margin or entry value. */
  pnlPercent: number;
  /** Optional protective stop-loss price level. */
  stopLoss?: number;
  /** Optional take-profit target price level. */
  takeProfit?: number;
  /** Timestamp or ISO-8601 date string when the position was opened. */
  openedAt: number | string;
}

/**
 * Submitted market, limit, or stop order record.
 */
export interface Order {
  /** Unique order identifier. */
  id: string;
  /** Instrument symbol (e.g., "XAUUSD"). */
  symbol: string;
  /** Order execution type. */
  type: OrderType;
  /** Order direction. */
  side: TradeSide;
  /** Limit/stop trigger price or executed fill price. */
  price: number;
  /** Requested order size/quantity. */
  quantity: number;
  /** Current lifecycle status of the order. */
  status: OrderStatus;
  /** Timestamp or ISO-8601 date string when the order was created. */
  createdAt: number | string;
  /** Timestamp or ISO-8601 date string when the order was filled, if applicable. */
  filledAt?: number | string;
}

/**
 * Actionable trade signal with multi-target take-profit levels and confidence scoring.
 */
export interface Signal {
  /** Unique signal identifier. */
  id: string;
  /** Target instrument symbol (e.g., "XAUUSD"). */
  symbol: string;
  /** Directional bias of the signal. */
  direction: TradeSide;
  /** Recommended entry price. */
  entryPrice: number;
  /** Invalidating stop-loss price level. */
  stopLoss: number;
  /** First take-profit target (conservative). */
  takeProfit1: number;
  /** Second take-profit target (primary). */
  takeProfit2: number;
  /** Third take-profit target (extended runner). */
  takeProfit3: number;
  /** Model or analyst confidence score (0 to 100). */
  confidence: number;
  /** Timestamp or ISO-8601 date string when the signal was issued. */
  timestamp: number | string;
  /** Originator of the signal ("AI" or "manual"). */
  source: SignalSource;
}

/* ============================================================================
 * 3. FTMO Account Types
 * ============================================================================ */

/**
 * FTMO evaluation or funded account phase status.
 */
export type FTMOAccountStatus = 'active' | 'challenge' | 'verification' | 'funded';

/**
 * Live state and objective tracking for an FTMO trading account.
 */
export interface FTMOAccount {
  /** Unique FTMO account login or internal identifier. */
  id: string;
  /** Closed account balance in USD. */
  balance: number;
  /** Real-time account equity including floating PnL. */
  equity: number;
  /** Margin currently allocated to open positions. */
  margin: number;
  /** Available margin remaining for new positions. */
  freeMargin: number;
  /** Margin level percentage ((equity / margin) * 100). */
  marginLevel: number;
  /** Realized + floating profit or loss for the current trading day. */
  dailyPnL: number;
  /** Cumulative realized + floating profit or loss since account inception. */
  overallPnL: number;
  /** Maximum permitted daily loss threshold in USD before rule breach. */
  dailyLossLimit: number;
  /** Maximum permitted total drawdown threshold in USD before rule breach. */
  maxLossLimit: number;
  /** Target net profit in USD required to pass the current phase. */
  profitTarget: number;
  /** Number of distinct days with at least one executed trade. */
  tradingDays: number;
  /** Current account phase or standing. */
  status: FTMOAccountStatus;
}

/**
 * Standard FTMO challenge, verification, and funded account rule parameters.
 */
export interface FTMORules {
  /** Maximum permitted daily loss percentage (default: 5%). */
  maxDailyLoss: 5 | number;
  /** Maximum permitted overall loss percentage (default: 10%). */
  maxOverallLoss: 10 | number;
  /** Phase 1 Challenge profit target percentage (default: 10%). */
  profitTargetPhase1: 10 | number;
  /** Phase 2 Verification profit target percentage (default: 5%). */
  profitTargetPhase2: 5 | number;
  /** Minimum required trading days per evaluation phase (default: 4). */
  minTradingDays: 4 | number;
  /** Standard account maximum leverage ratio (default: 1:30). */
  leverage: 30 | number;
}

/**
 * Default FTMO evaluation rule constants matching standard program parameters.
 */
export const DEFAULT_FTMO_RULES: FTMORules = {
  maxDailyLoss: 5,
  maxOverallLoss: 10,
  profitTargetPhase1: 10,
  profitTargetPhase2: 5,
  minTradingDays: 4,
  leverage: 30,
};

/**
 * Real-time risk telemetry and drawdown diagnostics for an FTMO account.
 */
export interface RiskMetrics {
  /** Current total drawdown percentage from initial balance or high-water mark. */
  currentDrawdown: number;
  /** Intraday drawdown percentage relative to start-of-day equity/balance. */
  dailyDrawdown: number;
  /** Composite numerical risk score (0 = minimal risk, 100 = critical exposure). */
  riskScore: number;
  /** Number of trades executed during the current UTC trading day. */
  tradesToday: number;
  /** Count of consecutive losing trades in the current streak. */
  consecutiveLosses: number;
}

/* ============================================================================
 * 4. User & Authentication Types
 * ============================================================================ */

/**
 * Application user authorization role.
 */
export type UserRole = 'user' | 'trader' | 'admin';

/**
 * Platform subscription plan tier.
 */
export type SubscriptionTier = 'free' | 'pro' | 'elite';

/**
 * Authenticated trader or administrator profile.
 */
export interface User {
  /** Unique user identifier. */
  id: string;
  /** User email address. */
  email: string;
  /** Full display name. */
  name: string;
  /** Optional profile avatar URL or local asset path. */
  avatar?: string;
  /** Assigned access control role. */
  role: UserRole;
  /** Active subscription plan tier. */
  subscription: SubscriptionTier;
  /** Email verification status. */
  verified?: boolean;
  /** Whether TOTP 2FA is active on this account. */
  totpEnabled?: boolean;
  /** Whether 2FA is mandatory for this user role (trader/admin). */
  mandatory2faRequired?: boolean;
  /** Timestamp or ISO-8601 date string of account registration. */
  createdAt: number | string;
}

/**
 * Active authentication session record.
 */
export interface Session {
  /** Identifier of the authenticated user. */
  userId: string;
  /** Signed session or bearer access token. */
  token: string;
  /** Session expiration timestamp or ISO-8601 date string. */
  expiresAt: number | string;
  /** Client IP address recorded at session issuance. */
  ipAddress: string;
  /** Client browser or device User-Agent string. */
  userAgent: string;
}

/**
 * User configuration for automated signal mirroring and position sizing.
 */
export interface CopyTradeSettings {
  /** Whether incoming qualifying signals should be executed automatically. */
  autoCopy: boolean;
  /** Percentage of account balance risked per copied trade. */
  riskPerTrade: number;
  /** Maximum number of auto-copied trades permitted per trading day. */
  maxDailyTrades: number;
  /** Whitelisted instrument symbols eligible for copy trading (e.g., ["XAUUSD"]). */
  preferredSymbols: string[];
}

/* ============================================================================
 * 5. Chat & AI Types
 * ============================================================================ */

/**
 * Sender category for messages within a trading assistant thread.
 */
export type ChatMessageType = 'user' | 'ai' | 'system';

/**
 * Optional structured metadata attached to a chat message.
 */
export interface ChatMessageMetadata {
  /** Associated trading symbol, if applicable. */
  symbol?: string;
  /** Referenced signal IDs attached to the message. */
  signalIds?: string[];
  /** Model confidence score if generated by AI. */
  confidence?: number;
  /** Additional key-value attributes. */
  [key: string]: unknown;
}

/**
 * Single message entry in a trader-AI conversation.
 */
export interface ChatMessage {
  /** Unique message identifier. */
  id: string;
  /** Identifier of the user who owns the conversation. */
  userId: string;
  /** Textual body of the message. */
  message: string;
  /** Timestamp or ISO-8601 date string when the message was created. */
  timestamp: number | string;
  /** Origin type of the message. */
  type: ChatMessageType;
  /** Optional structured metadata associated with the message. */
  metadata?: ChatMessageMetadata;
}

/**
 * Structured response payload returned by the AI market analysis engine.
 */
export interface AIResponse {
  /** Analytical commentary or answer generated for the trader. */
  message: string;
  /** Calibrated confidence score (0 to 100). */
  confidence: number;
  /** Attribution source identifier (e.g., model or desk strategy name). */
  source: string;
  /** Signals referenced or synthesized within this response. */
  relatedSignals: Signal[];
  /** Timestamp or ISO-8601 date string of generation. */
  timestamp: number | string;
}

/**
 * Persistent conversation thread containing historical chat messages.
 */
export interface ChatSession {
  /** Unique chat session identifier. */
  id: string;
  /** Owning user identifier. */
  userId: string;
  /** Ordered array of messages within the session. */
  messages: ChatMessage[];
  /** Timestamp or ISO-8601 date string when the session started. */
  createdAt: number | string;
  /** Timestamp or ISO-8601 date string of the most recent message. */
  lastActivity: number | string;
}

/* ============================================================================
 * 6. Livestream Types
 * ============================================================================ */

/**
 * Live trading desk broadcast metadata and state.
 */
export interface Stream {
  /** Unique livestream session identifier. */
  id: string;
  /** Broadcast title displayed to viewers. */
  title: string;
  /** Detailed description of the market session or setup focus. */
  description: string;
  /** Whether the stream is currently broadcasting live. */
  isLive: boolean;
  /** Current concurrent viewer count. */
  viewers: number;
  /** Timestamp or ISO-8601 date string when the stream went live. */
  startedAt: number | string;
  /** Whether interactive audience chat is enabled. */
  chatEnabled: boolean;
}

/**
 * Visibility configuration for HUD widgets overlaid on a trading livestream.
 */
export interface StreamOverlay {
  /** Toggle visibility of the live price chart overlay. */
  showChart: boolean;
  /** Toggle visibility of active open positions overlay. */
  showPositions: boolean;
  /** Toggle visibility of session PnL summary overlay. */
  showPnL: boolean;
  /** Toggle visibility of viewer chat feed overlay. */
  showChat: boolean;
}

/* ============================================================================
 * 7. API Response Types
 * ============================================================================ */

/**
 * Standardized API response wrapper for all REST and RPC endpoints.
 * @template T Payload data type returned on success.
 */
export interface ApiResponse<T> {
  /** Indicates whether the request completed without error. */
  success: boolean;
  /** Optional response payload returned when `success` is true. */
  data?: T;
  /** Human-readable error description returned when `success` is false. */
  error?: string;
  /** Server response timestamp in Unix milliseconds. */
  timestamp: number;
}

/**
 * Standardized paginated collection wrapper for list endpoints.
 * @template T Item type contained in the `data` array.
 */
export interface PaginatedResponse<T> {
  /** Array of items for the current page. */
  data: T[];
  /** Total number of matching records across all pages. */
  total: number;
  /** Current 1-based page index. */
  page: number;
  /** Maximum number of items requested per page. */
  limit: number;
  /** Indicates whether additional pages exist beyond the current page. */
  hasMore: boolean;
}
