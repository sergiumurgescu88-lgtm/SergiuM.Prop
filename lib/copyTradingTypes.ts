export type CopyTraderTier = 'free' | 'pro' | 'elite';

export interface TraderEquityPoint {
  date: string;
  equity: number;
  benchmark: number;
  dailyPnl: number;
}

export interface TraderRecentTrade {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  exitPrice: number;
  pnlUsd: number;
  rMultiple: number;
  closedAt: string;
}

export interface TraderPublicPosition {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  currentPrice: number;
  stopLoss: number;
  takeProfit: number;
  unrealizedPnl: number;
  openedAt: string;
}

export interface TraderSubscriptionTierPlan {
  tier: CopyTraderTier;
  name: string;
  monthlyPrice: number;
  latencyLabel: string;
  features: string[];
}

export interface MasterTraderProfile {
  id: string;
  name: string;
  username: string;
  avatar: string;
  bio: string;
  location: string;
  verified: boolean;
  socials: {
    twitter?: string;
    youtube?: string;
  };
  stats: {
    totalFollowers: number;
    aumUsd: number;
    winRatePct: number;
    totalPnlUsd: number;
    maxDrawdownPct: number;
    sharpeRatio: number;
    tradingSince: string;
  };
  supportedSymbols: string[];
  equityCurve: TraderEquityPoint[];
  recentTrades: TraderRecentTrade[];
  activePositions: TraderPublicPosition[];
  publicPositionsVisible: boolean;
  plans: TraderSubscriptionTierPlan[];
}

export interface PreFundedAccount {
  id: string;
  label: string;
  broker: string;
  balanceUsd: number;
  freeMarginUsd: number;
  leverage: number;
  preFunded: boolean;
  allowedSymbols: string[];
  marketStatus: Record<string, 'open' | 'closed'>;
}

export interface CopySettingsConfig {
  riskPerTradePct: number; // 0.1 - 2.0
  maxDailyTrades: number;
  maxPositionLots: number;
  reverseSignals: boolean;
  pauseDuringNews: boolean;
}

export interface CopyRelationshipRecord {
  id: string;
  followerUserId: string;
  masterTraderId: string;
  masterTraderName: string;
  masterTraderAvatar: string;
  masterTraderUsername: string;
  accountId: string;
  accountLabel: string;
  tier: CopyTraderTier;
  monthlyFeeUsd: number;
  status: 'active' | 'paused' | 'stopped';
  settings: CopySettingsConfig;
  dailyTradesExecuted: number;
  totalPnlUsd: number;
  activePositionsCount: number;
  startedAt: string;
  updatedAt: string;
}

export interface CopiedTradeRecord {
  id: string;
  relationshipId: string;
  masterTraderId: string;
  masterTraderName: string;
  accountId: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  lots: number;
  entryPrice: number;
  currentPrice: number;
  stopLoss: number;
  takeProfit: number;
  status: 'open' | 'partial_closed' | 'closed';
  pnlUsd: number;
  openedAt: string;
  closedAt?: string;
  masterSignalLatencyMs: number;
}

export type CopyAuditOutcome = 'executed' | 'rejected' | 'skipped';

export interface CopyTradeAuditEntry {
  id: string;
  timestamp: string;
  masterTraderId: string;
  masterTraderName: string;
  relationshipId: string;
  action: 'OPEN' | 'PARTIAL_CLOSE' | 'UPDATE_SL_TP' | 'CLOSE';
  symbol: string;
  side: 'BUY' | 'SELL';
  computedLots: number;
  latencyMs: number;
  outcome: CopyAuditOutcome;
  reason?: string;
}

export interface CopyTradingStatsPayload {
  traders: MasterTraderProfile[];
  accounts: PreFundedAccount[];
  relationships: CopyRelationshipRecord[];
  copiedTrades: CopiedTradeRecord[];
  auditLog: CopyTradeAuditEntry[];
  aggregate: {
    totalTradersCopied: number;
    activeSubscriptions: number;
    combinedPnlUsd: number;
    winRatePct: number;
    avgLatencyMs: number;
  };
  combinedEquityCurve: TraderEquityPoint[];
}

export type TraderApplicationStatus = 'Pending' | 'Approved' | 'Rejected';

export interface TraderApplicationRecord {
  id: string;
  applicantUserId: string;
  name: string;
  email: string;
  bio: string;
  location: string;
  yearsExperience: number;
  strategies: string[];
  myfxbookUrl: string;
  statementFileName: string;
  statementSummary: string;
  proMonthlyPrice: number;
  eliteMonthlyPrice: number;
  commissionSplitPct: number;
  acceptedAgreement: boolean;
  checks: {
    manualAdminReview: 'pending' | 'passed' | 'flagged';
    backgroundCheck: 'pending' | 'passed' | 'flagged';
    trackRecordVerification: 'pending' | 'passed' | 'flagged';
  };
  status: TraderApplicationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
}

export interface ManagedFollowerItem {
  id: string;
  name: string;
  email: string;
  tier: CopyTraderTier;
  allocatedBalanceUsd: number;
  totalPnlUsd: number;
  status: 'active' | 'blocked';
  joinedAt: string;
}

export interface TraderDashboardData {
  trader: MasterTraderProfile;
  earnings: {
    subscriptionMonthlyUsd: number;
    performanceFeeUsd: number;
    totalEarningsUsd: number;
  };
  followerGrowthSeries: Array<{ month: string; followers: number; aumUsd: number }>;
  revenueSeries: Array<{
    month: string;
    subscriptionUsd: number;
    performanceFeeUsd: number;
  }>;
  followers: ManagedFollowerItem[];
}

export function calculateFollowerLotSize(input: {
  accountBalanceUsd: number;
  riskPerTradePct: number;
  stopDistanceUsd: number;
  maxPositionLots: number;
}): { lots: number; dollarRisk: number } {
  const safeStop = Math.max(1.0, input.stopDistanceUsd);
  const riskBudget = (input.accountBalanceUsd * input.riskPerTradePct) / 100;
  // Standard XAUUSD contract: 1.00 lot = 100 oz ($100 per $1 move)
  const rawLots = riskBudget / (safeStop * 100);
  const lots = Math.max(
    0.01,
    Math.min(input.maxPositionLots, Number(rawLots.toFixed(2)))
  );
  const dollarRisk = Number((lots * safeStop * 100).toFixed(2));
  return { lots, dollarRisk };
}
