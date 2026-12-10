import { z } from 'zod';

export const copySettingsSchema = z
  .object({
    riskPerTradePct: z.number().min(0.1).max(2.0),
    maxDailyTrades: z.number().int().min(1).max(25),
    maxPositionLots: z.number().min(0.01).max(50),
    reverseSignals: z.boolean(),
    pauseDuringNews: z.boolean(),
  })
  .strict();

export const startCopySchema = z
  .object({
    masterTraderId: z.string().min(2).max(64),
    accountId: z.string().min(2).max(64),
    tier: z.enum(['free', 'pro', 'elite']),
    acceptedTerms: z.literal(true),
    settings: copySettingsSchema,
  })
  .strict();

export const stopCopySchema = z
  .object({
    relationshipId: z.string().min(2).max(64),
    closeAllPositions: z.boolean().default(false),
  })
  .strict();

export const pauseCopySchema = z
  .object({
    relationshipId: z.string().min(2).max(64),
  })
  .strict();

export const updateCopySettingsSchema = z
  .object({
    relationshipId: z.string().min(2).max(64),
    settings: copySettingsSchema,
  })
  .strict();

export const dispatchMasterTradeSchema = z
  .object({
    masterTraderId: z.string().min(2).max(64),
    action: z.enum(['OPEN', 'PARTIAL_CLOSE', 'UPDATE_SL_TP', 'CLOSE']),
    symbol: z.string().min(3).max(16).default('XAUUSD'),
    side: z.enum(['BUY', 'SELL']).default('BUY'),
    entryPrice: z.number().positive().default(3705.0),
    stopLoss: z.number().positive().default(3693.0),
    takeProfit: z.number().positive().default(3731.0),
    partialCloseRatio: z.number().min(0.1).max(0.9).optional(),
    simulateNewsWindow: z.boolean().optional(),
    simulateMarketClosed: z.boolean().optional(),
  })
  .strict();

export const traderApplicationSchema = z
  .object({
    name: z.string().min(2).max(80),
    email: z.string().email(),
    bio: z.string().min(15).max(600),
    location: z.string().min(2).max(80),
    yearsExperience: z.number().int().min(1).max(50),
    strategies: z.array(z.string().min(2).max(60)).min(1).max(8),
    myfxbookUrl: z
      .string()
      .url()
      .refine(
        (u) => u.startsWith('https://') || u.startsWith('http://'),
        'URL must use http(s)'
      ),
    statementFileName: z.string().min(3).max(120),
    statementSummary: z.string().min(5).max(300),
    proMonthlyPrice: z.number().min(19).max(500),
    eliteMonthlyPrice: z.number().min(49).max(1500),
    commissionSplitPct: z.number().min(10).max(35),
    acceptedAgreement: z.literal(true),
  })
  .strict();

export const reviewApplicationSchema = z
  .object({
    applicationId: z.string().min(2).max(64),
    decision: z.enum(['Approved', 'Rejected']),
    reviewerNote: z.string().min(3).max(300).optional(),
  })
  .strict();

export const traderDashboardUpdateSchema = z
  .object({
    bio: z.string().min(10).max(600).optional(),
    avatar: z.string().min(5).max(300).optional(),
    proMonthlyPrice: z.number().min(19).max(500).optional(),
    eliteMonthlyPrice: z.number().min(49).max(1500).optional(),
  })
  .strict();

export const manageFollowerSchema = z
  .object({
    followerId: z.string().min(2).max(64),
    action: z.enum(['block', 'unblock', 'remove']),
  })
  .strict();
