export type ChatRole = 'user' | 'ai' | 'system';

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
}

export interface SparklinePoint {
  label: string;
  value: number;
}

export interface ComparisonTable {
  title?: string;
  headers: string[];
  rows: string[][];
}

export interface TradeProposal {
  symbol: string;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT' | 'STOP';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  volumeLots: number;
  riskReward: string;
  rationale: string;
}

export interface CitationSource {
  title: string;
  detail: string;
  kind: 'market' | 'indicator' | 'account' | 'macro';
}

export interface RichAIContent {
  markdown: string;
  confidence: number;
  source: string;
  model: string;
  provider: 'openrouter' | 'openai' | 'gemini';
  citations: CitationSource[];
  sparkline?: {
    title: string;
    symbol: string;
    timeframe: string;
    points: SparklinePoint[];
    changePct: number;
  };
  comparisonTable?: ComparisonTable;
  tradeProposal?: TradeProposal;
  toolsUsed?: string[];
}

export interface ChatEntry {
  id: string;
  conversationId: string;
  userId: string;
  role: ChatRole;
  content: string;
  timestamp: string;
  attachments?: ChatAttachment[];
  rich?: RichAIContent;
  error?: boolean;
}

export interface ChatConversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessagePreview: string;
}

export interface TradingContextSnapshot {
  symbol: string;
  timeframe: string;
  quote: {
    bid: number;
    ask: number;
    mid: number;
    spread: number;
    change24h: number;
    changePercent24h: number;
  };
  account: {
    balance: number;
    equity: number;
    marginUsed: number;
    freeMargin: number;
    marginLevel: number;
    leverage: number;
    tier: string;
    unrealizedPnl: number;
  };
  openPositions: Array<{
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    volumeLots: number;
    entryPrice: number;
    currentPrice: number;
    stopLoss?: number;
    takeProfit?: number;
    pnl: number;
  }>;
  recentTrades: Array<{
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    volumeLots: number;
    entryPrice: number;
    closedPrice: number;
    realizedPnl: number;
    closedAt?: string;
  }>;
}

export interface RateLimitInfo {
  tier: string;
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface ChatSendResponse {
  conversation: ChatConversation;
  userMessage: ChatEntry;
  aiMessage: ChatEntry;
  rateLimit: RateLimitInfo;
}

export interface ChatHistoryResponse {
  conversations: ChatConversation[];
  activeConversationId: string;
  messages: ChatEntry[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
  rateLimit: RateLimitInfo;
}
