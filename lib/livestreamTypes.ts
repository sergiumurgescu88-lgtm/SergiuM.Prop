export type StreamPrivacy = 'public' | 'unlisted' | 'private';

export type OverlayWidgetId =
  | 'chart'
  | 'positions'
  | 'pnl'
  | 'trades'
  | 'chat'
  | 'alerts'
  | 'poll'
  | 'qa'
  | 'leaderboard';

export interface OverlayWidgetConfig {
  id: OverlayWidgetId;
  title: string;
  visible: boolean;
  /** Percentage coordinates relative to 1920x1080 OBS canvas */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export type AlertAnimationStyle = 'slide' | 'pop' | 'gold-pulse';

export interface StreamAlertSettings {
  enabled: boolean;
  soundEnabled: boolean;
  animationStyle: AlertAnimationStyle;
  durationMs: number;
  onTradeOpen: boolean;
  onTradeClose: boolean;
  onDailyTarget: boolean;
  onSubscriber: boolean;
}

export type StreamAlertKind =
  | 'trade_open'
  | 'trade_close'
  | 'daily_target'
  | 'subscriber';

export interface StreamAlertEvent {
  id: string;
  kind: StreamAlertKind;
  title: string;
  message: string;
  symbol?: string;
  side?: 'BUY' | 'SELL';
  volumeLots?: number;
  pnl?: number;
  subscriberName?: string;
  createdAt: string;
}

export type StreamPlatform = 'youtube' | 'twitch' | 'facebook' | 'tiktok' | 'desk';

export interface LivestreamChatMessage {
  id: string;
  platform: StreamPlatform;
  author: string;
  role: 'host' | 'ai' | 'bot' | 'mod' | 'viewer';
  message: string;
  timestamp: string;
  blocked?: boolean;
  moderationReason?: string;
  badges?: string[];
  tradeAttachmentId?: string;
}

export interface ChatBotConfig {
  enabled: boolean;
  welcomeNewViewers: boolean;
  autoTradeAlerts: boolean;
  autoDailyPnlUpdates: boolean;
  aiQaEnabled: boolean;
  moderationEnabled: boolean;
  blockedWords: string[];
}

export interface StreamHealthMetrics {
  healthStatus: 'good' | 'ok' | 'bad' | 'offline';
  bitrateKbps: number;
  fps: number;
  droppedFrames: number;
  resolution: string;
  ingestionAddress: string;
  streamKeyMasked: string;
  hasStreamKey: boolean;
  healthIssues: string[];
  lastCheckedAt: string;
}

export interface YouTubeBroadcastState {
  broadcastId?: string;
  streamId?: string;
  liveChatId?: string;
  watchUrl?: string;
  title: string;
  description: string;
  categoryId: string;
  privacy: StreamPrivacy;
  status: 'offline' | 'testing' | 'live' | 'complete';
  chatEnabled: boolean;
  startedAt?: string;
  viewersCount: number;
  peakViewers: number;
  avgWatchMinutes: number;
  chatMessageCount: number;
  health: StreamHealthMetrics;
}

export interface YouTubeConnectionStatus {
  connected: boolean;
  oauthConfigured: boolean;
  apiKeyConfigured: boolean;
  channelId?: string;
  channelTitle?: string;
  email?: string;
  hasRefreshToken: boolean;
  expiresAt?: string;
}

export interface ViewerAnalyticsPoint {
  time: string;
  viewers: number;
  chatPerMin: number;
}

export interface VideoChapter {
  id: string;
  timestampSec: number;
  timecode: string;
  label: string;
  category: 'session' | 'trade' | 'target';
}

export interface HighlightClip {
  id: string;
  title: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  reason: string;
  pnlImpact?: number;
  aspectRatio: '9:16';
  hashtags: string[];
  status: 'ready' | 'uploaded';
  youtubeShortUrl?: string;
  createdAt: string;
}

export interface RecordingSessionState {
  id: string;
  status: 'idle' | 'recording' | 'stopped' | 'uploaded';
  startedAt?: string;
  endedAt?: string;
  durationSec: number;
  localFileName?: string;
  chapters: VideoChapter[];
  highlights: HighlightClip[];
  youtubeVodId?: string;
  youtubeVodUrl?: string;
}

export interface MultiStreamTarget {
  platform: 'youtube' | 'twitch' | 'facebook' | 'tiktok';
  label: string;
  enabled: boolean;
  rtmpUrl: string;
  streamKeyMasked: string;
  hasStreamKey: boolean;
  status: 'standby' | 'streaming' | 'error';
  lastSyncAt?: string;
}

export interface OverlayVisibilitySettings {
  showChart: boolean;
  showPositions: boolean;
  showPnl: boolean;
  showChat: boolean;
  showTrades: boolean;
  showAlerts: boolean;
  showPolls: boolean;
  showQa: boolean;
  showLeaderboard: boolean;
  showReactions: boolean;
}

export interface LivestreamDeskSnapshot {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  changePercent: number;
  balance: number;
  equity: number;
  dailyPnl: number;
  dailyTarget: number;
  winRate: number;
  openPositions: Array<{
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    volumeLots: number;
    entryPrice: number;
    currentPrice: number;
    pnl: number;
  }>;
  recentTrades: Array<{
    id: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    volumeLots: number;
    pnl: number;
    closedAt: string;
  }>;
}

/* ============================================================================
 * Engagement Features Types (Polls, Trade Copier, Q&A, Giveaways, Reactions, Schedule, Leaderboard)
 * ========================================================================== */

export interface LivePollOption {
  index: number; // 1-based for !vote 1
  id: string;
  label: string;
  votes: number;
}

export interface LivePoll {
  id: string;
  question: string;
  options: LivePollOption[];
  durationSec: 30 | 60 | 300;
  startedAt: string;
  endsAt: string;
  status: 'active' | 'ended';
  totalVotes: number;
  voters: string[];
  winnerIndex?: number;
}

export interface StreamSharedTrade {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  volumeLots: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rationale: string;
  copiedCount: number;
  status: 'active' | 'closed';
  createdAt: string;
}

export interface StreamQuestionItem {
  id: string;
  author: string;
  platform: StreamPlatform;
  question: string;
  status: 'queued' | 'featured' | 'answered' | 'dismissed';
  upvotes: number;
  createdAt: string;
  aiSuggestedAnswer?: string;
  aiSupportingData?: {
    symbol: string;
    spotMid: number;
    support: number;
    resistance: number;
    bias: 'Bullish' | 'Bearish' | 'Neutral';
    confidence: number;
    sparkline: number[];
  };
  hostAnswer?: string;
}

export interface StreamGiveaway {
  id: string;
  title: string;
  prize: string;
  keyword: string;
  status: 'open' | 'drawn' | 'closed';
  entries: Array<{
    viewer: string;
    platform: StreamPlatform;
    enteredAt: string;
  }>;
  winner?: {
    viewer: string;
    platform: StreamPlatform;
    drawnAt: string;
    claimCode: string;
  };
  createdAt: string;
}

export interface ContestTradeEntry {
  id: string;
  viewer: string;
  platform: StreamPlatform;
  symbol: string;
  side: 'BUY' | 'SELL';
  returnPct: number;
  pnlUsd: number;
  notes: string;
  submittedAt: string;
}

export type ReactionKind = 'fire' | 'rocket' | 'gold' | 'target' | 'bull' | 'clap';

export interface ReactionEvent {
  id: string;
  kind: ReactionKind;
  emoji: string;
  author: string;
  platform: StreamPlatform;
  xPercent: number;
  createdAt: string;
}

export interface ReactionTotals {
  fire: number;
  rocket: number;
  gold: number;
  target: number;
  bull: number;
  clap: number;
}

export interface ScheduledStreamSlot {
  id: string;
  title: string;
  topic: string;
  session: 'London Open' | 'New York Open' | 'Macro Release' | 'Weekly Review';
  dayLabel: string;
  startIso: string;
  durationMinutes: number;
  host: string;
  subscribersCount: number;
}

export interface ScheduleReminderRecord {
  id: string;
  slotId: string;
  email: string;
  timezone: string;
  createdAt: string;
}

export interface ViewerLeaderboardEntry {
  viewer: string;
  platform: StreamPlatform;
  watchMinutes: number;
  chatMessages: number;
  copiedTradesCount: number;
  copiedPnlUsd: number;
  score: number;
  badge: 'Desk VIP' | 'Gold Whale' | 'Active Voice' | 'Top Copier';
  discountReward: string;
}

export interface EngagementState {
  activePoll: LivePoll | null;
  pollHistory: LivePoll[];
  sharedTrades: StreamSharedTrade[];
  qaQueue: StreamQuestionItem[];
  giveaway: StreamGiveaway | null;
  contestEntries: ContestTradeEntry[];
  reactionTotals: ReactionTotals;
  reactionSoundEnabled: boolean;
  recentReactions: ReactionEvent[];
  schedule: ScheduledStreamSlot[];
  reminders: ScheduleReminderRecord[];
  leaderboard: ViewerLeaderboardEntry[];
}

export interface LivestreamStateSnapshot {
  youtubeConnection: YouTubeConnectionStatus;
  broadcast: YouTubeBroadcastState;
  overlaySettings: OverlayVisibilitySettings;
  overlayWidgets: OverlayWidgetConfig[];
  alertSettings: StreamAlertSettings;
  recentAlerts: StreamAlertEvent[];
  chatMessages: LivestreamChatMessage[];
  botConfig: ChatBotConfig;
  analyticsSeries: ViewerAnalyticsPoint[];
  recording: RecordingSessionState;
  multiStreamTargets: MultiStreamTarget[];
  deskSnapshot: LivestreamDeskSnapshot;
  engagement: EngagementState;
  updatedAt: string;
}
