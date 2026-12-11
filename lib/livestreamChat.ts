import { generateAICompletion, extractJsonFromAI } from './aiProvider.ts';
import type {
  ChatBotConfig,
  LivestreamChatMessage,
  LivestreamDeskSnapshot,
  ReactionKind,
  StreamPlatform,
  StreamQuestionItem,
} from './livestreamTypes.ts';

const DEFAULT_PROFANITY_PATTERNS = [
  'scam',
  'rugpull',
  'pump and dump',
  'guaranteed 100%',
  'whatsapp me',
  'telegram signal',
  't.me/',
  'bit.ly/',
  'crypto giveaway',
];

const URL_SPAM_REGEX = /https?:\/\/[^\s]+/i;

export interface ModerationDecision {
  allowed: boolean;
  reason?: string;
  sanitizedMessage: string;
}

export function moderateChatMessage(
  rawMessage: string,
  config: ChatBotConfig
): ModerationDecision {
  const trimmed = rawMessage.trim().slice(0, 400);
  if (!trimmed) {
    return { allowed: false, reason: 'Empty message.', sanitizedMessage: '' };
  }

  if (!config.moderationEnabled) {
    return { allowed: true, sanitizedMessage: trimmed };
  }

  const lower = trimmed.toLowerCase();

  for (const term of [
    ...DEFAULT_PROFANITY_PATTERNS,
    ...config.blockedWords.map((w) => w.toLowerCase().trim()).filter(Boolean),
  ]) {
    if (lower.includes(term)) {
      return {
        allowed: false,
        reason: `Blocked by auto-mod (matched "${term}").`,
        sanitizedMessage: '[Message removed by PropPayouts Dashboard Auto-Mod]',
      };
    }
  }

  if (URL_SPAM_REGEX.test(trimmed)) {
    return {
      allowed: false,
      reason: 'External links are blocked in livestream chat.',
      sanitizedMessage: '[External link blocked]',
    };
  }

  return { allowed: true, sanitizedMessage: trimmed };
}

export type ParsedEngagementCommand =
  | { type: 'vote'; optionIndex: number }
  | { type: 'ask'; questionText: string }
  | { type: 'giveaway' }
  | { type: 'reaction'; kind: ReactionKind };

export function parseEngagementCommand(
  message: string,
  giveawayKeyword = '!giveaway'
): ParsedEngagementCommand | null {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();

  const voteMatch = lower.match(/^!vote\s+(\d{1,2})\b/);
  if (voteMatch?.[1]) {
    return { type: 'vote', optionIndex: Number(voteMatch[1]) };
  }

  if (lower.startsWith('!ask ')) {
    const q = trimmed.slice(5).trim();
    if (q.length >= 4) {
      return { type: 'ask', questionText: q };
    }
  }

  if (lower === giveawayKeyword.toLowerCase() || lower.startsWith(`${giveawayKeyword.toLowerCase()} `)) {
    return { type: 'giveaway' };
  }

  if (lower.startsWith('!fire')) return { type: 'reaction', kind: 'fire' };
  if (lower.startsWith('!rocket')) return { type: 'reaction', kind: 'rocket' };
  if (lower.startsWith('!gold')) return { type: 'reaction', kind: 'gold' };
  if (lower.startsWith('!target')) return { type: 'reaction', kind: 'target' };
  if (lower.startsWith('!bull')) return { type: 'reaction', kind: 'bull' };
  if (lower.startsWith('!clap')) return { type: 'reaction', kind: 'clap' };

  return null;
}

export function handleBotCommand(
  message: string,
  desk: LivestreamDeskSnapshot
): string | null {
  const trimmed = message.trim();
  if (!trimmed.startsWith('!')) return null;

  const command = trimmed.split(/\s+/)[0]?.toLowerCase() ?? '';
  const openPos = desk.openPositions[0];

  switch (command) {
    case '!rules':
    case '!ftmo':
      return 'Sergiu Murgescu FTMO Rules: Max risk 1.0% per trade, Max daily loss 5% ($5,000), Max overall DD 10%, Min 1:2 R:R, no holding high-impact CPI/FOMC spikes without protection.';
    case '!symbol':
    case '!pair':
      return `Primary instrument: ${desk.symbol} (Spot Gold) · Bid $${desk.bid.toFixed(
        2
      )} / Ask $${desk.ask.toFixed(2)} (${
        desk.changePercent >= 0 ? '+' : ''
      }${desk.changePercent.toFixed(2)}% 24h).`;
    case '!entry':
    case '!positions':
      if (!openPos) {
        return `No open positions right now on ${desk.symbol}. Watching liquidity around $${desk.mid.toFixed(
          2
        )} for next London/NY setup.`;
      }
      return `Active ${openPos.side} ${openPos.volumeLots.toFixed(2)} lots ${
        openPos.symbol
      } @ $${openPos.entryPrice.toFixed(2)} · Live P&L ${
        openPos.pnl >= 0 ? '+' : ''
      }$${openPos.pnl.toFixed(2)}.`;
    case '!pnl':
    case '!stats':
      return `Session Equity: $${desk.equity.toLocaleString('en-US', {
        minimumFractionDigits: 2,
      })} · Daily P&L: ${desk.dailyPnl >= 0 ? '+' : ''}$${desk.dailyPnl.toFixed(
        2
      )} / Target $${desk.dailyTarget.toFixed(0)} · Win Rate: ${desk.winRate.toFixed(
        1
      )}%.`;
    case '!help':
    case '!commands':
      return 'Commands: !symbol · !entry · !pnl · !rules · !vote <n> · !ask <question> · !giveaway · !fire · !rocket · @ai';
    default:
      return null;
  }
}

export async function generateLivestreamAiReply(input: {
  author: string;
  question: string;
  desk: LivestreamDeskSnapshot;
}): Promise<string> {
  const cleanQuestion = input.question.replace(/@ai/gi, '').trim();
  const promptText = cleanQuestion || input.question;

  const systemPrompt = [
    'You are the live trading broadcast co-host for Sergiu Murgescu on PropPayouts Dashboard (XAUUSD Spot Gold).',
    'Keep answers concise (1 to 2 sentences, max 220 characters so they fit cleanly on YouTube Live Chat).',
    'Base every level strictly on the live desk snapshot provided.',
    'Do not guarantee profits or give reckless financial advice.',
  ].join(' ');

  const userPrompt = `Viewer ${input.author} asks: "${promptText}"
Live Desk Context:
- Symbol: ${input.desk.symbol} Mid $${input.desk.mid.toFixed(2)} (Bid $${input.desk.bid.toFixed(
    2
  )} / Ask $${input.desk.ask.toFixed(2)})
- Equity: $${input.desk.equity.toFixed(2)} | Daily P&L: $${input.desk.dailyPnl.toFixed(2)}
- Open Positions: ${
    input.desk.openPositions.length > 0
      ? input.desk.openPositions
          .map(
            (p) =>
              `${p.side} ${p.volumeLots} lots @ ${p.entryPrice.toFixed(2)} (${p.pnl.toFixed(2)} USD)`
          )
          .join('; ')
      : 'Flat'
  }`;

  try {
    const result = await generateAICompletion({
      systemPrompt,
      userPrompt,
      maxTokens: 120,
    });
    return result.text.trim().replace(/\s+/g, ' ').slice(0, 220);
  } catch {
    return `${input.author}: ${input.desk.symbol} trading near $${input.desk.mid.toFixed(
      2
    )}. Watching support $${(input.desk.mid - 4.5).toFixed(
      2
    )} and liquidity resistance $${(input.desk.mid + 5.5).toFixed(
      2
    )} per Sergiu Murgescu desk plan.`;
  }
}

export async function generateQaSuggestedAnswer(
  question: StreamQuestionItem,
  desk: LivestreamDeskSnapshot
): Promise<{
  suggestedAnswer: string;
  supportingData: NonNullable<StreamQuestionItem['aiSupportingData']>;
}> {
  const support = Number((desk.mid - 4.8).toFixed(2));
  const resistance = Number((desk.mid + 6.2).toFixed(2));
  const bias: 'Bullish' | 'Bearish' | 'Neutral' =
    desk.changePercent > 0.15
      ? 'Bullish'
      : desk.changePercent < -0.15
      ? 'Bearish'
      : 'Neutral';

  const sparkline: number[] = [];
  for (let i = 0; i < 16; i += 1) {
    const drift = bias === 'Bullish' ? i * 0.35 : bias === 'Bearish' ? -i * 0.35 : 0;
    sparkline.push(
      Number((desk.mid - 3 + drift + Math.sin(i * 0.7) * 1.4).toFixed(2))
    );
  }

  try {
    const aiResp = await generateAICompletion({
      systemPrompt:
        'You assist Sergiu Murgescu during live Q&A on XAUUSD Spot Gold. Return strict JSON: {"answer": string (2-3 crisp institutional sentences), "confidence": number (60-95)}. Educational analysis only, not financial advice.',
      userPrompt: `Viewer (${question.author}) question: "${question.question}". Live XAUUSD Mid: $${desk.mid.toFixed(
        2
      )}, Support: $${support.toFixed(2)}, Resistance: $${resistance.toFixed(
        2
      )}, Daily P&L: $${desk.dailyPnl.toFixed(2)}.`,
      jsonMode: true,
      maxTokens: 220,
    });

    const parsed = extractJsonFromAI<{ answer?: string; confidence?: number }>(
      aiResp.text
    );
    return {
      suggestedAnswer:
        parsed?.answer?.trim() ||
        aiResp.text.trim().slice(0, 360),
      supportingData: {
        symbol: desk.symbol,
        spotMid: desk.mid,
        support,
        resistance,
        bias,
        confidence: Math.min(95, Math.max(60, Math.round(parsed?.confidence ?? 82))),
        sparkline,
      },
    };
  } catch {
    return {
      suggestedAnswer: `With XAUUSD trading at $${desk.mid.toFixed(
        2
      )} (${bias.toLowerCase()} intraday bias), watch institutional demand around $${support.toFixed(
        2
      )} and buy-side liquidity at $${resistance.toFixed(
        2
      )}. Always cap risk at 1% per FTMO rules.`,
      supportingData: {
        symbol: desk.symbol,
        spotMid: desk.mid,
        support,
        resistance,
        bias,
        confidence: 79,
        sparkline,
      },
    };
  }
}

export function buildBotMessage(
  message: string,
  platform: StreamPlatform = 'youtube',
  role: 'bot' | 'ai' = 'bot',
  tradeAttachmentId?: string
): LivestreamChatMessage {
  return {
    id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    platform,
    author: role === 'ai' ? 'Aurum AI Co-Host' : 'Sergiu Murgescu Desk Bot',
    role,
    message: message.slice(0, 260),
    timestamp: `${new Date().toISOString().slice(11, 16)} UTC`,
    badges: [role === 'ai' ? 'AI' : 'Bot'],
    tradeAttachmentId,
  };
}

export function formatViewerWelcome(viewerName: string): string {
  return `Welcome to Sergiu Murgescu's 24/7 XAUUSD Desk, ${viewerName}! Type !rules or !symbol for live desk levels.`;
}

export function formatTradeAlertChat(input: {
  action: 'opened' | 'closed';
  symbol: string;
  side: 'BUY' | 'SELL';
  volumeLots: number;
  price: number;
  pnl?: number;
}): string {
  if (input.action === 'opened') {
    return `TRADE ALERT: Sergiu Murgescu opened ${input.side} ${input.volumeLots.toFixed(
      2
    )} lots ${input.symbol} @ $${input.price.toFixed(2)}.`;
  }
  const pnlSign = (input.pnl ?? 0) >= 0 ? '+' : '';
  return `POSITION CLOSED: ${input.side} ${input.volumeLots.toFixed(2)} lots ${
    input.symbol
  } closed @ $${input.price.toFixed(2)} (${pnlSign}$${(input.pnl ?? 0).toFixed(
    2
  )}).`;
}

export function formatDailyPnlChat(desk: LivestreamDeskSnapshot): string {
  const sign = desk.dailyPnl >= 0 ? '+' : '';
  const pct =
    desk.dailyTarget > 0
      ? Math.round((desk.dailyPnl / desk.dailyTarget) * 100)
      : 0;
  return `DAILY PERFORMANCE UPDATE: Net ${sign}$${desk.dailyPnl.toFixed(
    2
  )} (${pct}% of $${desk.dailyTarget.toFixed(0)} target) · Equity $${desk.equity.toLocaleString(
    'en-US',
    { minimumFractionDigits: 2 }
  )}.`;
}
