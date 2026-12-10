import { z } from 'zod';

export const chatAttachmentSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  mimeType: z.string().regex(/^image\/(png|jpeg|jpg|webp|gif)$/i),
  dataUrl: z.string().min(10).max(6_000_000),
  sizeBytes: z.number().int().nonnegative().max(4_500_000),
});

export const tradingContextSchema = z.object({
  symbol: z.string().min(1).max(16),
  timeframe: z.string().min(1).max(8),
  quote: z.object({
    bid: z.number(),
    ask: z.number(),
    mid: z.number(),
    spread: z.number(),
    change24h: z.number(),
    changePercent24h: z.number(),
  }),
  account: z.object({
    balance: z.number(),
    equity: z.number(),
    marginUsed: z.number(),
    freeMargin: z.number(),
    marginLevel: z.number(),
    leverage: z.number(),
    tier: z.string(),
    unrealizedPnl: z.number(),
  }),
  openPositions: z
    .array(
      z.object({
        id: z.string(),
        symbol: z.string(),
        side: z.enum(['BUY', 'SELL']),
        volumeLots: z.number(),
        entryPrice: z.number(),
        currentPrice: z.number(),
        stopLoss: z.number().optional(),
        takeProfit: z.number().optional(),
        pnl: z.number(),
      })
    )
    .max(50),
  recentTrades: z
    .array(
      z.object({
        id: z.string(),
        symbol: z.string(),
        side: z.enum(['BUY', 'SELL']),
        volumeLots: z.number(),
        entryPrice: z.number(),
        closedPrice: z.number(),
        realizedPnl: z.number(),
        closedAt: z.string().optional(),
      })
    )
    .max(50),
});

export const sendChatSchema = z.object({
  message: z.string().max(4000).default(''),
  conversationId: z.string().min(1).max(80).optional(),
  attachments: z.array(chatAttachmentSchema).max(3).optional(),
  context: tradingContextSchema.optional(),
  regenerateMessageId: z.string().min(1).max(80).optional(),
});

export const createConversationSchema = z.object({
  title: z.string().min(1).max(80).optional(),
});
