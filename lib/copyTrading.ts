import crypto from 'node:crypto';
import { getOrCreateSubscription } from '@/lib/stripe';
import {
  calculateFollowerLotSize,
  type CopiedTradeRecord,
  type CopyRelationshipRecord,
  type CopySettingsConfig,
  type CopyTradeAuditEntry,
  type CopyTraderTier,
  type CopyTradingStatsPayload,
  type ManagedFollowerItem,
  type MasterTraderProfile,
  type PreFundedAccount,
  type TraderApplicationRecord,
  type TraderDashboardData,
  type TraderEquityPoint,
} from '@/lib/copyTradingTypes';

export type CopyTradeWsEvent =
  | {
      type: 'copy_trade:signal';
      masterTraderId: string;
      action: 'OPEN' | 'PARTIAL_CLOSE' | 'UPDATE_SL_TP' | 'CLOSE';
      symbol: string;
      executedCount: number;
      rejectedCount: number;
      latencyMs: number;
      timestamp: string;
    }
  | {
      type: 'copy_trade:status';
      relationshipId: string;
      status: 'active' | 'paused' | 'stopped';
      timestamp: string;
    };

type BroadcasterFn = (event: CopyTradeWsEvent) => void;

function buildEquitySeries(
  startBalance: number,
  driftPerDay: number,
  volatility: number,
  seedOffset: number
): TraderEquityPoint[] {
  const points: TraderEquityPoint[] = [];
  let eq = startBalance;
  let bench = startBalance;
  const now = Date.now();
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(now - i * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const wave = Math.sin((30 - i + seedOffset) * 0.65) * volatility;
    const dailyPnl = Number((driftPerDay + wave).toFixed(2));
    eq = Number((eq + dailyPnl).toFixed(2));
    bench = Number((bench + driftPerDay * 0.45 + wave * 0.35).toFixed(2));
    points.push({ date: dt, equity: eq, benchmark: bench, dailyPnl });
  }
  return points;
}

const INITIAL_TRADERS: MasterTraderProfile[] = [
  {
    id: 'elena-rostova',
    name: 'Elena Rostova',
    username: '@erostova_macro',
    avatar: '/src/assets/images/avatar_elena_rostova_1796935345878.jpg',
    bio: 'Former Zurich bullion desk strategist trading London/NY XAUUSD liquidity sweeps, DXY yield spreads, and central bank orderflow.',
    location: 'Zurich, Switzerland',
    verified: true,
    socials: {
      twitter: 'https://x.com/aurumdesk',
      youtube: 'https://youtube.com/@aurumdesk',
    },
    stats: {
      totalFollowers: 1_284,
      aumUsd: 8_420_000,
      winRatePct: 71.4,
      totalPnlUsd: 248_910,
      maxDrawdownPct: 4.1,
      sharpeRatio: 2.84,
      tradingSince: '2021-03-15',
    },
    supportedSymbols: ['XAUUSD', 'XAGUSD', 'EURUSD'],
    equityCurve: buildEquitySeries(100_000, 920, 460, 1),
    recentTrades: [
      {
        id: 'mtr-101',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 4.0,
        entryPrice: 3690.2,
        exitPrice: 3708.8,
        pnlUsd: 7_440,
        rMultiple: 2.3,
        closedAt: '2026-12-10 09:42 UTC',
      },
      {
        id: 'mtr-102',
        symbol: 'XAUUSD',
        side: 'SELL',
        lots: 3.5,
        entryPrice: 3715.4,
        exitPrice: 3700.1,
        pnlUsd: 5_355,
        rMultiple: 1.9,
        closedAt: '2026-12-09 15:18 UTC',
      },
      {
        id: 'mtr-103',
        symbol: 'XAGUSD',
        side: 'BUY',
        lots: 5.0,
        entryPrice: 31.18,
        exitPrice: 30.94,
        pnlUsd: -1_200,
        rMultiple: -1.0,
        closedAt: '2026-12-08 13:05 UTC',
      },
      {
        id: 'mtr-104',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 4.5,
        entryPrice: 3674.0,
        exitPrice: 3695.5,
        pnlUsd: 9_675,
        rMultiple: 2.6,
        closedAt: '2026-12-06 16:40 UTC',
      },
    ],
    publicPositionsVisible: true,
    activePositions: [
      {
        id: 'mpos-1',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 4.0,
        entryPrice: 3697.4,
        currentPrice: 3705.0,
        stopLoss: 3686.0,
        takeProfit: 3724.0,
        unrealizedPnl: 3_040,
        openedAt: '2026-12-10 11:15 UTC',
      },
    ],
    plans: [
      {
        tier: 'free',
        name: 'Free Observer',
        monthlyPrice: 0,
        latencyLabel: '15-min delayed signals',
        features: [
          'Delayed entry & exit alerts',
          'Weekly Zurich macro brief',
          'Public track record access',
        ],
      },
      {
        tier: 'pro',
        name: 'Pro Mirror',
        monthlyPrice: 49,
        latencyLabel: '<15ms WebSocket auto-copy',
        features: [
          'Instant automated trade replication',
          'Dynamic FTMO risk sizing & SL/TP sync',
          'Partial close & news pause rules',
        ],
      },
      {
        tier: 'elite',
        name: 'Elite Desk + Chat',
        monthlyPrice: 129,
        latencyLabel: '<8ms priority execution + live chat',
        features: [
          'All Pro Mirror capabilities',
          'Direct Zurich desk live chat room',
          'Pre-session liquidity level briefings',
        ],
      },
    ],
  },
  {
    id: 'kenji-takahashi',
    name: 'Kenji Takahashi',
    username: '@ktakahashi_quant',
    avatar: '/src/assets/images/avatar_kenji_takahashi_1796935345891.jpg',
    bio: 'Tokyo session algorithmic volatility trader running mean-reversion and Asian range breakout models on spot gold and USDJPY.',
    location: 'Tokyo, Japan',
    verified: true,
    socials: {
      twitter: 'https://x.com/aurumdesk',
      youtube: 'https://youtube.com/@aurumdesk',
    },
    stats: {
      totalFollowers: 942,
      aumUsd: 5_870_000,
      winRatePct: 68.9,
      totalPnlUsd: 184_320,
      maxDrawdownPct: 3.4,
      sharpeRatio: 3.12,
      tradingSince: '2020-11-02',
    },
    supportedSymbols: ['XAUUSD', 'USDJPY'],
    equityCurve: buildEquitySeries(100_000, 740, 310, 4),
    recentTrades: [
      {
        id: 'mtr-201',
        symbol: 'XAUUSD',
        side: 'SELL',
        lots: 3.0,
        entryPrice: 3711.1,
        exitPrice: 3698.4,
        pnlUsd: 3_810,
        rMultiple: 2.1,
        closedAt: '2026-12-10 04:20 UTC',
      },
      {
        id: 'mtr-202',
        symbol: 'USDJPY',
        side: 'BUY',
        lots: 5.0,
        entryPrice: 151.12,
        exitPrice: 151.78,
        pnlUsd: 2_175,
        rMultiple: 1.7,
        closedAt: '2026-12-09 06:10 UTC',
      },
    ],
    publicPositionsVisible: true,
    activePositions: [
      {
        id: 'mpos-2',
        symbol: 'XAUUSD',
        side: 'SELL',
        lots: 2.5,
        entryPrice: 3708.4,
        currentPrice: 3705.0,
        stopLoss: 3717.0,
        takeProfit: 3690.0,
        unrealizedPnl: 850,
        openedAt: '2026-12-10 08:05 UTC',
      },
    ],
    plans: [
      {
        tier: 'free',
        name: 'Free Observer',
        monthlyPrice: 0,
        latencyLabel: '15-min delayed signals',
        features: [
          'Delayed Asian range recap',
          'Public equity curve tracking',
        ],
      },
      {
        tier: 'pro',
        name: 'Pro Mirror',
        monthlyPrice: 59,
        latencyLabel: '<15ms WebSocket auto-copy',
        features: [
          'Real-time quantitative execution sync',
          'Volatility-adjusted lot scaling',
        ],
      },
      {
        tier: 'elite',
        name: 'Elite Desk + Chat',
        monthlyPrice: 149,
        latencyLabel: '<8ms priority execution + live chat',
        features: [
          'All Pro Mirror features',
          'Quant model notes & direct desk chat',
        ],
      },
    ],
  },
  {
    id: 'devon-brooks',
    name: 'Devon Brooks',
    username: '@dbrooks_bullion',
    avatar: '/src/assets/images/avatar_devon_brooks_1796935347183.jpg',
    bio: 'London NY-overlap swing specialist focused on clean Smart Money BOS/CHoCH structures and FTMO evaluation preservation.',
    location: 'London, United Kingdom',
    verified: true,
    socials: {
      twitter: 'https://x.com/aurumdesk',
      youtube: 'https://youtube.com/@aurumdesk',
    },
    stats: {
      totalFollowers: 618,
      aumUsd: 3_190_000,
      winRatePct: 64.2,
      totalPnlUsd: 112_640,
      maxDrawdownPct: 5.2,
      sharpeRatio: 2.26,
      tradingSince: '2022-06-09',
    },
    supportedSymbols: ['XAUUSD', 'GBPUSD', 'EURUSD'],
    equityCurve: buildEquitySeries(100_000, 610, 520, 7),
    recentTrades: [
      {
        id: 'mtr-301',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 2.0,
        entryPrice: 3684.5,
        exitPrice: 3703.9,
        pnlUsd: 3_880,
        rMultiple: 2.4,
        closedAt: '2026-12-09 18:12 UTC',
      },
    ],
    publicPositionsVisible: true,
    activePositions: [],
    plans: [
      {
        tier: 'free',
        name: 'Free Observer',
        monthlyPrice: 0,
        latencyLabel: '15-min delayed signals',
        features: ['Delayed NY-overlap summaries', 'Read-only metrics'],
      },
      {
        tier: 'pro',
        name: 'Pro Mirror',
        monthlyPrice: 39,
        latencyLabel: '<15ms WebSocket auto-copy',
        features: ['Full real-time trade replication', 'SL/TP & partial sync'],
      },
      {
        tier: 'elite',
        name: 'Elite Desk + Chat',
        monthlyPrice: 99,
        latencyLabel: '<8ms priority execution + live chat',
        features: ['All Pro features', 'London desk Discord/chat bridge'],
      },
    ],
  },
];

interface UserCopyState {
  accounts: PreFundedAccount[];
  relationships: CopyRelationshipRecord[];
  copiedTrades: CopiedTradeRecord[];
  auditLog: CopyTradeAuditEntry[];
}

interface GlobalCopyStore {
  traders: MasterTraderProfile[];
  userStateById: Map<string, UserCopyState>;
  applications: TraderApplicationRecord[];
  managedFollowersByTrader: Map<string, ManagedFollowerItem[]>;
  broadcaster?: BroadcasterFn;
}

const g = globalThis as typeof globalThis & {
  __aurumCopyTradingStore?: GlobalCopyStore;
};

function getGlobalStore(): GlobalCopyStore {
  if (!g.__aurumCopyTradingStore) {
    const followersMap = new Map<string, ManagedFollowerItem[]>();
    followersMap.set('elena-rostova', [
      {
        id: 'fol-1',
        name: 'Sergiu Murgescu',
        email: 'dumdumkebab@gmail.com',
        tier: 'pro',
        allocatedBalanceUsd: 100_000,
        totalPnlUsd: 6_420.5,
        status: 'active',
        joinedAt: '2026-09-14',
      },
      {
        id: 'fol-2',
        name: 'Sofia Lindqvist',
        email: 'sofia@nordicbullion.se',
        tier: 'elite',
        allocatedBalanceUsd: 200_000,
        totalPnlUsd: 11_840.0,
        status: 'active',
        joinedAt: '2026-08-22',
      },
      {
        id: 'fol-3',
        name: 'Liam Carter',
        email: 'l.carter@londonfx.co.uk',
        tier: 'pro',
        allocatedBalanceUsd: 50_000,
        totalPnlUsd: 2_390.2,
        status: 'active',
        joinedAt: '2026-10-08',
      },
    ]);

    g.__aurumCopyTradingStore = {
      traders: structuredClone(INITIAL_TRADERS),
      userStateById: new Map(),
      applications: [
        {
          id: 'app-seed-1',
          applicantUserId: 'preview_trader',
          name: 'Arthur Pendelton',
          email: 'arthur@pendelton-fx.co.uk',
          bio: '10-year London bullion & macro rates discretionary trader focused on tight FTMO drawdown ceilings.',
          location: 'London, UK',
          yearsExperience: 10,
          strategies: ['London Fix Liquidity', 'Macro Yield Spreads'],
          myfxbookUrl: 'https://www.myfxbook.com/members/aurumdesk-demo',
          statementFileName: 'FTMO_200K_Audited_Statement_2026.csv',
          statementSummary: '18 months · +38.4% net return · 3.9% max DD',
          proMonthlyPrice: 49,
          eliteMonthlyPrice: 129,
          commissionSplitPct: 20,
          acceptedAgreement: true,
          checks: {
            manualAdminReview: 'passed',
            backgroundCheck: 'passed',
            trackRecordVerification: 'pending',
          },
          status: 'Pending',
          submittedAt: '2026-12-08T14:22:00.000Z',
        },
      ],
      managedFollowersByTrader: followersMap,
    };
  }
  return g.__aurumCopyTradingStore;
}

export function registerCopyTradeBroadcaster(fn: BroadcasterFn): void {
  getGlobalStore().broadcaster = fn;
}

function broadcastEvent(event: CopyTradeWsEvent): void {
  try {
    getGlobalStore().broadcaster?.(event);
  } catch {
    // Do not break execution if socket broadcast fails
  }
}

function seedUserCopyState(userId: string): UserCopyState {
  const store = getGlobalStore();
  const existing = store.userStateById.get(userId);
  if (existing) return existing;

  const seeded: UserCopyState = {
    accounts: [
      {
        id: 'acct-ftmo-100k',
        label: 'FTMO Challenge $100K (Pre-Funded)',
        broker: 'FTMO-Server3',
        balanceUsd: 100_000,
        freeMarginUsd: 88_400,
        leverage: 30,
        preFunded: true,
        allowedSymbols: ['XAUUSD', 'XAGUSD', 'EURUSD', 'GBPUSD'],
        marketStatus: {
          XAUUSD: 'open',
          XAGUSD: 'open',
          EURUSD: 'open',
          GBPUSD: 'open',
        },
      },
      {
        id: 'acct-ftmo-50k',
        label: 'FTMO Swing $50K (Pre-Funded)',
        broker: 'FTMO-Server2',
        balanceUsd: 50_000,
        freeMarginUsd: 46_200,
        leverage: 30,
        preFunded: true,
        allowedSymbols: ['XAUUSD', 'USDJPY', 'EURUSD'],
        marketStatus: {
          XAUUSD: 'open',
          USDJPY: 'open',
          EURUSD: 'open',
        },
      },
      {
        id: 'acct-lite-2k',
        label: 'Low-Margin Test Account ($850 Free)',
        broker: 'Aurum-Sandbox',
        balanceUsd: 2_000,
        freeMarginUsd: 850,
        leverage: 10,
        preFunded: true,
        allowedSymbols: ['XAUUSD'],
        marketStatus: {
          XAUUSD: 'open',
        },
      },
    ],
    relationships: [
      {
        id: 'rel-elena-1',
        followerUserId: userId,
        masterTraderId: 'elena-rostova',
        masterTraderName: 'Elena Rostova',
        masterTraderAvatar:
          '/src/assets/images/avatar_elena_rostova_1796935345878.jpg',
        masterTraderUsername: '@erostova_macro',
        accountId: 'acct-ftmo-100k',
        accountLabel: 'FTMO Challenge $100K (Pre-Funded)',
        tier: 'pro',
        monthlyFeeUsd: 49,
        status: 'active',
        settings: {
          riskPerTradePct: 1.0,
          maxDailyTrades: 5,
          maxPositionLots: 3.0,
          reverseSignals: false,
          pauseDuringNews: true,
        },
        dailyTradesExecuted: 2,
        totalPnlUsd: 4_865.0,
        activePositionsCount: 1,
        startedAt: '2026-10-12T08:00:00.000Z',
        updatedAt: '2026-12-10T11:15:00.000Z',
      },
      {
        id: 'rel-kenji-1',
        followerUserId: userId,
        masterTraderId: 'kenji-takahashi',
        masterTraderName: 'Kenji Takahashi',
        masterTraderAvatar:
          '/src/assets/images/avatar_kenji_takahashi_1796935345891.jpg',
        masterTraderUsername: '@ktakahashi_quant',
        accountId: 'acct-ftmo-50k',
        accountLabel: 'FTMO Swing $50K (Pre-Funded)',
        tier: 'elite',
        monthlyFeeUsd: 149,
        status: 'active',
        settings: {
          riskPerTradePct: 0.8,
          maxDailyTrades: 4,
          maxPositionLots: 2.0,
          reverseSignals: false,
          pauseDuringNews: true,
        },
        dailyTradesExecuted: 1,
        totalPnlUsd: 2_190.5,
        activePositionsCount: 1,
        startedAt: '2026-11-04T04:10:00.000Z',
        updatedAt: '2026-12-10T08:05:00.000Z',
      },
    ],
    copiedTrades: [
      {
        id: 'ct-9001',
        relationshipId: 'rel-elena-1',
        masterTraderId: 'elena-rostova',
        masterTraderName: 'Elena Rostova',
        accountId: 'acct-ftmo-100k',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 0.85,
        entryPrice: 3697.4,
        currentPrice: 3705.0,
        stopLoss: 3686.0,
        takeProfit: 3724.0,
        status: 'open',
        pnlUsd: 646.0,
        openedAt: '2026-12-10T11:15:00.000Z',
        masterSignalLatencyMs: 9,
      },
      {
        id: 'ct-9002',
        relationshipId: 'rel-kenji-1',
        masterTraderId: 'kenji-takahashi',
        masterTraderName: 'Kenji Takahashi',
        accountId: 'acct-ftmo-50k',
        symbol: 'XAUUSD',
        side: 'SELL',
        lots: 0.45,
        entryPrice: 3708.4,
        currentPrice: 3705.0,
        stopLoss: 3717.0,
        takeProfit: 3690.0,
        status: 'open',
        pnlUsd: 153.0,
        openedAt: '2026-12-10T08:05:00.000Z',
        masterSignalLatencyMs: 11,
      },
      {
        id: 'ct-8995',
        relationshipId: 'rel-elena-1',
        masterTraderId: 'elena-rostova',
        masterTraderName: 'Elena Rostova',
        accountId: 'acct-ftmo-100k',
        symbol: 'XAUUSD',
        side: 'BUY',
        lots: 0.9,
        entryPrice: 3690.2,
        currentPrice: 3708.8,
        stopLoss: 3680.0,
        takeProfit: 3709.0,
        status: 'closed',
        pnlUsd: 1_674.0,
        openedAt: '2026-12-10T06:20:00.000Z',
        closedAt: '2026-12-10T09:42:00.000Z',
        masterSignalLatencyMs: 8,
      },
      {
        id: 'ct-8991',
        relationshipId: 'rel-kenji-1',
        masterTraderId: 'kenji-takahashi',
        masterTraderName: 'Kenji Takahashi',
        accountId: 'acct-ftmo-50k',
        symbol: 'XAUUSD',
        side: 'SELL',
        lots: 0.5,
        entryPrice: 3711.1,
        currentPrice: 3698.4,
        stopLoss: 3719.0,
        takeProfit: 3698.0,
        status: 'closed',
        pnlUsd: 635.0,
        openedAt: '2026-12-10T01:12:00.000Z',
        closedAt: '2026-12-10T04:20:00.000Z',
        masterSignalLatencyMs: 10,
      },
      {
        id: 'ct-8980',
        relationshipId: 'rel-elena-1',
        masterTraderId: 'elena-rostova',
        masterTraderName: 'Elena Rostova',
        accountId: 'acct-ftmo-100k',
        symbol: 'XAGUSD',
        side: 'BUY',
        lots: 1.0,
        entryPrice: 31.18,
        currentPrice: 30.94,
        stopLoss: 30.94,
        takeProfit: 31.8,
        status: 'closed',
        pnlUsd: -240.0,
        openedAt: '2026-12-08T10:15:00.000Z',
        closedAt: '2026-12-08T13:05:00.000Z',
        masterSignalLatencyMs: 12,
      },
    ],
    auditLog: [
      {
        id: 'aud-1',
        timestamp: '2026-12-10T11:15:00.009Z',
        masterTraderId: 'elena-rostova',
        masterTraderName: 'Elena Rostova',
        relationshipId: 'rel-elena-1',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'BUY',
        computedLots: 0.85,
        latencyMs: 9,
        outcome: 'executed',
      },
      {
        id: 'aud-2',
        timestamp: '2026-12-10T08:05:00.011Z',
        masterTraderId: 'kenji-takahashi',
        masterTraderName: 'Kenji Takahashi',
        relationshipId: 'rel-kenji-1',
        action: 'OPEN',
        symbol: 'XAUUSD',
        side: 'SELL',
        computedLots: 0.45,
        latencyMs: 11,
        outcome: 'executed',
      },
    ],
  };

  store.userStateById.set(userId, seeded);
  return seeded;
}

export function listMasterTraders(): MasterTraderProfile[] {
  return getGlobalStore().traders;
}

export function getMasterTraderById(id: string): MasterTraderProfile | null {
  return getGlobalStore().traders.find((t) => t.id === id) ?? null;
}

export function getCopyTradingStats(userId: string): CopyTradingStatsPayload {
  const store = getGlobalStore();
  const state = seedUserCopyState(userId);

  // Sync dynamic active position counts per relationship
  const relationships = state.relationships.map((rel) => {
    const openCount = state.copiedTrades.filter(
      (t) =>
        t.relationshipId === rel.id &&
        (t.status === 'open' || t.status === 'partial_closed')
    ).length;
    return { ...rel, activePositionsCount: openCount };
  });
  state.relationships = relationships;

  const activeRels = relationships.filter((r) => r.status !== 'stopped');
  const combinedPnlUsd = Number(
    activeRels.reduce((sum, r) => sum + r.totalPnlUsd, 0).toFixed(2)
  );
  const closedTrades = state.copiedTrades.filter((t) => t.status === 'closed');
  const winners = closedTrades.filter((t) => t.pnlUsd > 0).length;
  const winRatePct =
    closedTrades.length > 0
      ? Number(((winners / closedTrades.length) * 100).toFixed(1))
      : 72.5;
  const avgLatencyMs =
    state.auditLog.length > 0
      ? Math.round(
          state.auditLog.reduce((sum, a) => sum + a.latencyMs, 0) /
            state.auditLog.length
        )
      : 10;

  return {
    traders: store.traders,
    accounts: state.accounts,
    relationships,
    copiedTrades: state.copiedTrades,
    auditLog: state.auditLog,
    aggregate: {
      totalTradersCopied: activeRels.length,
      activeSubscriptions: relationships.filter((r) => r.status === 'active')
        .length,
      combinedPnlUsd,
      winRatePct,
      avgLatencyMs,
    },
    combinedEquityCurve: buildEquitySeries(150_000, 320, 210, 2),
  };
}

export function startCopyRelationship(input: {
  userId: string;
  email: string;
  name: string;
  masterTraderId: string;
  accountId: string;
  tier: CopyTraderTier;
  settings: CopySettingsConfig;
}): { relationship: CopyRelationshipRecord; stats: CopyTradingStatsPayload } {
  const store = getGlobalStore();
  const state = seedUserCopyState(input.userId);
  const trader = getMasterTraderById(input.masterTraderId);
  if (!trader) {
    throw new Error('Master trader profile not found.');
  }

  const account = state.accounts.find((a) => a.id === input.accountId);
  if (!account) {
    throw new Error('Selected trading account not found.');
  }

  // Validate subscription billing status before activating copy mirroring
  const sub = getOrCreateSubscription(input.userId, input.email, input.name);
  if (sub.status === 'suspended') {
    throw new Error(
      'Your subscription is suspended due to past-due billing. Restore payment in the Billing Portal first.'
    );
  }
  const activeCount = state.relationships.filter(
    (r) =>
      r.status !== 'stopped' && r.masterTraderId !== input.masterTraderId
  ).length;
  if (sub.plan === 'free' && activeCount >= 1) {
    throw new Error(
      'Free PropPayouts Dashboard tier supports 1 active copy desk. Upgrade to Pro or Elite to follow multiple traders.'
    );
  }

  const planTier =
    trader.plans.find((p) => p.tier === input.tier) ?? trader.plans[1];
  const now = new Date().toISOString();

  const existingIdx = state.relationships.findIndex(
    (r) => r.masterTraderId === input.masterTraderId && r.status !== 'stopped'
  );

  let relationship: CopyRelationshipRecord;
  if (existingIdx >= 0) {
    relationship = {
      ...state.relationships[existingIdx],
      accountId: account.id,
      accountLabel: account.label,
      tier: planTier.tier,
      monthlyFeeUsd: planTier.monthlyPrice,
      status: 'active',
      settings: input.settings,
      updatedAt: now,
    };
    state.relationships[existingIdx] = relationship;
  } else {
    relationship = {
      id: `rel-${crypto.randomBytes(4).toString('hex')}`,
      followerUserId: input.userId,
      masterTraderId: trader.id,
      masterTraderName: trader.name,
      masterTraderAvatar: trader.avatar,
      masterTraderUsername: trader.username,
      accountId: account.id,
      accountLabel: account.label,
      tier: planTier.tier,
      monthlyFeeUsd: planTier.monthlyPrice,
      status: 'active',
      settings: input.settings,
      dailyTradesExecuted: 0,
      totalPnlUsd: 0,
      activePositionsCount: 0,
      startedAt: now,
      updatedAt: now,
    };
    state.relationships.unshift(relationship);
    trader.stats.totalFollowers += 1;
    trader.stats.aumUsd += account.balanceUsd;
  }

  broadcastEvent({
    type: 'copy_trade:status',
    relationshipId: relationship.id,
    status: 'active',
    timestamp: now,
  });

  return {
    relationship,
    stats: getCopyTradingStats(input.userId),
  };
}

export function stopCopyRelationship(input: {
  userId: string;
  relationshipId: string;
  closeAllPositions: boolean;
}): CopyTradingStatsPayload {
  const state = seedUserCopyState(input.userId);
  const rel = state.relationships.find((r) => r.id === input.relationshipId);
  if (!rel) {
    throw new Error('Copy relationship not found.');
  }

  const now = new Date().toISOString();
  rel.status = 'stopped';
  rel.updatedAt = now;

  if (input.closeAllPositions) {
    for (const trade of state.copiedTrades) {
      if (
        trade.relationshipId === rel.id &&
        (trade.status === 'open' || trade.status === 'partial_closed')
      ) {
        trade.status = 'closed';
        trade.closedAt = now;
        rel.totalPnlUsd = Number((rel.totalPnlUsd + trade.pnlUsd).toFixed(2));
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: rel.masterTraderId,
          masterTraderName: rel.masterTraderName,
          relationshipId: rel.id,
          action: 'CLOSE',
          symbol: trade.symbol,
          side: trade.side,
          computedLots: trade.lots,
          latencyMs: 7,
          outcome: 'executed',
          reason: 'Closed on follower stop request',
        });
      }
    }
  }

  broadcastEvent({
    type: 'copy_trade:status',
    relationshipId: rel.id,
    status: 'stopped',
    timestamp: now,
  });

  return getCopyTradingStats(input.userId);
}

export function togglePauseCopyRelationship(input: {
  userId: string;
  relationshipId: string;
}): CopyTradingStatsPayload {
  const state = seedUserCopyState(input.userId);
  const rel = state.relationships.find((r) => r.id === input.relationshipId);
  if (!rel) {
    throw new Error('Copy relationship not found.');
  }
  if (rel.status === 'stopped') {
    throw new Error('Stopped copy relationship cannot be paused; restart from trader profile.');
  }

  rel.status = rel.status === 'active' ? 'paused' : 'active';
  rel.updatedAt = new Date().toISOString();

  broadcastEvent({
    type: 'copy_trade:status',
    relationshipId: rel.id,
    status: rel.status,
    timestamp: rel.updatedAt,
  });

  return getCopyTradingStats(input.userId);
}

export function updateCopyRelationshipSettings(input: {
  userId: string;
  relationshipId: string;
  settings: CopySettingsConfig;
}): CopyTradingStatsPayload {
  const state = seedUserCopyState(input.userId);
  const rel = state.relationships.find((r) => r.id === input.relationshipId);
  if (!rel) {
    throw new Error('Copy relationship not found.');
  }

  rel.settings = input.settings;
  rel.updatedAt = new Date().toISOString();
  return getCopyTradingStats(input.userId);
}

export function dispatchMasterTradeSignal(input: {
  userId: string;
  masterTraderId: string;
  action: 'OPEN' | 'PARTIAL_CLOSE' | 'UPDATE_SL_TP' | 'CLOSE';
  symbol: string;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  partialCloseRatio?: number;
  simulateNewsWindow?: boolean;
  simulateMarketClosed?: boolean;
}): CopyTradingStatsPayload {
  const startHr = performance.now();
  const state = seedUserCopyState(input.userId);
  const trader = getMasterTraderById(input.masterTraderId);
  if (!trader) throw new Error('Master trader not found.');

  const activeFollowers = state.relationships.filter(
    (r) => r.masterTraderId === input.masterTraderId && r.status === 'active'
  );
  const now = new Date().toISOString();
  let executedCount = 0;
  let rejectedCount = 0;

  for (const rel of activeFollowers) {
    const account = state.accounts.find((a) => a.id === rel.accountId);
    if (!account) continue;

    const latencyMs = Math.max(4, Math.round(6 + (performance.now() - startHr) + Math.random() * 8));

    if (input.action === 'OPEN') {
      if (rel.settings.pauseDuringNews && input.simulateNewsWindow) {
        rejectedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'OPEN',
          symbol: input.symbol,
          side: input.side,
          computedLots: 0,
          latencyMs,
          outcome: 'skipped',
          reason: 'Paused during high-impact macro news window',
        });
        continue;
      }

      if (rel.dailyTradesExecuted >= rel.settings.maxDailyTrades) {
        rejectedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'OPEN',
          symbol: input.symbol,
          side: input.side,
          computedLots: 0,
          latencyMs,
          outcome: 'skipped',
          reason: `Max daily trades (${rel.settings.maxDailyTrades}) reached`,
        });
        continue;
      }

      if (!account.allowedSymbols.includes(input.symbol)) {
        rejectedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'OPEN',
          symbol: input.symbol,
          side: input.side,
          computedLots: 0,
          latencyMs,
          outcome: 'rejected',
          reason: `Symbol not available on ${account.label}`,
        });
        continue;
      }

      if (
        input.simulateMarketClosed ||
        account.marketStatus[input.symbol] === 'closed'
      ) {
        rejectedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'OPEN',
          symbol: input.symbol,
          side: input.side,
          computedLots: 0,
          latencyMs,
          outcome: 'rejected',
          reason: `Market closed for ${input.symbol}`,
        });
        continue;
      }

      const stopDist = Math.abs(input.entryPrice - input.stopLoss) || 12;
      const { lots } = calculateFollowerLotSize({
        accountBalanceUsd: account.balanceUsd,
        riskPerTradePct: rel.settings.riskPerTradePct,
        stopDistanceUsd: stopDist,
        maxPositionLots: rel.settings.maxPositionLots,
      });

      const contractMultiplier = input.symbol === 'XAUUSD' ? 100 : 50;
      const requiredMargin = Number(
        ((lots * contractMultiplier * input.entryPrice) / account.leverage).toFixed(
          2
        )
      );

      if (requiredMargin > account.freeMarginUsd) {
        rejectedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'OPEN',
          symbol: input.symbol,
          side: input.side,
          computedLots: lots,
          latencyMs,
          outcome: 'rejected',
          reason: `Insufficient margin: needs $${requiredMargin.toFixed(
            0
          )}, free $${account.freeMarginUsd.toFixed(0)}`,
        });
        continue;
      }

      const finalSide = rel.settings.reverseSignals
        ? input.side === 'BUY'
          ? 'SELL'
          : 'BUY'
        : input.side;
      const finalSl = rel.settings.reverseSignals
        ? input.takeProfit
        : input.stopLoss;
      const finalTp = rel.settings.reverseSignals
        ? input.stopLoss
        : input.takeProfit;

      account.freeMarginUsd = Number(
        (account.freeMarginUsd - requiredMargin).toFixed(2)
      );
      rel.dailyTradesExecuted += 1;
      rel.updatedAt = now;
      executedCount += 1;

      state.copiedTrades.unshift({
        id: `ct-${crypto.randomBytes(4).toString('hex')}`,
        relationshipId: rel.id,
        masterTraderId: trader.id,
        masterTraderName: trader.name,
        accountId: account.id,
        symbol: input.symbol,
        side: finalSide,
        lots,
        entryPrice: input.entryPrice,
        currentPrice: input.entryPrice,
        stopLoss: finalSl,
        takeProfit: finalTp,
        status: 'open',
        pnlUsd: 0,
        openedAt: now,
        masterSignalLatencyMs: latencyMs,
      });

      state.auditLog.unshift({
        id: `aud-${crypto.randomBytes(4).toString('hex')}`,
        timestamp: now,
        masterTraderId: trader.id,
        masterTraderName: trader.name,
        relationshipId: rel.id,
        action: 'OPEN',
        symbol: input.symbol,
        side: finalSide,
        computedLots: lots,
        latencyMs,
        outcome: 'executed',
      });
    } else if (input.action === 'PARTIAL_CLOSE') {
      const ratio = input.partialCloseRatio ?? 0.5;
      const target = state.copiedTrades.find(
        (t) =>
          t.relationshipId === rel.id &&
          (t.status === 'open' || t.status === 'partial_closed')
      );
      if (target) {
        const closedLots = Math.max(
          0.01,
          Number((target.lots * ratio).toFixed(2))
        );
        target.lots = Math.max(0.01, Number((target.lots - closedLots).toFixed(2)));
        target.status = 'partial_closed';
        const realizedBump = Number((closedLots * 380).toFixed(2));
        target.pnlUsd = Number((target.pnlUsd + realizedBump).toFixed(2));
        rel.totalPnlUsd = Number((rel.totalPnlUsd + realizedBump).toFixed(2));
        account.freeMarginUsd = Number(
          (account.freeMarginUsd + realizedBump + 1_200).toFixed(2)
        );
        executedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'PARTIAL_CLOSE',
          symbol: target.symbol,
          side: target.side,
          computedLots: closedLots,
          latencyMs,
          outcome: 'executed',
          reason: `Closed ${Math.round(ratio * 100)}% of mirrored position`,
        });
      }
    } else if (input.action === 'UPDATE_SL_TP') {
      const openTrades = state.copiedTrades.filter(
        (t) =>
          t.relationshipId === rel.id &&
          (t.status === 'open' || t.status === 'partial_closed')
      );
      for (const t of openTrades) {
        t.stopLoss = input.stopLoss;
        t.takeProfit = input.takeProfit;
        executedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'UPDATE_SL_TP',
          symbol: t.symbol,
          side: t.side,
          computedLots: t.lots,
          latencyMs,
          outcome: 'executed',
          reason: `SL ${input.stopLoss.toFixed(2)} / TP ${input.takeProfit.toFixed(2)} synced`,
        });
      }
    } else if (input.action === 'CLOSE') {
      const openTrades = state.copiedTrades.filter(
        (t) =>
          t.relationshipId === rel.id &&
          (t.status === 'open' || t.status === 'partial_closed')
      );
      for (const t of openTrades) {
        t.status = 'closed';
        t.closedAt = now;
        const closePnl = Number((t.lots * 420).toFixed(2));
        t.pnlUsd = Number((t.pnlUsd + closePnl).toFixed(2));
        rel.totalPnlUsd = Number((rel.totalPnlUsd + closePnl).toFixed(2));
        executedCount += 1;
        state.auditLog.unshift({
          id: `aud-${crypto.randomBytes(4).toString('hex')}`,
          timestamp: now,
          masterTraderId: trader.id,
          masterTraderName: trader.name,
          relationshipId: rel.id,
          action: 'CLOSE',
          symbol: t.symbol,
          side: t.side,
          computedLots: t.lots,
          latencyMs,
          outcome: 'executed',
        });
      }
    }
  }

  broadcastEvent({
    type: 'copy_trade:signal',
    masterTraderId: trader.id,
    action: input.action,
    symbol: input.symbol,
    executedCount,
    rejectedCount,
    latencyMs: Math.max(5, Math.round(performance.now() - startHr + 7)),
    timestamp: now,
  });

  return getCopyTradingStats(input.userId);
}

/* ============================================================================
 * Trader Applications (Multi-step onboarding & verification workflow)
 * ========================================================================== */

export function listTraderApplications(): TraderApplicationRecord[] {
  return getGlobalStore().applications;
}

export function submitTraderApplication(
  userId: string,
  payload: Omit<
    TraderApplicationRecord,
    'id' | 'applicantUserId' | 'checks' | 'status' | 'submittedAt'
  >
): TraderApplicationRecord {
  const store = getGlobalStore();
  const appRecord: TraderApplicationRecord = {
    ...payload,
    id: `app-${crypto.randomBytes(4).toString('hex')}`,
    applicantUserId: userId,
    checks: {
      manualAdminReview: 'pending',
      backgroundCheck: 'passed',
      trackRecordVerification: 'pending',
    },
    status: 'Pending',
    submittedAt: new Date().toISOString(),
  };
  store.applications.unshift(appRecord);
  return appRecord;
}

export function reviewTraderApplication(input: {
  applicationId: string;
  decision: 'Approved' | 'Rejected';
  reviewerNote?: string;
}): TraderApplicationRecord {
  const store = getGlobalStore();
  const record = store.applications.find((a) => a.id === input.applicationId);
  if (!record) {
    throw new Error('Trader application not found.');
  }

  record.status = input.decision;
  record.reviewedAt = new Date().toISOString();
  record.reviewerNote =
    input.reviewerNote ??
    (input.decision === 'Approved'
      ? 'Track record and identity verified by PropPayouts Dashboard Risk Committee.'
      : 'Insufficient verified 12-month live track record.');
  record.checks = {
    manualAdminReview: input.decision === 'Approved' ? 'passed' : 'flagged',
    backgroundCheck: 'passed',
    trackRecordVerification:
      input.decision === 'Approved' ? 'passed' : 'flagged',
  };

  // Automatically publish newly approved trader into the Master Trader Directory
  if (
    input.decision === 'Approved' &&
    !store.traders.some((t) => t.name.toLowerCase() === record.name.toLowerCase())
  ) {
    const slug = record.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    store.traders.push({
      id: slug || record.id,
      name: record.name,
      username: `@${slug.replace(/-/g, '_')}`,
      avatar: '/src/assets/images/avatar_trader_profile_1796931596065.jpg',
      bio: record.bio,
      location: record.location,
      verified: true,
      socials: {
        twitter: 'https://x.com/aurumdesk',
      },
      stats: {
        totalFollowers: 1,
        aumUsd: 100_000,
        winRatePct: 67.5,
        totalPnlUsd: 38_400,
        maxDrawdownPct: 3.9,
        sharpeRatio: 2.41,
        tradingSince: new Date().toISOString().slice(0, 10),
      },
      supportedSymbols: ['XAUUSD', 'XAGUSD'],
      equityCurve: buildEquitySeries(100_000, 620, 320, 3),
      recentTrades: [],
      publicPositionsVisible: true,
      activePositions: [],
      plans: [
        {
          tier: 'free',
          name: 'Free Observer',
          monthlyPrice: 0,
          latencyLabel: '15-min delayed signals',
          features: ['Delayed signals', 'Public performance tracking'],
        },
        {
          tier: 'pro',
          name: 'Pro Mirror',
          monthlyPrice: record.proMonthlyPrice,
          latencyLabel: '<15ms WebSocket auto-copy',
          features: ['Real-time trade replication', 'Dynamic FTMO risk scaling'],
        },
        {
          tier: 'elite',
          name: 'Elite Desk + Chat',
          monthlyPrice: record.eliteMonthlyPrice,
          latencyLabel: '<8ms priority execution + live chat',
          features: ['All Pro features', 'Direct master desk chat'],
        },
      ],
    });
  }

  return record;
}

/* ============================================================================
 * Approved Master Trader Dashboard
 * ========================================================================== */

export function getTraderDashboardData(
  traderId = 'elena-rostova'
): TraderDashboardData {
  const store = getGlobalStore();
  const trader =
    store.traders.find((t) => t.id === traderId) ?? store.traders[0];
  const followers =
    store.managedFollowersByTrader.get(trader.id) ??
    store.managedFollowersByTrader.get('elena-rostova') ??
    [];

  const activeFollowers = followers.filter((f) => f.status === 'active');
  const subscriptionMonthlyUsd = Math.round(
    trader.stats.totalFollowers * 0.42 * (trader.plans[1]?.monthlyPrice ?? 49)
  );
  const performanceFeeUsd = Math.round(trader.stats.aumUsd * 0.0028);

  return {
    trader,
    earnings: {
      subscriptionMonthlyUsd,
      performanceFeeUsd,
      totalEarningsUsd: subscriptionMonthlyUsd + performanceFeeUsd,
    },
    followerGrowthSeries: [
      { month: 'Jul', followers: 680, aumUsd: 4_100_000 },
      { month: 'Aug', followers: 810, aumUsd: 5_050_000 },
      { month: 'Sep', followers: 945, aumUsd: 6_180_000 },
      { month: 'Oct', followers: 1090, aumUsd: 7_020_000 },
      { month: 'Nov', followers: 1188, aumUsd: 7_840_000 },
      {
        month: 'Dec',
        followers: trader.stats.totalFollowers,
        aumUsd: trader.stats.aumUsd,
      },
    ],
    revenueSeries: [
      { month: 'Jul', subscriptionUsd: 13_800, performanceFeeUsd: 11_480 },
      { month: 'Aug', subscriptionUsd: 16_450, performanceFeeUsd: 14_140 },
      { month: 'Sep', subscriptionUsd: 19_200, performanceFeeUsd: 17_300 },
      { month: 'Oct', subscriptionUsd: 22_140, performanceFeeUsd: 19_650 },
      { month: 'Nov', subscriptionUsd: 24_300, performanceFeeUsd: 21_950 },
      {
        month: 'Dec',
        subscriptionUsd: subscriptionMonthlyUsd,
        performanceFeeUsd,
      },
    ],
    followers: activeFollowers.length >= 0 ? followers : [],
  };
}

export function updateTraderDashboardSettings(input: {
  traderId: string;
  bio?: string;
  avatar?: string;
  proMonthlyPrice?: number;
  eliteMonthlyPrice?: number;
}): TraderDashboardData {
  const store = getGlobalStore();
  const trader =
    store.traders.find((t) => t.id === input.traderId) ?? store.traders[0];

  if (input.bio) trader.bio = input.bio;
  if (input.avatar) trader.avatar = input.avatar;
  if (typeof input.proMonthlyPrice === 'number') {
    const proPlan = trader.plans.find((p) => p.tier === 'pro');
    if (proPlan) proPlan.monthlyPrice = input.proMonthlyPrice;
  }
  if (typeof input.eliteMonthlyPrice === 'number') {
    const elitePlan = trader.plans.find((p) => p.tier === 'elite');
    if (elitePlan) elitePlan.monthlyPrice = input.eliteMonthlyPrice;
  }

  return getTraderDashboardData(trader.id);
}

export function manageTraderFollower(input: {
  traderId: string;
  followerId: string;
  action: 'block' | 'unblock' | 'remove';
}): TraderDashboardData {
  const store = getGlobalStore();
  const list = store.managedFollowersByTrader.get(input.traderId) ?? [];

  if (input.action === 'remove') {
    store.managedFollowersByTrader.set(
      input.traderId,
      list.filter((f) => f.id !== input.followerId)
    );
  } else {
    store.managedFollowersByTrader.set(
      input.traderId,
      list.map((f) =>
        f.id === input.followerId
          ? { ...f, status: input.action === 'block' ? 'blocked' : 'active' }
          : f
      )
    );
  }

  return getTraderDashboardData(input.traderId);
}
