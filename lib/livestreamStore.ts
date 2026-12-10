import fs from 'node:fs';
import {
  addTradeChapter,
  createInitialRecordingState,
  detectHighlightMoments,
} from './streamRecording.ts';
import {
  buildBotMessage,
  formatDailyPnlChat,
  formatTradeAlertChat,
  formatViewerWelcome,
  generateLivestreamAiReply,
  generateQaSuggestedAnswer,
  handleBotCommand,
  moderateChatMessage,
  parseEngagementCommand,
} from './livestreamChat.ts';
import {
  addSharedTradeSetup,
  bumpLeaderboardActivity,
  closeActivePoll,
  createInitialEngagementState,
  createNewGiveaway,
  createPoll,
  drawRandomGiveawayWinner,
  enterActiveGiveaway,
  refreshPollExpiration,
  spawnReactionEvent,
  upsertScheduleReminder,
  voteInPoll,
} from './livestreamEngagement.ts';
import {
  getInitialMultiStreamTargets,
  normalizeUnifiedChatMessage,
  updateMultiStreamTarget,
} from './multiStream.ts';
import {
  createAndBindYouTubeBroadcast,
  getYouTubeConnectionStatus,
  getYouTubeLiveChatMessages,
  getYouTubeLiveStreamHealth,
  postYouTubeLiveChatMessage,
  transitionYouTubeBroadcast,
  updateYouTubeBroadcastDetails,
} from './youtube.ts';
import type {
  ChatBotConfig,
  ContestTradeEntry,
  LivestreamChatMessage,
  LivestreamDeskSnapshot,
  LivestreamStateSnapshot,
  OverlayVisibilitySettings,
  OverlayWidgetConfig,
  OverlayWidgetId,
  ReactionEvent,
  ReactionKind,
  StreamAlertEvent,
  StreamAlertKind,
  StreamAlertSettings,
  StreamPlatform,
  StreamPrivacy,
  StreamQuestionItem,
  ViewerAnalyticsPoint,
} from './livestreamTypes.ts';

const LIVESTREAM_DB_PATH = '/tmp/aurumdesk-livestream-db.json';

export const DEFAULT_OVERLAY_WIDGETS: OverlayWidgetConfig[] = [
  {
    id: 'chart',
    title: 'XAUUSD Live Chart & Spot',
    visible: true,
    xPct: 2,
    yPct: 4,
    wPct: 58,
    hPct: 54,
  },
  {
    id: 'pnl',
    title: 'Session P&L & FTMO Gauge',
    visible: true,
    xPct: 62,
    yPct: 4,
    wPct: 36,
    hPct: 22,
  },
  {
    id: 'positions',
    title: 'Active Positions',
    visible: true,
    xPct: 2,
    yPct: 61,
    wPct: 44,
    hPct: 35,
  },
  {
    id: 'trades',
    title: 'Recent Executions',
    visible: true,
    xPct: 48,
    yPct: 61,
    wPct: 24,
    hPct: 35,
  },
  {
    id: 'chat',
    title: 'Multi-Platform Live Chat',
    visible: true,
    xPct: 74,
    yPct: 29,
    wPct: 24,
    hPct: 67,
  },
  {
    id: 'alerts',
    title: 'Stream Alerts HUD',
    visible: true,
    xPct: 31,
    yPct: 4,
    wPct: 38,
    hPct: 14,
  },
  {
    id: 'poll',
    title: 'Live Audience Poll',
    visible: true,
    xPct: 2,
    yPct: 36,
    wPct: 26,
    hPct: 22,
  },
  {
    id: 'qa',
    title: 'Featured Q&A Question',
    visible: true,
    xPct: 30,
    yPct: 36,
    wPct: 30,
    hPct: 22,
  },
  {
    id: 'leaderboard',
    title: 'Top Viewers Leaderboard',
    visible: false,
    xPct: 62,
    yPct: 28,
    wPct: 22,
    hPct: 28,
  },
];

const INITIAL_ANALYTICS_SERIES: ViewerAnalyticsPoint[] = [
  { time: '10:00', viewers: 142, chatPerMin: 9 },
  { time: '10:30', viewers: 215, chatPerMin: 14 },
  { time: '11:00', viewers: 288, chatPerMin: 19 },
  { time: '11:30', viewers: 364, chatPerMin: 26 },
  { time: '12:00', viewers: 418, chatPerMin: 31 },
  { time: '12:30', viewers: 462, chatPerMin: 35 },
  { time: '13:00', viewers: 504, chatPerMin: 42 },
];

const INITIAL_DESK_SNAPSHOT: LivestreamDeskSnapshot = {
  symbol: 'XAUUSD',
  bid: 3704.88,
  ask: 3705.12,
  mid: 3705.0,
  changePercent: 0.59,
  balance: 124850,
  equity: 126140.25,
  dailyPnl: 1290.25,
  dailyTarget: 2000,
  winRate: 68.4,
  openPositions: [
    {
      id: 'pos-live-1',
      symbol: 'XAUUSD',
      side: 'BUY',
      volumeLots: 1.5,
      entryPrice: 3698.56,
      currentPrice: 3705.0,
      pnl: 966.0,
    },
    {
      id: 'pos-live-2',
      symbol: 'XAUUSD',
      side: 'BUY',
      volumeLots: 0.5,
      entryPrice: 3698.51,
      currentPrice: 3705.0,
      pnl: 324.25,
    },
  ],
  recentTrades: [
    {
      id: 'tr-1',
      symbol: 'XAUUSD',
      side: 'BUY',
      volumeLots: 1.0,
      pnl: 1140.0,
      closedAt: '11:45 UTC',
    },
    {
      id: 'tr-2',
      symbol: 'XAUUSD',
      side: 'SELL',
      volumeLots: 0.75,
      pnl: 622.5,
      closedAt: '10:12 UTC',
    },
    {
      id: 'tr-3',
      symbol: 'XAUUSD',
      side: 'BUY',
      volumeLots: 0.5,
      pnl: -265.0,
      closedAt: '09:05 UTC',
    },
  ],
};

function createInitialState(): LivestreamStateSnapshot {
  return {
    youtubeConnection: getYouTubeConnectionStatus(),
    broadcast: {
      title: '24/7 XAUUSD Live Trading Desk · Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate',
      description:
        'Live 24/7 Spot Gold (XAUUSD) institutional liquidity analysis, SMC setups, and disciplined FTMO risk management with Sergiu Murgescu.',
      categoryId: '27',
      privacy: 'public',
      status: 'offline',
      chatEnabled: true,
      viewersCount: 418,
      peakViewers: 504,
      avgWatchMinutes: 28.4,
      chatMessageCount: 186,
      health: {
        healthStatus: 'offline',
        bitrateKbps: 6000,
        fps: 60,
        droppedFrames: 0,
        resolution: '1920x1080',
        ingestionAddress: 'rtmp://a.rtmp.youtube.com/live2',
        streamKeyMasked: 'Connect YouTube to bind stream key',
        hasStreamKey: false,
        healthIssues: [],
        lastCheckedAt: new Date().toISOString(),
      },
    },
    overlaySettings: {
      showChart: true,
      showPositions: true,
      showPnl: true,
      showChat: true,
      showTrades: true,
      showAlerts: true,
      showPolls: true,
      showQa: true,
      showLeaderboard: false,
      showReactions: true,
    },
    overlayWidgets: DEFAULT_OVERLAY_WIDGETS.map((w) => ({ ...w })),
    alertSettings: {
      enabled: true,
      soundEnabled: true,
      animationStyle: 'gold-pulse',
      durationMs: 6000,
      onTradeOpen: true,
      onTradeClose: true,
      onDailyTarget: true,
      onSubscriber: true,
    },
    recentAlerts: [],
    chatMessages: [
      {
        id: 'ls-sys-1',
        platform: 'desk',
        author: 'Sergiu Murgescu Desk Bot',
        role: 'bot',
        message:
          '24/7 XAUUSD Broadcast HUD online. Viewers can use !symbol, !entry, !pnl, !rules, !vote <n>, !ask <question>, !giveaway, !fire, or @ai.',
        timestamp: '12:00 UTC',
        badges: ['Bot'],
      },
      {
        id: 'ls-yt-1',
        platform: 'youtube',
        author: 'Marcus K.',
        role: 'viewer',
        message: '!symbol',
        timestamp: '12:04 UTC',
        badges: ['YT'],
      },
      {
        id: 'ls-bot-1',
        platform: 'youtube',
        author: 'Sergiu Murgescu Desk Bot',
        role: 'bot',
        message:
          'Primary instrument: XAUUSD (Spot Gold) · Bid $3,704.88 / Ask $3,705.12 (+0.59% 24h).',
        timestamp: '12:04 UTC',
        badges: ['Bot'],
      },
    ],
    botConfig: {
      enabled: true,
      welcomeNewViewers: true,
      autoTradeAlerts: true,
      autoDailyPnlUpdates: true,
      aiQaEnabled: true,
      moderationEnabled: true,
      blockedWords: ['rugpull', 'whatsapp', 'telegram signal'],
    },
    analyticsSeries: INITIAL_ANALYTICS_SERIES,
    recording: createInitialRecordingState(),
    multiStreamTargets: getInitialMultiStreamTargets(),
    deskSnapshot: INITIAL_DESK_SNAPSHOT,
    engagement: createInitialEngagementState(INITIAL_DESK_SNAPSHOT),
    updatedAt: new Date().toISOString(),
  };
}

export interface LivestreamWsEvent {
  type:
    | 'livestream:state'
    | 'livestream:chat'
    | 'livestream:alert'
    | 'livestream:health'
    | 'livestream:reaction';
  payload: unknown;
  timestamp: string;
}

const globalLivestream = globalThis as typeof globalThis & {
  __aurumLivestreamState?: LivestreamStateSnapshot;
  __aurumLivestreamBroadcaster?: (event: LivestreamWsEvent) => void;
  __aurumYouTubeNextChatPageToken?: string;
};

function ensureStateShape(state: LivestreamStateSnapshot): LivestreamStateSnapshot {
  state.youtubeConnection = getYouTubeConnectionStatus();
  if (!state.engagement) {
    state.engagement = createInitialEngagementState(state.deskSnapshot);
  }
  refreshPollExpiration(state.engagement);

  const prevOverlay: Partial<OverlayVisibilitySettings> =
    state.overlaySettings ?? {};
  state.overlaySettings = {
    showChart: true,
    showPositions: true,
    showPnl: true,
    showChat: true,
    showTrades: true,
    showAlerts: true,
    showPolls: true,
    showQa: true,
    showLeaderboard: false,
    showReactions: true,
    ...prevOverlay,
  };

  for (const def of DEFAULT_OVERLAY_WIDGETS) {
    if (!state.overlayWidgets.some((w) => w.id === def.id)) {
      state.overlayWidgets.push({ ...def });
    }
  }
  return state;
}

function loadState(): LivestreamStateSnapshot {
  if (globalLivestream.__aurumLivestreamState) {
    return ensureStateShape(globalLivestream.__aurumLivestreamState);
  }

  try {
    if (fs.existsSync(LIVESTREAM_DB_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(LIVESTREAM_DB_PATH, 'utf8')
      ) as LivestreamStateSnapshot;
      const hydrated = ensureStateShape(parsed);
      globalLivestream.__aurumLivestreamState = hydrated;
      return hydrated;
    }
  } catch {
    // Fallback to clean initial state
  }

  const initial = createInitialState();
  globalLivestream.__aurumLivestreamState = initial;
  persistState(initial);
  return initial;
}

function persistState(state: LivestreamStateSnapshot): void {
  state.updatedAt = new Date().toISOString();
  state.youtubeConnection = getYouTubeConnectionStatus();
  globalLivestream.__aurumLivestreamState = state;
  try {
    fs.writeFileSync(LIVESTREAM_DB_PATH, JSON.stringify(state, null, 2));
  } catch {
    // Best-effort tmp persistence
  }
}

export function registerLivestreamBroadcaster(
  cb: (event: LivestreamWsEvent) => void
): void {
  globalLivestream.__aurumLivestreamBroadcaster = cb;
}

function emitWs(
  type: LivestreamWsEvent['type'],
  payload: unknown
): void {
  globalLivestream.__aurumLivestreamBroadcaster?.({
    type,
    payload,
    timestamp: new Date().toISOString(),
  });
}

export function getLivestreamState(): LivestreamStateSnapshot {
  return loadState();
}

export function syncDeskSnapshot(
  patch: Partial<LivestreamDeskSnapshot>
): LivestreamStateSnapshot {
  const state = loadState();
  state.deskSnapshot = {
    ...state.deskSnapshot,
    ...patch,
    openPositions: patch.openPositions ?? state.deskSnapshot.openPositions,
    recentTrades: patch.recentTrades ?? state.deskSnapshot.recentTrades,
  };
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function updateOverlayConfig(input: {
  overlaySettings?: Partial<OverlayVisibilitySettings>;
  overlayWidgets?: OverlayWidgetConfig[];
  resetLayout?: boolean;
  alertSettings?: Partial<StreamAlertSettings>;
}): LivestreamStateSnapshot {
  const state = loadState();

  if (input.overlaySettings) {
    state.overlaySettings = {
      ...state.overlaySettings,
      ...input.overlaySettings,
    };

    const visibilityMap: Record<OverlayWidgetId, boolean> = {
      chart: state.overlaySettings.showChart,
      positions: state.overlaySettings.showPositions,
      pnl: state.overlaySettings.showPnl,
      chat: state.overlaySettings.showChat,
      trades: state.overlaySettings.showTrades,
      alerts: state.overlaySettings.showAlerts,
      poll: state.overlaySettings.showPolls,
      qa: state.overlaySettings.showQa,
      leaderboard: state.overlaySettings.showLeaderboard,
    };

    state.overlayWidgets = state.overlayWidgets.map((w) => ({
      ...w,
      visible: visibilityMap[w.id],
    }));
  }

  if (input.resetLayout) {
    state.overlayWidgets = DEFAULT_OVERLAY_WIDGETS.map((w) => ({ ...w }));
    state.overlaySettings = {
      showChart: true,
      showPositions: true,
      showPnl: true,
      showChat: true,
      showTrades: true,
      showAlerts: true,
      showPolls: true,
      showQa: true,
      showLeaderboard: false,
      showReactions: true,
    };
  } else if (input.overlayWidgets) {
    state.overlayWidgets = input.overlayWidgets.map((w) => ({
      ...w,
      xPct: Math.max(0, Math.min(92, w.xPct)),
      yPct: Math.max(0, Math.min(92, w.yPct)),
      wPct: Math.max(14, Math.min(98, w.wPct)),
      hPct: Math.max(10, Math.min(96, w.hPct)),
    }));
  }

  if (input.alertSettings) {
    state.alertSettings = {
      ...state.alertSettings,
      ...input.alertSettings,
    };
  }

  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function triggerStreamAlert(input: {
  kind: StreamAlertKind;
  title?: string;
  message?: string;
  symbol?: string;
  side?: 'BUY' | 'SELL';
  volumeLots?: number;
  pnl?: number;
  subscriberName?: string;
}): { alert: StreamAlertEvent; state: LivestreamStateSnapshot } {
  const state = loadState();
  const desk = state.deskSnapshot;

  let defaultTitle = 'Trade Execution';
  let defaultMsg = `Executed ${desk.symbol} setup on Sergiu Murgescu Desk.`;

  if (input.kind === 'trade_open') {
    const side = input.side ?? 'BUY';
    const lots = input.volumeLots ?? 1.0;
    defaultTitle = `New ${side} Position Opened`;
    defaultMsg = `${side} ${lots.toFixed(2)} lots ${
      input.symbol ?? desk.symbol
    } @ $${desk.mid.toFixed(2)}`;
  } else if (input.kind === 'trade_close') {
    const pnl = input.pnl ?? 1140.25;
    defaultTitle = pnl >= 0 ? 'Position Closed in Profit' : 'Stop Loss Triggered';
    defaultMsg = `${input.symbol ?? desk.symbol} ${
      input.side ?? 'BUY'
    } closed (${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)})`;
  } else if (input.kind === 'daily_target') {
    defaultTitle = 'Daily Profit Target Reached';
    defaultMsg = `Sergiu Murgescu Desk hit +$${(
      input.pnl ?? desk.dailyTarget
    ).toFixed(2)} daily FTMO goal!`;
  } else if (input.kind === 'subscriber') {
    const name = input.subscriberName || 'Alexandru M.';
    defaultTitle = 'New YouTube Subscriber';
    defaultMsg = `Thank you ${name} for subscribing to Sergiu Murgescu Live Desk!`;
  }

  const alert: StreamAlertEvent = {
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: input.kind,
    title: input.title || defaultTitle,
    message: input.message || defaultMsg,
    symbol: input.symbol ?? desk.symbol,
    side: input.side,
    volumeLots: input.volumeLots,
    pnl: input.pnl,
    subscriberName: input.subscriberName,
    createdAt: new Date().toISOString(),
  };

  state.recentAlerts = [alert, ...state.recentAlerts].slice(0, 20);

  // Forward automated trade/subscriber alert to livestream chat when enabled
  if (state.botConfig.enabled) {
    let chatNotice: string | null = null;
    if (input.kind === 'trade_open' && state.botConfig.autoTradeAlerts) {
      chatNotice = formatTradeAlertChat({
        action: 'opened',
        symbol: alert.symbol || 'XAUUSD',
        side: input.side ?? 'BUY',
        volumeLots: input.volumeLots ?? 1.0,
        price: desk.mid,
      });
    } else if (
      input.kind === 'trade_close' &&
      state.botConfig.autoTradeAlerts
    ) {
      chatNotice = formatTradeAlertChat({
        action: 'closed',
        symbol: alert.symbol || 'XAUUSD',
        side: input.side ?? 'BUY',
        volumeLots: input.volumeLots ?? 1.0,
        price: desk.mid,
        pnl: input.pnl ?? 1140.25,
      });
    } else if (
      input.kind === 'daily_target' &&
      state.botConfig.autoDailyPnlUpdates
    ) {
      chatNotice = formatDailyPnlChat(desk);
    } else if (
      input.kind === 'subscriber' &&
      state.botConfig.welcomeNewViewers
    ) {
      chatNotice = formatViewerWelcome(
        input.subscriberName || 'New Subscriber'
      );
    }

    if (chatNotice) {
      const botMsg = buildBotMessage(chatNotice, 'youtube', 'bot');
      state.chatMessages = [...state.chatMessages, botMsg].slice(-120);
      state.broadcast.chatMessageCount += 1;
      emitWs('livestream:chat', botMsg);

      if (
        state.broadcast.liveChatId &&
        state.youtubeConnection.connected &&
        state.broadcast.status === 'live'
      ) {
        postYouTubeLiveChatMessage(state.broadcast.liveChatId, chatNotice).catch(
          () => undefined
        );
      }
    }
  }

  // Record automatic chapter marker when recording is active
  if (
    state.recording.status === 'recording' &&
    (input.kind === 'trade_open' ||
      input.kind === 'trade_close' ||
      input.kind === 'daily_target')
  ) {
    state.recording = addTradeChapter(state.recording, {
      label: `${alert.title}: ${alert.message}`,
      category: input.kind === 'daily_target' ? 'target' : 'trade',
    });
  }

  persistState(state);
  emitWs('livestream:alert', alert);
  emitWs('livestream:state', state);
  return { alert, state };
}

export async function processIncomingChatMessage(input: {
  author: string;
  message: string;
  platform: StreamPlatform;
  role?: 'host' | 'ai' | 'bot' | 'mod' | 'viewer';
  isNewViewer?: boolean;
}): Promise<{
  posted: LivestreamChatMessage;
  botReplies: LivestreamChatMessage[];
  state: LivestreamStateSnapshot;
}> {
  const state = loadState();
  const moderation = moderateChatMessage(input.message, state.botConfig);

  const userMsg = normalizeUnifiedChatMessage({
    platform: input.platform,
    author: input.author,
    message: moderation.allowed ? moderation.sanitizedMessage : input.message,
    role: input.role ?? 'viewer',
  });

  if (!moderation.allowed) {
    userMsg.blocked = true;
    userMsg.moderationReason = moderation.reason;
  }

  const botReplies: LivestreamChatMessage[] = [];
  state.chatMessages = [...state.chatMessages, userMsg].slice(-120);
  state.broadcast.chatMessageCount += 1;
  emitWs('livestream:chat', userMsg);

  if (moderation.allowed) {
    bumpLeaderboardActivity(state.engagement, {
      viewer: userMsg.author,
      platform: input.platform,
      chatDelta: 1,
      watchDelta: 2,
    });
  }

  if (moderation.allowed && state.botConfig.enabled) {
    if (input.isNewViewer && state.botConfig.welcomeNewViewers) {
      const welcomeMsg = buildBotMessage(
        formatViewerWelcome(userMsg.author),
        input.platform,
        'bot'
      );
      botReplies.push(welcomeMsg);
    }

    const engCmd = parseEngagementCommand(
      moderation.sanitizedMessage,
      state.engagement.giveaway?.keyword || '!giveaway'
    );

    if (engCmd?.type === 'vote') {
      const voteRes = voteInPoll(state.engagement, {
        optionIndex: engCmd.optionIndex,
        voter: userMsg.author,
      });
      if (voteRes.ok && voteRes.poll) {
        const chosen = voteRes.poll.options.find(
          (o) => o.index === engCmd.optionIndex
        );
        botReplies.push(
          buildBotMessage(
            `${userMsg.author} voted #${engCmd.optionIndex} (${
              chosen?.label ?? ''
            }) · Total votes: ${voteRes.poll.totalVotes}.`,
            input.platform,
            'bot'
          )
        );
      } else if (voteRes.reason) {
        botReplies.push(
          buildBotMessage(voteRes.reason, input.platform, 'bot')
        );
      }
    } else if (engCmd?.type === 'ask') {
      const qItem: StreamQuestionItem = {
        id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        author: userMsg.author,
        platform: input.platform,
        question: engCmd.questionText.slice(0, 260),
        status: 'queued',
        upvotes: 1,
        createdAt: new Date().toISOString(),
      };
      state.engagement.qaQueue = [qItem, ...state.engagement.qaQueue].slice(0, 40);
      botReplies.push(
        buildBotMessage(
          `Q&A Queued for Sergiu Murgescu from ${userMsg.author}: "${qItem.question.slice(
            0,
            110
          )}"`,
          input.platform,
          'bot'
        )
      );
    } else if (engCmd?.type === 'giveaway') {
      const gwRes = enterActiveGiveaway(state.engagement, {
        viewer: userMsg.author,
        platform: input.platform,
      });
      if (gwRes.ok && gwRes.giveaway) {
        botReplies.push(
          buildBotMessage(
            `${userMsg.author} entered "${gwRes.giveaway.title}"! (${gwRes.giveaway.entries.length} entries)`,
            input.platform,
            'bot'
          )
        );
      } else if (gwRes.reason) {
        botReplies.push(buildBotMessage(gwRes.reason, input.platform, 'bot'));
      }
    } else if (engCmd?.type === 'reaction') {
      const rx = spawnReactionEvent(state.engagement, {
        kind: engCmd.kind,
        author: userMsg.author,
        platform: input.platform,
      });
      emitWs('livestream:reaction', rx);
    } else {
      const commandReply = handleBotCommand(
        moderation.sanitizedMessage,
        state.deskSnapshot
      );
      if (commandReply) {
        botReplies.push(buildBotMessage(commandReply, input.platform, 'bot'));
      } else if (
        state.botConfig.aiQaEnabled &&
        (moderation.sanitizedMessage.toLowerCase().includes('@ai') ||
          moderation.sanitizedMessage.trim().endsWith('?')) &&
        userMsg.role === 'viewer'
      ) {
        const aiText = await generateLivestreamAiReply({
          author: userMsg.author,
          question: moderation.sanitizedMessage,
          desk: state.deskSnapshot,
        });
        botReplies.push(buildBotMessage(aiText, input.platform, 'ai'));
      }
    }
  }

  for (const reply of botReplies) {
    state.chatMessages = [...state.chatMessages, reply].slice(-120);
    state.broadcast.chatMessageCount += 1;
    emitWs('livestream:chat', reply);

    if (
      state.broadcast.liveChatId &&
      state.youtubeConnection.connected &&
      state.broadcast.status === 'live'
    ) {
      postYouTubeLiveChatMessage(
        state.broadcast.liveChatId,
        reply.message
      ).catch(() => undefined);
    }
  }

  persistState(state);
  emitWs('livestream:state', state);
  return { posted: userMsg, botReplies, state };
}

export function updateChatBotConfig(
  patch: Partial<ChatBotConfig>
): LivestreamStateSnapshot {
  const state = loadState();
  state.botConfig = {
    ...state.botConfig,
    ...patch,
    blockedWords: patch.blockedWords ?? state.botConfig.blockedWords,
  };
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export async function configureAndSaveBroadcast(input: {
  title: string;
  description: string;
  categoryId: string;
  privacy: StreamPrivacy;
  chatEnabled?: boolean;
  createOnYouTube?: boolean;
}): Promise<LivestreamStateSnapshot> {
  const state = loadState();
  state.broadcast.title = input.title.trim();
  state.broadcast.description = input.description.trim();
  state.broadcast.categoryId = input.categoryId;
  state.broadcast.privacy = input.privacy;
  if (input.chatEnabled !== undefined) {
    state.broadcast.chatEnabled = input.chatEnabled;
  }

  const ytConn = getYouTubeConnectionStatus();
  if (input.createOnYouTube || ytConn.connected) {
    if (state.broadcast.broadcastId && !input.createOnYouTube) {
      await updateYouTubeBroadcastDetails({
        broadcastId: state.broadcast.broadcastId,
        title: state.broadcast.title,
        description: state.broadcast.description,
        privacy: state.broadcast.privacy,
        categoryId: state.broadcast.categoryId,
      });
    } else if (input.createOnYouTube) {
      const created = await createAndBindYouTubeBroadcast({
        title: state.broadcast.title,
        description: state.broadcast.description,
        privacy: state.broadcast.privacy,
        categoryId: state.broadcast.categoryId,
      });
      state.broadcast.broadcastId = created.broadcastId;
      state.broadcast.streamId = created.streamId;
      state.broadcast.liveChatId = created.liveChatId;
      state.broadcast.watchUrl = created.watchUrl;
      state.broadcast.status = created.status;
      state.broadcast.health = {
        ...state.broadcast.health,
        ingestionAddress: created.ingestionAddress,
        streamKeyMasked: created.streamKeyMasked,
        hasStreamKey: true,
        lastCheckedAt: new Date().toISOString(),
      };
      state.multiStreamTargets = state.multiStreamTargets.map((t) =>
        t.platform === 'youtube'
          ? {
              ...t,
              rtmpUrl: created.ingestionAddress,
              streamKeyMasked: created.streamKeyMasked,
              hasStreamKey: true,
            }
          : t
      );
    }
  }

  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export async function transitionBroadcastState(input: {
  action: 'start' | 'testing' | 'stop';
}): Promise<LivestreamStateSnapshot> {
  const state = loadState();
  const ytConn = getYouTubeConnectionStatus();

  if (ytConn.connected && state.broadcast.broadcastId) {
    const ytTarget =
      input.action === 'start'
        ? 'live'
        : input.action === 'testing'
        ? 'testing'
        : 'complete';

    const result = await transitionYouTubeBroadcast(
      state.broadcast.broadcastId,
      ytTarget
    );
    if (result.liveChatId) {
      state.broadcast.liveChatId = result.liveChatId;
    }
  }

  if (input.action === 'start') {
    state.broadcast.status = 'live';
    state.broadcast.startedAt = new Date().toISOString();
    state.broadcast.health.healthStatus = 'good';
    state.broadcast.health.bitrateKbps = 6200;
    state.broadcast.health.fps = 60;
    state.multiStreamTargets = state.multiStreamTargets.map((t) =>
      t.enabled ? { ...t, status: 'streaming' } : t
    );
  } else if (input.action === 'testing') {
    state.broadcast.status = 'testing';
    state.broadcast.health.healthStatus = 'ok';
  } else {
    state.broadcast.status = 'offline';
    state.broadcast.startedAt = undefined;
    state.broadcast.health.healthStatus = 'offline';
    state.broadcast.health.bitrateKbps = 0;
    state.multiStreamTargets = state.multiStreamTargets.map((t) => ({
      ...t,
      status: 'standby',
    }));
  }

  state.broadcast.health.lastCheckedAt = new Date().toISOString();
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export async function refreshBroadcastHealthAndChat(): Promise<LivestreamStateSnapshot> {
  const state = loadState();
  const ytConn = getYouTubeConnectionStatus();

  if (ytConn.connected && state.broadcast.streamId) {
    const health = await getYouTubeLiveStreamHealth(
      state.broadcast.streamId,
      state.broadcast.broadcastId
    );
    state.broadcast.health.healthStatus = health.healthStatus;
    state.broadcast.health.healthIssues = health.issues;
    state.broadcast.health.lastCheckedAt = new Date().toISOString();

    if (health.concurrentViewers !== undefined) {
      state.broadcast.viewersCount = health.concurrentViewers;
      state.broadcast.peakViewers = Math.max(
        state.broadcast.peakViewers,
        health.concurrentViewers
      );
    }

    if (state.broadcast.liveChatId) {
      const chatFeed = await getYouTubeLiveChatMessages(
        state.broadcast.liveChatId,
        globalLivestream.__aurumYouTubeNextChatPageToken
      );
      globalLivestream.__aurumYouTubeNextChatPageToken = chatFeed.nextPageToken;
      for (const ytMsg of chatFeed.messages) {
        if (!state.chatMessages.some((m) => m.id === ytMsg.id)) {
          await processIncomingChatMessage({
            author: ytMsg.author,
            message: ytMsg.message,
            platform: 'youtube',
            role: ytMsg.role,
          });
        }
      }
    }
  }

  persistState(state);
  emitWs('livestream:health', state.broadcast.health);
  return state;
}

export function manageRecordingSession(input: {
  action: 'start' | 'stop' | 'add_chapter' | 'detect_highlights' | 'mark_local_file';
  chapterLabel?: string;
  fileName?: string;
  durationSec?: number;
}): LivestreamStateSnapshot {
  const state = loadState();

  if (input.action === 'start') {
    state.recording = {
      ...createInitialRecordingState(),
      status: 'recording',
      startedAt: new Date().toISOString(),
    };
  } else if (input.action === 'stop') {
    const startedMs = state.recording.startedAt
      ? Date.parse(state.recording.startedAt)
      : Date.now() - 120_000;
    const computedDuration =
      input.durationSec ?? Math.max(15, Math.round((Date.now() - startedMs) / 1000));
    state.recording.status = 'stopped';
    state.recording.endedAt = new Date().toISOString();
    state.recording.durationSec = computedDuration;
    state.recording.highlights = detectHighlightMoments(
      state.recording,
      state.deskSnapshot
    );
  } else if (input.action === 'add_chapter' && input.chapterLabel) {
    state.recording = addTradeChapter(state.recording, {
      label: input.chapterLabel,
      category: 'trade',
    });
  } else if (input.action === 'detect_highlights') {
    state.recording.highlights = detectHighlightMoments(
      state.recording,
      state.deskSnapshot
    );
  } else if (input.action === 'mark_local_file' && input.fileName) {
    state.recording.localFileName = input.fileName;
  }

  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function updateMultiStreamConfig(input: {
  platform: 'youtube' | 'twitch' | 'facebook' | 'tiktok';
  enabled?: boolean;
  rtmpUrl?: string;
  streamKey?: string;
}): LivestreamStateSnapshot {
  const state = loadState();
  state.multiStreamTargets = updateMultiStreamTarget(
    state.multiStreamTargets,
    input,
    state.broadcast.status === 'live'
  );
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

/* ============================================================================
 * Interactive Engagement Mutators (Polls, Trade Copier, Q&A, Giveaways, Reactions, Schedule)
 * ========================================================================== */

export function createStreamPoll(input: {
  question: string;
  options: string[];
  durationSec: 30 | 60 | 300;
}): LivestreamStateSnapshot {
  const state = loadState();
  const poll = createPoll(state.engagement, input);
  const botMsg = buildBotMessage(
    `NEW POLL (${input.durationSec}s): ${poll.question} — Reply !vote 1-${poll.options.length} in chat!`,
    'youtube',
    'bot'
  );
  state.chatMessages = [...state.chatMessages, botMsg].slice(-120);
  emitWs('livestream:chat', botMsg);
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function castStreamPollVote(input: {
  optionIndex: number;
  voter: string;
}): { ok: boolean; reason?: string; state: LivestreamStateSnapshot } {
  const state = loadState();
  const res = voteInPoll(state.engagement, input);
  if (res.ok) {
    bumpLeaderboardActivity(state.engagement, {
      viewer: input.voter,
      platform: 'youtube',
      watchDelta: 2,
    });
    persistState(state);
    emitWs('livestream:state', state);
  }
  return { ok: res.ok, reason: res.reason, state };
}

export function endStreamPoll(): LivestreamStateSnapshot {
  const state = loadState();
  const closed = closeActivePoll(state.engagement);
  if (closed) {
    const winnerOpt = closed.options.find((o) => o.index === closed.winnerIndex);
    const botMsg = buildBotMessage(
      `POLL ENDED: "${closed.question}" — Winner: ${
        winnerOpt?.label ?? 'Tie'
      } (${closed.totalVotes} votes).`,
      'youtube',
      'bot'
    );
    state.chatMessages = [...state.chatMessages, botMsg].slice(-120);
    emitWs('livestream:chat', botMsg);
  }
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function publishStreamSharedTrade(input: {
  symbol: string;
  side: 'BUY' | 'SELL';
  volumeLots: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rationale: string;
}): LivestreamStateSnapshot {
  const state = loadState();
  const shared = addSharedTradeSetup(state.engagement, input);
  const msg = buildBotMessage(
    `TRADE SETUP: ${shared.side} ${shared.volumeLots.toFixed(2)}L ${
      shared.symbol
    } @ $${shared.entryPrice.toFixed(2)} (SL $${shared.stopLoss.toFixed(
      2
    )} / TP $${shared.takeProfit.toFixed(2)}) — Click Copy Trade to mirror!`,
    'youtube',
    'bot',
    shared.id
  );
  state.chatMessages = [...state.chatMessages, msg].slice(-120);
  state.broadcast.chatMessageCount += 1;
  emitWs('livestream:chat', msg);
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function recordStreamTradeCopy(input: {
  tradeId: string;
  viewer: string;
  platform: StreamPlatform;
}): { ok: boolean; state: LivestreamStateSnapshot } {
  const state = loadState();
  const target = state.engagement.sharedTrades.find(
    (t) => t.id === input.tradeId
  );
  if (!target) {
    return { ok: false, state };
  }
  target.copiedCount += 1;
  bumpLeaderboardActivity(state.engagement, {
    viewer: input.viewer,
    platform: input.platform,
    copiedDelta: 1,
    pnlDelta: 125,
  });
  persistState(state);
  emitWs('livestream:state', state);
  return { ok: true, state };
}

export function submitStreamQuestion(input: {
  author: string;
  platform: StreamPlatform;
  question: string;
}): { ok: boolean; reason?: string; state: LivestreamStateSnapshot } {
  const state = loadState();
  const mod = moderateChatMessage(input.question, state.botConfig);
  if (!mod.allowed) {
    return { ok: false, reason: mod.reason, state };
  }

  const item: StreamQuestionItem = {
    id: `qa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    author: input.author.trim().slice(0, 48),
    platform: input.platform,
    question: mod.sanitizedMessage.slice(0, 260),
    status: 'queued',
    upvotes: 1,
    createdAt: new Date().toISOString(),
  };
  state.engagement.qaQueue = [item, ...state.engagement.qaQueue].slice(0, 40);
  bumpLeaderboardActivity(state.engagement, {
    viewer: item.author,
    platform: item.platform,
    chatDelta: 1,
  });
  persistState(state);
  emitWs('livestream:state', state);
  return { ok: true, state };
}

export async function selectStreamQuestion(
  questionId: string
): Promise<LivestreamStateSnapshot> {
  const state = loadState();
  let chosen: StreamQuestionItem | undefined;
  state.engagement.qaQueue = state.engagement.qaQueue.map((q) => {
    if (q.id === questionId) {
      chosen = { ...q, status: 'featured' };
      return chosen;
    }
    return q.status === 'featured' ? { ...q, status: 'queued' } : q;
  });

  if (chosen && !chosen.aiSuggestedAnswer) {
    const aiData = await generateQaSuggestedAnswer(chosen, state.deskSnapshot);
    state.engagement.qaQueue = state.engagement.qaQueue.map((q) =>
      q.id === chosen!.id
        ? {
            ...q,
            aiSuggestedAnswer: aiData.suggestedAnswer,
            aiSupportingData: aiData.supportingData,
          }
        : q
    );
  }

  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function answerOrDismissQuestion(input: {
  questionId: string;
  action: 'answered' | 'dismissed' | 'upvote';
  hostAnswer?: string;
}): LivestreamStateSnapshot {
  const state = loadState();
  state.engagement.qaQueue = state.engagement.qaQueue.map((q) => {
    if (q.id !== input.questionId) return q;
    if (input.action === 'upvote') {
      return { ...q, upvotes: q.upvotes + 1 };
    }
    return {
      ...q,
      status: input.action,
      hostAnswer: input.hostAnswer?.trim() || q.hostAnswer,
    };
  });
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function createStreamGiveawayAction(input: {
  title: string;
  prize: string;
  keyword?: string;
}): LivestreamStateSnapshot {
  const state = loadState();
  const gw = createNewGiveaway(state.engagement, input);
  const msg = buildBotMessage(
    `GIVEAWAY OPEN: ${gw.title} (${gw.prize}) — Type ${gw.keyword} in chat to enter!`,
    'youtube',
    'bot'
  );
  state.chatMessages = [...state.chatMessages, msg].slice(-120);
  emitWs('livestream:chat', msg);
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function enterStreamGiveawayAction(input: {
  viewer: string;
  platform: StreamPlatform;
}): { ok: boolean; reason?: string; state: LivestreamStateSnapshot } {
  const state = loadState();
  const res = enterActiveGiveaway(state.engagement, input);
  if (res.ok) {
    bumpLeaderboardActivity(state.engagement, {
      viewer: input.viewer,
      platform: input.platform,
    });
    persistState(state);
    emitWs('livestream:state', state);
  }
  return { ok: res.ok, reason: res.reason, state };
}

export function drawStreamGiveawayWinnerAction(): LivestreamStateSnapshot {
  const state = loadState();
  const gw = drawRandomGiveawayWinner(state.engagement);
  if (gw?.winner) {
    const msg = buildBotMessage(
      `GIVEAWAY WINNER: Congratulations ${gw.winner.viewer} (${gw.winner.platform.toUpperCase()})! Claim code: ${
        gw.winner.claimCode
      } for ${gw.prize}`,
      'youtube',
      'bot'
    );
    state.chatMessages = [...state.chatMessages, msg].slice(-120);
    emitWs('livestream:chat', msg);
  }
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function submitContestTradeEntry(input: {
  viewer: string;
  platform: StreamPlatform;
  symbol: string;
  side: 'BUY' | 'SELL';
  returnPct: number;
  pnlUsd: number;
  notes: string;
}): LivestreamStateSnapshot {
  const state = loadState();
  const entry: ContestTradeEntry = {
    id: `cnt-${Date.now()}`,
    viewer: input.viewer.trim().slice(0, 48),
    platform: input.platform,
    symbol: input.symbol.toUpperCase().slice(0, 12),
    side: input.side,
    returnPct: Number(input.returnPct.toFixed(2)),
    pnlUsd: Number(input.pnlUsd.toFixed(2)),
    notes: input.notes.trim().slice(0, 140),
    submittedAt: new Date().toISOString(),
  };

  state.engagement.contestEntries = [
    entry,
    ...state.engagement.contestEntries,
  ]
    .sort((a, b) => b.returnPct - a.returnPct)
    .slice(0, 20);

  bumpLeaderboardActivity(state.engagement, {
    viewer: entry.viewer,
    platform: entry.platform,
    copiedDelta: 1,
    pnlDelta: entry.pnlUsd,
  });

  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function triggerStreamReaction(input: {
  kind: ReactionKind;
  author: string;
  platform: StreamPlatform;
}): { reaction: ReactionEvent; state: LivestreamStateSnapshot } {
  const state = loadState();
  const reaction = spawnReactionEvent(state.engagement, input);
  persistState(state);
  emitWs('livestream:reaction', reaction);
  emitWs('livestream:state', state);
  return { reaction, state };
}

export function setReactionSoundEnabled(enabled: boolean): LivestreamStateSnapshot {
  const state = loadState();
  state.engagement.reactionSoundEnabled = enabled;
  persistState(state);
  emitWs('livestream:state', state);
  return state;
}

export function subscribeToScheduleSlot(input: {
  slotId: string;
  email: string;
  timezone: string;
}): { ok: boolean; state: LivestreamStateSnapshot } {
  const state = loadState();
  const created = upsertScheduleReminder(state.engagement, input);
  if (!created) return { ok: false, state };
  persistState(state);
  emitWs('livestream:state', state);
  return { ok: true, state };
}
