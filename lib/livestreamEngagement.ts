import crypto from 'node:crypto';
import type {
  ContestTradeEntry,
  EngagementState,
  LivePoll,
  LivestreamDeskSnapshot,
  ReactionEvent,
  ReactionKind,
  ScheduleReminderRecord,
  ScheduledStreamSlot,
  StreamGiveaway,
  StreamPlatform,
  StreamQuestionItem,
  StreamSharedTrade,
  ViewerLeaderboardEntry,
} from './livestreamTypes.ts';

const REACTION_EMOJI_MAP: Record<ReactionKind, string> = {
  fire: '🔥',
  rocket: '🚀',
  gold: '🥇',
  target: '🎯',
  bull: '🐂',
  clap: '👏',
};

function createUpcomingSlotIso(daysAhead: number, hourUtc: number, minuteUtc = 0): string {
  const now = new Date();
  const target = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + daysAhead,
      hourUtc,
      minuteUtc,
      0,
      0
    )
  );
  if (target.getTime() <= Date.now() + 5 * 60_000 && daysAhead === 0) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  return target.toISOString();
}

export function createInitialEngagementState(
  desk: LivestreamDeskSnapshot
): EngagementState {
  const now = Date.now();
  const pollEnds = new Date(now + 5 * 60_000).toISOString();

  const initialPoll: LivePoll = {
    id: 'poll-initial-1',
    question: 'Next 4H XAUUSD liquidity sweep target before NY close?',
    options: [
      { index: 1, id: 'opt-1', label: 'Break $3,718 Buy-Side Highs', votes: 34 },
      { index: 2, id: 'opt-2', label: 'Sweep $3,692 Discount FVG', votes: 19 },
      { index: 3, id: 'opt-3', label: 'Consolidate $3,698–$3,708', votes: 11 },
    ],
    durationSec: 300,
    startedAt: new Date(now).toISOString(),
    endsAt: pollEnds,
    status: 'active',
    totalVotes: 64,
    voters: [],
  };

  const initialTrades: StreamSharedTrade[] = [
    {
      id: 'st-xau-1',
      symbol: 'XAUUSD',
      side: 'BUY',
      volumeLots: 1.0,
      entryPrice: Number((desk.mid - 0.8).toFixed(2)),
      stopLoss: Number((desk.mid - 6.5).toFixed(2)),
      takeProfit: Number((desk.mid + 12.2).toFixed(2)),
      rationale: '15m Bullish Order Block retest + NY session displacement above VWAP.',
      copiedCount: 27,
      status: 'active',
      createdAt: new Date(now - 18 * 60_000).toISOString(),
    },
    {
      id: 'st-xau-2',
      symbol: 'XAUUSD',
      side: 'SELL',
      volumeLots: 0.5,
      entryPrice: Number((desk.mid + 7.4).toFixed(2)),
      stopLoss: Number((desk.mid + 12.0).toFixed(2)),
      takeProfit: Number((desk.mid - 3.5).toFixed(2)),
      rationale: 'Liquidity fade limit order at upper daily imbalance.',
      copiedCount: 14,
      status: 'active',
      createdAt: new Date(now - 9 * 60_000).toISOString(),
    },
  ];

  const initialQuestions: StreamQuestionItem[] = [
    {
      id: 'qa-1',
      author: 'Alexandru M.',
      platform: 'youtube',
      question:
        'Sergiu, do you move SL to breakeven at 1:1 R:R or after the first 15m BOS?',
      status: 'featured',
      upvotes: 14,
      createdAt: new Date(now - 12 * 60_000).toISOString(),
      aiSuggestedAnswer:
        'Move stop to breakeven only after a confirmed 15m structural Break of Structure beyond the NY opening range to avoid normal liquidity wicks.',
      aiSupportingData: {
        symbol: 'XAUUSD',
        spotMid: desk.mid,
        support: Number((desk.mid - 4.8).toFixed(2)),
        resistance: Number((desk.mid + 6.2).toFixed(2)),
        bias: 'Bullish',
        confidence: 84,
        sparkline: [3699.4, 3700.6, 3700.1, 3701.8, 3703.2, 3704.1, 3705.0],
      },
    },
    {
      id: 'qa-2',
      author: 'Elena R.',
      platform: 'twitch',
      question: 'How do you size XAUUSD lots on a $100k FTMO account when SL is 50 pips?',
      status: 'queued',
      upvotes: 9,
      createdAt: new Date(now - 6 * 60_000).toISOString(),
    },
  ];

  const initialGiveaway: StreamGiveaway = {
    id: 'gw-1',
    title: 'New York Session Elite Pass Giveaway',
    prize: '1 Month PropPayouts Dashboard Elite + Copy Signals ($149 Value)',
    keyword: '!giveaway',
    status: 'open',
    entries: [
      {
        viewer: 'Marcus K.',
        platform: 'youtube',
        enteredAt: new Date(now - 15 * 60_000).toISOString(),
      },
      {
        viewer: 'Elena R.',
        platform: 'twitch',
        enteredAt: new Date(now - 11 * 60_000).toISOString(),
      },
      {
        viewer: 'Cristian V.',
        platform: 'youtube',
        enteredAt: new Date(now - 4 * 60_000).toISOString(),
      },
    ],
    createdAt: new Date(now - 20 * 60_000).toISOString(),
  };

  const initialContest: ContestTradeEntry[] = [
    {
      id: 'cnt-1',
      viewer: 'Mihai T.',
      platform: 'youtube',
      symbol: 'XAUUSD',
      side: 'BUY',
      returnPct: 4.85,
      pnlUsd: 2425.0,
      notes: 'London Open sweep of $3,684 -> $3,705 TP2',
      submittedAt: new Date(now - 3600_000 * 6).toISOString(),
    },
    {
      id: 'cnt-2',
      viewer: 'Marcus K.',
      platform: 'youtube',
      symbol: 'XAUUSD',
      side: 'BUY',
      returnPct: 3.42,
      pnlUsd: 1710.0,
      notes: '15m FVG continuation with 0.5% risk',
      submittedAt: new Date(now - 3600_000 * 14).toISOString(),
    },
    {
      id: 'cnt-3',
      viewer: 'Sofia L.',
      platform: 'twitch',
      symbol: 'XAUUSD',
      side: 'SELL',
      returnPct: 2.6,
      pnlUsd: 1300.0,
      notes: 'NY reversal fade off institutional supply',
      submittedAt: new Date(now - 3600_000 * 24).toISOString(),
    },
  ];

  const schedule: ScheduledStreamSlot[] = [
    {
      id: 'sch-london',
      title: 'London Session Liquidity Hunt (XAUUSD)',
      topic: 'Asian high/low sweeps, 15m order blocks, and DXY correlation levels.',
      session: 'London Open',
      dayLabel: 'Mon · Wed · Fri',
      startIso: createUpcomingSlotIso(0, 7, 30),
      durationMinutes: 120,
      host: 'Sergiu Murgescu',
      subscribersCount: 184,
    },
    {
      id: 'sch-ny',
      title: 'New York Open Institutional Order Flow',
      topic: 'Live 1m/5m execution window, FTMO risk sizing, and Q&A.',
      session: 'New York Open',
      dayLabel: 'Daily (Mon–Fri)',
      startIso: createUpcomingSlotIso(1, 13, 15),
      durationMinutes: 150,
      host: 'Sergiu Murgescu',
      subscribersCount: 312,
    },
    {
      id: 'sch-macro',
      title: 'US CPI / Fed Liquidity Reaction Desk',
      topic: 'Pre-news volatility plan, spread protection, and post-print retest entries.',
      session: 'Macro Release',
      dayLabel: 'Wednesday Macro',
      startIso: createUpcomingSlotIso(2, 13, 0),
      durationMinutes: 90,
      host: 'Sergiu Murgescu',
      subscribersCount: 249,
    },
    {
      id: 'sch-review',
      title: 'Weekly Contest Winners & Trade Review',
      topic: 'Full equity audit, subscriber trade breakdowns, and Elite giveaways.',
      session: 'Weekly Review',
      dayLabel: 'Sunday Briefing',
      startIso: createUpcomingSlotIso(4, 18, 0),
      durationMinutes: 90,
      host: 'Sergiu Murgescu',
      subscribersCount: 165,
    },
  ];

  const leaderboard: ViewerLeaderboardEntry[] = [
    {
      viewer: 'Mihai T.',
      platform: 'youtube',
      watchMinutes: 640,
      chatMessages: 84,
      copiedTradesCount: 12,
      copiedPnlUsd: 2425.0,
      score: 1890,
      badge: 'Top Copier',
      discountReward: '40% Off Elite',
    },
    {
      viewer: 'Marcus K.',
      platform: 'youtube',
      watchMinutes: 590,
      chatMessages: 112,
      copiedTradesCount: 9,
      copiedPnlUsd: 1710.0,
      score: 1680,
      badge: 'Desk VIP',
      discountReward: '30% Off Pro/Elite',
    },
    {
      viewer: 'Elena R.',
      platform: 'twitch',
      watchMinutes: 485,
      chatMessages: 96,
      copiedTradesCount: 7,
      copiedPnlUsd: 1180.5,
      score: 1410,
      badge: 'Active Voice',
      discountReward: '25% Off Pro',
    },
    {
      viewer: 'Alexandru M.',
      platform: 'youtube',
      watchMinutes: 420,
      chatMessages: 67,
      copiedTradesCount: 5,
      copiedPnlUsd: 890.0,
      score: 1120,
      badge: 'Gold Whale',
      discountReward: '20% Off Pro',
    },
  ];

  return {
    activePoll: initialPoll,
    pollHistory: [],
    sharedTrades: initialTrades,
    qaQueue: initialQuestions,
    giveaway: initialGiveaway,
    contestEntries: initialContest,
    reactionTotals: {
      fire: 142,
      rocket: 98,
      gold: 76,
      target: 64,
      bull: 51,
      clap: 43,
    },
    reactionSoundEnabled: true,
    recentReactions: [],
    schedule,
    reminders: [],
    leaderboard,
  };
}

export function refreshPollExpiration(engagement: EngagementState): void {
  const poll = engagement.activePoll;
  if (!poll || poll.status !== 'active') return;
  if (Date.now() >= Date.parse(poll.endsAt)) {
    const sorted = poll.options.slice().sort((a, b) => b.votes - a.votes);
    poll.status = 'ended';
    poll.winnerIndex = sorted[0]?.index;
  }
}

export function createPoll(
  engagement: EngagementState,
  input: { question: string; options: string[]; durationSec: 30 | 60 | 300 }
): LivePoll {
  if (engagement.activePoll) {
    const prev = engagement.activePoll;
    if (prev.status === 'active') {
      prev.status = 'ended';
      const sorted = prev.options.slice().sort((a, b) => b.votes - a.votes);
      prev.winnerIndex = sorted[0]?.index;
    }
    engagement.pollHistory = [prev, ...engagement.pollHistory].slice(0, 12);
  }

  const now = Date.now();
  const poll: LivePoll = {
    id: `poll-${now}`,
    question: input.question.trim().slice(0, 140),
    options: input.options.slice(0, 5).map((label, idx) => ({
      index: idx + 1,
      id: `opt-${idx + 1}`,
      label: label.trim().slice(0, 80),
      votes: 0,
    })),
    durationSec: input.durationSec,
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + input.durationSec * 1000).toISOString(),
    status: 'active',
    totalVotes: 0,
    voters: [],
  };

  engagement.activePoll = poll;
  return poll;
}

export function voteInPoll(
  engagement: EngagementState,
  input: { optionIndex: number; voter: string }
): { ok: boolean; reason?: string; poll: LivePoll | null } {
  refreshPollExpiration(engagement);
  const poll = engagement.activePoll;
  if (!poll || poll.status !== 'active') {
    return { ok: false, reason: 'No active poll right now.', poll };
  }

  const voterKey = input.voter.trim().toLowerCase();
  if (poll.voters.includes(voterKey)) {
    return { ok: false, reason: `${input.voter} has already voted in this poll.`, poll };
  }

  const option = poll.options.find((o) => o.index === input.optionIndex);
  if (!option) {
    return {
      ok: false,
      reason: `Invalid option #${input.optionIndex}. Pick 1-${poll.options.length}.`,
      poll,
    };
  }

  option.votes += 1;
  poll.totalVotes += 1;
  poll.voters.push(voterKey);
  return { ok: true, poll };
}

export function closeActivePoll(engagement: EngagementState): LivePoll | null {
  const poll = engagement.activePoll;
  if (!poll) return null;
  poll.status = 'ended';
  const sorted = poll.options.slice().sort((a, b) => b.votes - a.votes);
  poll.winnerIndex = sorted[0]?.index;
  return poll;
}

export function addSharedTradeSetup(
  engagement: EngagementState,
  input: {
    symbol: string;
    side: 'BUY' | 'SELL';
    volumeLots: number;
    entryPrice: number;
    stopLoss: number;
    takeProfit: number;
    rationale: string;
  }
): StreamSharedTrade {
  const trade: StreamSharedTrade = {
    id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    symbol: input.symbol.toUpperCase().slice(0, 10),
    side: input.side,
    volumeLots: Number(input.volumeLots.toFixed(2)),
    entryPrice: Number(input.entryPrice.toFixed(2)),
    stopLoss: Number(input.stopLoss.toFixed(2)),
    takeProfit: Number(input.takeProfit.toFixed(2)),
    rationale: input.rationale.trim().slice(0, 200),
    copiedCount: 0,
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  engagement.sharedTrades = [trade, ...engagement.sharedTrades].slice(0, 12);
  return trade;
}

export function bumpLeaderboardActivity(
  engagement: EngagementState,
  input: {
    viewer: string;
    platform: StreamPlatform;
    chatDelta?: number;
    watchDelta?: number;
    copiedDelta?: number;
    pnlDelta?: number;
  }
): void {
  const cleanName = input.viewer.trim();
  if (
    !cleanName ||
    cleanName.includes('Desk Bot') ||
    cleanName.includes('Co-Host')
  ) {
    return;
  }

  let entry = engagement.leaderboard.find(
    (e) => e.viewer.toLowerCase() === cleanName.toLowerCase()
  );

  if (!entry) {
    entry = {
      viewer: cleanName,
      platform: input.platform,
      watchMinutes: 15,
      chatMessages: 0,
      copiedTradesCount: 0,
      copiedPnlUsd: 0,
      score: 30,
      badge: 'Active Voice',
      discountReward: '15% Off Pro',
    };
    engagement.leaderboard.push(entry);
  }

  entry.watchMinutes += input.watchDelta ?? 2;
  entry.chatMessages += input.chatDelta ?? 0;
  entry.copiedTradesCount += input.copiedDelta ?? 0;
  entry.copiedPnlUsd = Number((entry.copiedPnlUsd + (input.pnlDelta ?? 0)).toFixed(2));
  entry.score = Math.round(
    entry.watchMinutes * 1.2 +
      entry.chatMessages * 6 +
      entry.copiedTradesCount * 45 +
      Math.max(0, entry.copiedPnlUsd * 0.2)
  );

  if (entry.copiedTradesCount >= 8) {
    entry.badge = 'Top Copier';
    entry.discountReward = '40% Off Elite';
  } else if (entry.score >= 1500) {
    entry.badge = 'Desk VIP';
    entry.discountReward = '30% Off Pro/Elite';
  } else if (entry.copiedPnlUsd >= 800) {
    entry.badge = 'Gold Whale';
    entry.discountReward = '25% Off Pro';
  }

  engagement.leaderboard.sort((a, b) => b.score - a.score);
  engagement.leaderboard = engagement.leaderboard.slice(0, 20);
}

export function spawnReactionEvent(
  engagement: EngagementState,
  input: { kind: ReactionKind; author: string; platform: StreamPlatform }
): ReactionEvent {
  engagement.reactionTotals[input.kind] += 1;
  const reaction: ReactionEvent = {
    id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: input.kind,
    emoji: REACTION_EMOJI_MAP[input.kind],
    author: input.author.trim().slice(0, 32) || 'Viewer',
    platform: input.platform,
    xPercent: 12 + Math.round(Math.random() * 76),
    createdAt: new Date().toISOString(),
  };

  engagement.recentReactions = [reaction, ...engagement.recentReactions].slice(
    0,
    24
  );
  return reaction;
}

export function createNewGiveaway(
  engagement: EngagementState,
  input: { title: string; prize: string; keyword?: string }
): StreamGiveaway {
  const giveaway: StreamGiveaway = {
    id: `gw-${Date.now()}`,
    title: input.title.trim().slice(0, 100),
    prize: input.prize.trim().slice(0, 120),
    keyword: (input.keyword?.trim() || '!giveaway').slice(0, 24),
    status: 'open',
    entries: [],
    createdAt: new Date().toISOString(),
  };
  engagement.giveaway = giveaway;
  return giveaway;
}

export function enterActiveGiveaway(
  engagement: EngagementState,
  input: { viewer: string; platform: StreamPlatform }
): { ok: boolean; reason?: string; giveaway: StreamGiveaway | null } {
  const gw = engagement.giveaway;
  if (!gw || gw.status !== 'open') {
    return { ok: false, reason: 'No open giveaway right now.', giveaway: gw };
  }
  const already = gw.entries.some(
    (e) => e.viewer.toLowerCase() === input.viewer.trim().toLowerCase()
  );
  if (already) {
    return {
      ok: false,
      reason: `${input.viewer} is already entered in ${gw.title}.`,
      giveaway: gw,
    };
  }
  gw.entries.push({
    viewer: input.viewer.trim().slice(0, 40),
    platform: input.platform,
    enteredAt: new Date().toISOString(),
  });
  return { ok: true, giveaway: gw };
}

export function drawRandomGiveawayWinner(
  engagement: EngagementState
): StreamGiveaway | null {
  const gw = engagement.giveaway;
  if (!gw || gw.entries.length === 0) return null;
  const winnerIdx = crypto.randomInt(0, gw.entries.length);
  const picked = gw.entries[winnerIdx]!;
  const claimCode = `AURUM-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  gw.status = 'drawn';
  gw.winner = {
    viewer: picked.viewer,
    platform: picked.platform,
    drawnAt: new Date().toISOString(),
    claimCode,
  };
  return gw;
}

export function upsertScheduleReminder(
  engagement: EngagementState,
  input: { slotId: string; email: string; timezone: string }
): ScheduleReminderRecord | null {
  const slot = engagement.schedule.find((s) => s.id === input.slotId);
  if (!slot) return null;

  const existing = engagement.reminders.find(
    (r) =>
      r.slotId === input.slotId &&
      r.email.toLowerCase() === input.email.toLowerCase()
  );
  if (existing) return existing;

  const rec: ScheduleReminderRecord = {
    id: `rem-${Date.now()}`,
    slotId: input.slotId,
    email: input.email.trim().toLowerCase(),
    timezone: input.timezone,
    createdAt: new Date().toISOString(),
  };
  engagement.reminders.push(rec);
  slot.subscribersCount += 1;
  return rec;
}
