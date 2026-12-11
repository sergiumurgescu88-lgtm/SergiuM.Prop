'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  Check,
  Copy,
  CopyCheck,
  Download,
  ExternalLink,
  Film,
  Gift,
  Layers,
  MessageSquare,
  Play,
  Radio,
  RefreshCw,
  Scissors,
  Send,
  Share2,
  ShieldCheck,
  Sliders,
  Square,
  Trophy,
  Upload,
  Users,
  Video,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ChatOverlay } from '@/components/chat';
import { StreamAlerts } from '@/components/livestream/StreamAlerts';
import { LivePolls } from '@/components/livestream/LivePolls';
import { CopyTradeModal, TradeCopier } from '@/components/livestream/TradeCopier';
import { QA } from '@/components/livestream/QA';
import { Giveaways } from '@/components/livestream/Giveaways';
import {
  FloatingReactionsLayer,
  ReactionsBar,
} from '@/components/livestream/Reactions';
import { Leaderboard } from '@/components/livestream/Leaderboard';
import { StreamSchedule } from '@/components/livestream/StreamSchedule';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import { calculatePositionPnl } from '@/lib/format';
import type {
  AlertAnimationStyle,
  LivestreamChatMessage,
  LivestreamStateSnapshot,
  OverlayWidgetConfig,
  ReactionEvent,
  StreamAlertEvent,
  StreamPlatform,
  StreamPrivacy,
  StreamSharedTrade,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

type StudioTab =
  | 'chat-bot'
  | 'polls-qa'
  | 'trade-copier'
  | 'giveaways-leaderboard'
  | 'schedule'
  | 'alerts'
  | 'recording'
  | 'multistream';

const CATEGORY_OPTIONS = [
  { id: '27', label: 'Education (Trading & Finance)' },
  { id: '22', label: 'People & Blogs' },
  { id: '28', label: 'Science & Technology' },
  { id: '25', label: 'News & Politics' },
];

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function LivestreamDashboard() {
  const quote = useTradingStore((s) => s.quote);
  const positions = useTradingStore((s) => s.positions);
  const tradeHistory = useTradingStore((s) => s.tradeHistory);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const account = useAccountSummary();

  const [state, setState] = useState<LivestreamStateSnapshot | null>(null);
  const [nginxConfig, setNginxConfig] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StudioTab>('chat-bot');
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>(
    []
  );
  const [activeCopyTrade, setActiveCopyTrade] =
    useState<StreamSharedTrade | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Broadcast form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('27');
  const [privacy, setPrivacy] = useState<StreamPrivacy>('public');

  // Chat composer
  const [chatInput, setChatInput] = useState('');
  const [chatPlatform, setChatPlatform] = useState<StreamPlatform>('youtube');
  const [chatAuthor, setChatAuthor] = useState('Sergiu Murgescu');
  const [sendingChat, setSendingChat] = useState(false);

  // Multi-stream stream keys local drafts
  const [rtmpDrafts, setRtmpDrafts] = useState<
    Record<string, { rtmpUrl: string; streamKey: string }>
  >({});

  // Recording / MediaRecorder browser capture
  const [isBrowserRecording, setIsBrowserRecording] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [recordedBase64, setRecordedBase64] = useState<string | undefined>(
    undefined
  );
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);

  // Feedback / loading states
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const pushFloatingReaction = useCallback((reaction: ReactionEvent) => {
    setFloatingReactions((prev) => [...prev.slice(-18), reaction]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 3200);
  }, []);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const fetchFullState = useCallback(async () => {
    try {
      const [stateRes, multiRes] = await Promise.all([
        fetch('/api/livestream/state'),
        fetch('/api/livestream/multistream'),
      ]);
      if (stateRes.ok) {
        const snap = (await stateRes.json()) as LivestreamStateSnapshot;
        setState(snap);
        setTitle((prev) => prev || snap.broadcast.title);
        setDescription((prev) => prev || snap.broadcast.description);
        setCategoryId(snap.broadcast.categoryId);
        setPrivacy(snap.broadcast.privacy);
      }
      if (multiRes.ok) {
        const data = (await multiRes.json()) as { nginxRtmpConfig: string };
        setNginxConfig(data.nginxRtmpConfig);
      }
    } catch {
      // Initial load handled cleanly
    }
  }, []);

  useEffect(() => {
    fetchFullState();
  }, [fetchFullState]);

  // Live WebSocket /ws/livestream sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws/livestream`);
      ws.onclose = () => {
        if (!closed) reconnectTimer = setTimeout(connect, 2500);
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as {
            type: string;
            payload: unknown;
          };
          if (parsed.type === 'livestream:state') {
            setState(parsed.payload as LivestreamStateSnapshot);
          } else if (parsed.type === 'livestream:chat') {
            const msg = parsed.payload as LivestreamChatMessage;
            setState((prev) =>
              prev
                ? {
                    ...prev,
                    chatMessages: prev.chatMessages.some((m) => m.id === msg.id)
                      ? prev.chatMessages
                      : [...prev.chatMessages, msg].slice(-120),
                  }
                : prev
            );
          } else if (parsed.type === 'livestream:alert') {
            const alert = parsed.payload as StreamAlertEvent;
            setState((prev) =>
              prev
                ? {
                    ...prev,
                    recentAlerts: [alert, ...prev.recentAlerts].slice(0, 20),
                  }
                : prev
            );
          } else if (parsed.type === 'livestream:reaction') {
            pushFloatingReaction(parsed.payload as ReactionEvent);
          }
        } catch {
          // Ignore invalid WS frame
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [pushFloatingReaction]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Stream duration live clock
  useEffect(() => {
    if (state?.broadcast.status !== 'live' || !state.broadcast.startedAt) {
      setElapsedMs(0);
      return;
    }
    const startMs = Date.parse(state.broadcast.startedAt);
    const update = () => setElapsedMs(Math.max(0, Date.now() - startMs));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [state?.broadcast.status, state?.broadcast.startedAt]);

  // Sync live trading desk metrics to server so OBS Overlay & !entry/!pnl stay current
  useEffect(() => {
    const timer = setTimeout(() => {
      const mappedOpen = positions.map((p) => ({
        id: p.id,
        symbol: p.symbol,
        side: p.side,
        volumeLots: p.volumeLots,
        entryPrice: p.entryPrice,
        currentPrice: p.currentPrice,
        pnl: Number(
          (
            calculatePositionPnl(
              p.side,
              p.entryPrice,
              p.currentPrice,
              p.volumeLots
            ) +
            p.swap +
            p.commission
          ).toFixed(2)
        ),
      }));

      const mappedClosed = tradeHistory.slice(0, 8).map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        volumeLots: t.volumeLots,
        pnl: Number((t.realizedPnl ?? 0).toFixed(2)),
        closedAt: (t.closedAt ?? t.openedAt).slice(11, 16) + ' UTC',
      }));

      fetch('/api/livestream/desk-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          symbol: quote.symbol,
          bid: quote.bid,
          ask: quote.ask,
          mid: quote.mid,
          changePercent: quote.changePercent24h,
          balance: account.balance,
          equity: account.equity,
          dailyPnl: Number(account.unrealizedPnl.toFixed(2)),
          openPositions: mappedOpen,
          recentTrades: mappedClosed,
        }),
      }).catch(() => undefined);
    }, 800);

    return () => clearTimeout(timer);
  }, [
    quote.mid,
    quote.bid,
    quote.ask,
    quote.changePercent24h,
    quote.symbol,
    account.balance,
    account.equity,
    account.unrealizedPnl,
    positions,
    tradeHistory,
  ]);

  // Listen for OAuth popup completion when connecting YouTube channel
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as {
        type?: string;
        purpose?: string;
        error?: string;
      } | null;
      if (!payload) return;

      if (payload.type === 'OAUTH_AUTH_SUCCESS' && payload.purpose === 'youtube') {
        showToast('ok', 'YouTube Studio channel authorized via OAuth 2.0.');
        fetchFullState();
      } else if (payload.type === 'OAUTH_AUTH_ERROR' && payload.purpose === 'youtube') {
        showToast('err', payload.error || 'YouTube OAuth authorization failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [fetchFullState, showToast]);

  const obsOverlayUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/livestream/overlay?obs=1';
    return `${window.location.origin}/livestream/overlay?obs=1`;
  }, []);

  const copyText = async (id: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      showToast('ok', `${label} copied to clipboard.`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast('err', 'Clipboard access denied.');
    }
  };

  const handleConnectYouTube = async () => {
    setBusyAction('yt-oauth');
    try {
      const res = await fetch('/api/auth/url?provider=google&purpose=youtube');
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast('err', data.error || 'Google OAuth credentials not configured.');
        return;
      }
      const w = 520;
      const h = 680;
      const left = window.screenX + (window.outerWidth - w) / 2;
      const top = window.screenY + (window.outerHeight - h) / 2;
      window.open(
        data.url,
        'aurumdesk_youtube_oauth',
        `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );
    } catch {
      showToast('err', 'Failed to launch YouTube OAuth window.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnectYouTube = async () => {
    setBusyAction('yt-disconnect');
    try {
      const res = await fetch('/api/livestream/youtube/disconnect', {
        method: 'POST',
        headers: { 'X-Requested-With': 'PropPayoutsClient' },
      });
      if (res.ok) {
        await fetchFullState();
        showToast('ok', 'Disconnected YouTube Studio channel.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveBroadcast = async (createOnYouTube: boolean) => {
    setBusyAction(createOnYouTube ? 'yt-create' : 'yt-save');
    try {
      const res = await fetch('/api/livestream/youtube/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          title,
          description,
          categoryId,
          privacy,
          createOnYouTube,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Failed to update broadcast.');
        return;
      }
      setState(data as LivestreamStateSnapshot);
      showToast(
        'ok',
        createOnYouTube
          ? 'YouTube Broadcast & RTMP Stream Key created and bound.'
          : 'Broadcast settings saved.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleTransition = async (action: 'start' | 'testing' | 'stop') => {
    setBusyAction(`transition-${action}`);
    try {
      const res = await fetch('/api/livestream/youtube/transition', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Unable to transition broadcast state.');
        return;
      }
      setState(data as LivestreamStateSnapshot);
      showToast(
        'ok',
        action === 'start'
          ? 'Broadcast is now LIVE.'
          : action === 'testing'
          ? 'Broadcast entered Testing preview mode.'
          : 'Broadcast stopped.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePollTelemetry = async () => {
    setBusyAction('poll');
    try {
      const res = await fetch('/api/livestream/youtube/poll', {
        method: 'POST',
        headers: { 'X-Requested-With': 'PropPayoutsClient' },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Unable to poll YouTube telemetry.');
        return;
      }
      setState(data as LivestreamStateSnapshot);
      showToast('ok', 'Synced YouTube stream health & live chat.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyYouTubeStreamKey = async () => {
    const res = await fetch('/api/livestream/youtube/reveal-key', {
      method: 'POST',
      headers: { 'X-Requested-With': 'PropPayoutsClient' },
    });
    const data = (await res.json()) as { streamKey?: string; error?: string };
    if (!res.ok || !data.streamKey) {
      showToast('err', data.error || 'Stream key unavailable.');
      return;
    }
    await copyText('yt-key', data.streamKey, 'YouTube RTMP Stream Key');
  };

  const handleToggleOverlaySetting = async (
    key: keyof LivestreamStateSnapshot['overlaySettings'],
    value: boolean
  ) => {
    const res = await fetch('/api/livestream/overlay', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ overlaySettings: { [key]: value } }),
    });
    if (res.ok) {
      setState((await res.json()) as LivestreamStateSnapshot);
    }
  };

  const handleUpdateWidget = async (
    widgetId: OverlayWidgetConfig['id'],
    patch: Partial<OverlayWidgetConfig>
  ) => {
    if (!state) return;
    const nextWidgets = state.overlayWidgets.map((w) =>
      w.id === widgetId ? { ...w, ...patch } : w
    );
    const res = await fetch('/api/livestream/overlay', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ overlayWidgets: nextWidgets }),
    });
    if (res.ok) {
      setState((await res.json()) as LivestreamStateSnapshot);
    }
  };

  const handleResetOverlayLayout = async () => {
    const res = await fetch('/api/livestream/overlay', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ resetLayout: true }),
    });
    if (res.ok) {
      setState((await res.json()) as LivestreamStateSnapshot);
      showToast('ok', 'OBS 1920x1080 widget layout restored to default.');
    }
  };

  const handleSendChat = async (presetText?: string) => {
    const text = (presetText ?? chatInput).trim();
    if (!text) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/livestream/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          author: chatAuthor.trim() || 'Sergiu Murgescu',
          message: text,
          platform: chatPlatform,
          role: chatAuthor.trim().toLowerCase().includes('sergiu')
            ? 'host'
            : 'viewer',
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { state: LivestreamStateSnapshot };
        setState(data.state);
        if (!presetText) setChatInput('');
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleToggleBotSetting = async (
    key: keyof Omit<LivestreamStateSnapshot['botConfig'], 'blockedWords'>,
    val: boolean
  ) => {
    const res = await fetch('/api/livestream/bot', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ [key]: val }),
    });
    if (res.ok) {
      setState((await res.json()) as LivestreamStateSnapshot);
    }
  };

  const handleTriggerAlert = async (
    kind: 'trade_open' | 'trade_close' | 'daily_target' | 'subscriber'
  ) => {
    const res = await fetch('/api/livestream/alerts/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({
        kind,
        symbol: 'XAUUSD',
        side: 'BUY',
        volumeLots: 1.5,
        pnl: kind === 'trade_close' ? 1140.25 : 2150.0,
        subscriberName: 'Mihai T.',
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { state: LivestreamStateSnapshot };
      setState(data.state);
    }
  };

  const handleStartBrowserRecording = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('err', 'Browser screen capture API not available.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      mediaChunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });

      recorder.ondataavailable = (evt) => {
        if (evt.data.size > 0) mediaChunksRef.current.push(evt.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(mediaChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        setIsBrowserRecording(false);

        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setRecordedBase64(reader.result);
          }
        };
        reader.readAsDataURL(blob);

        const fname = `aurumdesk-xauusd-${Date.now()}.webm`;
        fetch('/api/livestream/recording', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'PropPayoutsClient',
          },
          body: JSON.stringify({ action: 'mark_local_file', fileName: fname }),
        })
          .then((r) => r.json())
          .then((s) => setState(s as LivestreamStateSnapshot))
          .catch(() => undefined);
      };

      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsBrowserRecording(true);
      await fetch('/api/livestream/recording', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ action: 'start' }),
      }).then(async (r) => {
        if (r.ok) setState((await r.json()) as LivestreamStateSnapshot);
      });
      showToast('ok', 'Local WebM broadcast recording started.');
    } catch {
      showToast('err', 'Screen capture canceled or denied.');
    }
  };

  const handleStopRecording = async () => {
    if (mediaRecorderRef.current && isBrowserRecording) {
      mediaRecorderRef.current.stop();
    }
    const res = await fetch('/api/livestream/recording', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ action: 'stop' }),
    });
    if (res.ok) {
      setState((await res.json()) as LivestreamStateSnapshot);
      showToast('ok', 'Recording stopped & 60s highlight moments analyzed.');
    }
  };

  const handleUploadVodToYouTube = async () => {
    setBusyAction('vod-upload');
    try {
      const res = await fetch('/api/livestream/upload-vod', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          title: `${title} — Replay`,
          description,
          privacy,
          categoryId,
          videoBase64: recordedBase64,
        }),
      });
      const data = (await res.json()) as {
        watchUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast('err', data.error || 'VOD upload failed.');
        return;
      }
      showToast('ok', `Uploaded VOD to YouTube: ${data.watchUrl}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMultiStreamTarget = async (
    platform: 'youtube' | 'twitch' | 'facebook' | 'tiktok',
    enabled?: boolean
  ) => {
    const draft = rtmpDrafts[platform];
    const res = await fetch('/api/livestream/multistream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({
        platform,
        enabled,
        rtmpUrl: draft?.rtmpUrl,
        streamKey: draft?.streamKey,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        targets: LivestreamStateSnapshot['multiStreamTargets'];
        nginxRtmpConfig: string;
      };
      setState((prev) =>
        prev ? { ...prev, multiStreamTargets: data.targets } : prev
      );
      setNginxConfig(data.nginxRtmpConfig);
      if (draft?.streamKey) {
        setRtmpDrafts((prev) => ({
          ...prev,
          [platform]: { rtmpUrl: draft.rtmpUrl, streamKey: '' },
        }));
      }
      showToast('ok', `Updated ${platform.toUpperCase()} RTMP relay target.`);
    }
  };

  if (!state) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-xl bg-slate-200 dark:bg-[#1a1a1a]" />
        <div className="h-96 rounded-xl bg-slate-200 dark:bg-[#1a1a1a]" />
      </div>
    );
  }

  const isLive = state.broadcast.status === 'live';

  return (
    <div className="space-y-6">
      {/* Status Banner & Notifications */}
      {notice && (
        <div
          role="status"
          className={cn(
            'rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between',
            notice.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="underline text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Stream Status & YouTube OAuth Bar */}
      <Card
        title="24/7 YouTube Broadcast Studio · Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate"
        subtitle="Real-time OBS browser source, YouTube Live API v3 control, automated AI co-host & multi-platform RTMP relay"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {state.youtubeConnection.connected ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <Youtube className="h-3.5 w-3.5" />
                  {state.youtubeConnection.channelTitle}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleDisconnectYouTube}
                  disabled={busyAction === 'yt-disconnect'}
                >
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={handleConnectYouTube}
                disabled={busyAction === 'yt-oauth'}
                leftIcon={<Youtube className="h-3.5 w-3.5" />}
              >
                Connect YouTube Channel
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveRoute('livestream-schedule')}
              leftIcon={<Calendar className="h-3.5 w-3.5" />}
            >
              Schedule
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAiAssistant((v) => !v)}
              leftIcon={<Bot className="h-3.5 w-3.5" />}
            >
              {showAiAssistant ? 'Hide Assistant' : 'AI Desk Overlay'}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Broadcast Status
            </div>
            <div className="mt-1 flex items-center gap-2 font-semibold text-sm">
              <Radio
                className={cn(
                  'h-4 w-4',
                  isLive
                    ? 'text-red-500 animate-pulse'
                    : state.broadcast.status === 'testing'
                    ? 'text-amber-500'
                    : 'text-slate-400'
                )}
              />
              <span className="uppercase">{state.broadcast.status}</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Current Viewers
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold tabular-nums">
              <Users className="h-4 w-4 text-[#FFD700]" />
              {state.broadcast.viewersCount}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Stream Duration
            </div>
            <div className="mt-1 font-mono text-base font-bold tabular-nums">
              {isLive ? formatDuration(elapsedMs) : '00:00:00'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Stream Health
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold">
              <Activity className="h-4 w-4 text-emerald-500" />
              <span>
                {state.broadcast.health.bitrateKbps} kbps ·{' '}
                {state.broadcast.health.fps}fps
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Chat Status
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
              <MessageSquare className="h-4 w-4 text-sky-500" />
              <span>
                {state.broadcast.chatEnabled ? 'Enabled' : 'Disabled'} (
                {state.broadcast.chatMessageCount})
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Next Broadcast Countdown Strip + Quick Live Reactions */}
      {(() => {
        const nextSession =
          state.engagement.schedule
            .filter((s) => new Date(s.startIso).getTime() > nowTick)
            .sort(
              (a, b) =>
                new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
            )[0] ?? state.engagement.schedule[0];
        const remMs = nextSession
          ? Math.max(0, new Date(nextSession.startIso).getTime() - nowTick)
          : 0;
        const hrs = Math.floor(remMs / 3600000);
        const mins = Math.floor((remMs % 3600000) / 60000);
        const secs = Math.floor((remMs % 60000) / 1000);

        return (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
            <div className="xl:col-span-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#0F141C] px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-[#D4AF37] truncate">
                  Next: {nextSession?.title ?? 'Sergiu Murgescu XAUUSD Session'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {nextSession?.dayLabel} · {nextSession?.session}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {String(hrs).padStart(2, '0')}:{String(mins).padStart(2, '0')}:
                  {String(secs).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="text-[11px] font-semibold text-[#D4AF37] hover:underline whitespace-nowrap"
                >
                  Reminders
                </button>
              </div>
            </div>

            <div className="xl:col-span-7">
              <ReactionsBar
                totals={state.engagement.reactionTotals}
                soundEnabled={state.engagement.reactionSoundEnabled}
                onStateUpdate={setState}
                onSpawnLocalReaction={pushFloatingReaction}
              />
            </div>
          </div>
        );
      })()}

      {/* Main Split: Stream Controls & Analytics vs Overlay & OBS Setup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Stream Controls + Live Telemetry */}
        <Card
          className="xl:col-span-7"
          title="Broadcast Controls & Metadata"
          subtitle="Configure YouTube Live Data API v3 metadata, RTMP binding, and transition state"
          action={
            <div className="flex items-center gap-2">
              {!isLive ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleTransition('start')}
                  disabled={busyAction !== null}
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                >
                  Start Stream
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleTransition('stop')}
                  disabled={busyAction !== null}
                  leftIcon={<Square className="h-3.5 w-3.5" />}
                >
                  Stop Stream
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleTransition('testing')}
                disabled={busyAction !== null}
              >
                Test State
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Broadcast Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="24/7 XAUUSD Live Trading Desk · Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Broadcast Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0D1016] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FFD700]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  YouTube Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0D1016] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Privacy Visibility
                </label>
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as StreamPrivacy)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0D1016] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleSaveBroadcast(false)}
                disabled={busyAction !== null}
              >
                Save Details
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSaveBroadcast(true)}
                disabled={busyAction !== null}
                leftIcon={<Radio className="h-3.5 w-3.5" />}
              >
                Create &amp; Bind YouTube Stream Key
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePollTelemetry}
                disabled={busyAction !== null}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Poll Health &amp; Chat
              </Button>
            </div>

            {/* RTMP Binding & Stream Health Box */}
            <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  RTMP Ingest Endpoint &amp; Stream Key
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  Dropped Frames: {state.broadcast.health.droppedFrames} ·{' '}
                  {state.broadcast.health.resolution}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div className="flex items-center justify-between gap-2 rounded bg-white dark:bg-[#141821] px-2.5 py-1.5 border border-slate-200 dark:border-[#242934]">
                  <span className="font-mono text-[11px] truncate">
                    {state.broadcast.health.ingestionAddress}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        'ingest',
                        state.broadcast.health.ingestionAddress,
                        'RTMP Server URL'
                      )
                    }
                    className="text-[#D97706] dark:text-[#FFD700] shrink-0"
                    aria-label="Copy RTMP server URL"
                  >
                    {copiedId === 'ingest' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded bg-white dark:bg-[#141821] px-2.5 py-1.5 border border-slate-200 dark:border-[#242934]">
                  <span className="font-mono text-[11px] truncate">
                    {state.broadcast.health.streamKeyMasked}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyYouTubeStreamKey}
                    className="text-xs font-semibold text-[#D97706] dark:text-[#FFD700] shrink-0"
                  >
                    Copy Key
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* OBS Overlay Settings & Browser Source Controls */}
        <Card
          className="xl:col-span-5"
          title="OBS Stream Overlay (1920×1080)"
          subtitle="Transparent browser source synced over /ws/livestream"
          action={
            <a
              href="/livestream/overlay"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#FFD700]/40 bg-[#FFD700]/10 px-2.5 py-1 text-xs font-semibold text-[#B45309] dark:text-[#FFD700] hover:bg-[#FFD700]/20"
            >
              Open Editor
              <ExternalLink className="h-3 w-3" />
            </a>
          }
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] px-3 py-2 text-xs">
              <span className="font-mono text-[11px] truncate flex-1 text-slate-600 dark:text-slate-300">
                {obsOverlayUrl}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  copyText('obs-url', obsOverlayUrl, 'OBS Browser Source URL')
                }
                leftIcon={<Copy className="h-3 w-3" />}
              >
                Copy URL
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['showChart', 'Show XAUUSD Chart'],
                  ['showPositions', 'Show Positions'],
                  ['showPnl', 'Show Session P&L'],
                  ['showChat', 'Show Live Chat'],
                  ['showTrades', 'Show Recent Trades'],
                  ['showAlerts', 'Show Visual Alerts'],
                  ['showPolls', 'Show Live Polls'],
                  ['showQa', 'Show Q&A / Winner'],
                  ['showLeaderboard', 'Show Leaderboard'],
                  ['showReactions', 'Floating Reactions'],
                ] as const
              ).map(([key, label]) => {
                const checked = state.overlaySettings[key];
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2 cursor-pointer"
                  >
                    <span className="text-slate-700 dark:text-slate-200">
                      {label}
                    </span>
                    <Switch.Root
                      checked={checked}
                      onCheckedChange={(v) =>
                        handleToggleOverlaySetting(key, v)
                      }
                      className={cn(
                        'relative h-5 w-9 rounded-full transition-colors',
                        checked
                          ? 'bg-[#FFD700]'
                          : 'bg-slate-300 dark:bg-[#2a2a2a]'
                      )}
                    >
                      <Switch.Thumb
                        className={cn(
                          'block h-4 w-4 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                          checked ? 'translate-x-4' : 'translate-x-0.5'
                        )}
                      />
                    </Switch.Root>
                  </label>
                );
              })}
            </div>

            {/* Widget Layout Fine-Tuner */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-[#FFD700]" />
                  Custom Widget Coordinates (% of 1920×1080)
                </span>
                <button
                  type="button"
                  onClick={handleResetOverlayLayout}
                  className="text-[11px] font-medium text-[#D97706] dark:text-[#FFD700] hover:underline"
                >
                  Reset Layout
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {state.overlayWidgets.map((w) => (
                  <div
                    key={w.id}
                    className="grid grid-cols-12 items-center gap-1.5 rounded border border-slate-200 dark:border-[#242934] px-2 py-1 text-[11px]"
                  >
                    <span className="col-span-4 truncate font-medium">
                      {w.title}
                    </span>
                    <label className="col-span-2 flex items-center gap-1">
                      <span className="text-slate-400">X</span>
                      <input
                        type="number"
                        value={Math.round(w.xPct)}
                        onChange={(e) =>
                          handleUpdateWidget(w.id, {
                            xPct: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded bg-slate-100 dark:bg-[#141821] px-1 py-0.5 font-mono"
                      />
                    </label>
                    <label className="col-span-2 flex items-center gap-1">
                      <span className="text-slate-400">Y</span>
                      <input
                        type="number"
                        value={Math.round(w.yPct)}
                        onChange={(e) =>
                          handleUpdateWidget(w.id, {
                            yPct: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded bg-slate-100 dark:bg-[#141821] px-1 py-0.5 font-mono"
                      />
                    </label>
                    <label className="col-span-2 flex items-center gap-1">
                      <span className="text-slate-400">W</span>
                      <input
                        type="number"
                        value={Math.round(w.wPct)}
                        onChange={(e) =>
                          handleUpdateWidget(w.id, {
                            wPct: Number(e.target.value) || 20,
                          })
                        }
                        className="w-full rounded bg-slate-100 dark:bg-[#141821] px-1 py-0.5 font-mono"
                      />
                    </label>
                    <label className="col-span-2 flex items-center gap-1">
                      <span className="text-slate-400">H</span>
                      <input
                        type="number"
                        value={Math.round(w.hPct)}
                        onChange={(e) =>
                          handleUpdateWidget(w.id, {
                            hPct: Number(e.target.value) || 20,
                          })
                        }
                        className="w-full rounded bg-slate-100 dark:bg-[#141821] px-1 py-0.5 font-mono"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Livestream Analytics Section */}
      <Card
        title="Broadcast Audience Analytics"
        subtitle="Concurrent viewers over time, peak retention, and chat velocity"
        action={
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <span>
              Peak Viewers:{' '}
              <strong className="text-[#D97706] dark:text-[#FFD700]">
                {state.broadcast.peakViewers}
              </strong>
            </span>
            <span>
              Avg Watch:{' '}
              <strong className="text-emerald-500">
                {state.broadcast.avgWatchMinutes}m
              </strong>
            </span>
            <span>
              Messages:{' '}
              <strong className="text-sky-500">
                {state.broadcast.chatMessageCount}
              </strong>
            </span>
          </div>
        }
      >
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={state.analyticsSeries}>
              <defs>
                <linearGradient id="viewerArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFD700" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FFD700" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#242934" />
              <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} />
              <YAxis stroke="#94A3B8" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#101318',
                  borderColor: '#2A303D',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="viewers"
                name="Concurrent Viewers"
                stroke="#FFD700"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#viewerArea)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Studio Subsystems Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-[#242934] pb-3">
        {(
          [
            {
              id: 'chat-bot',
              label: 'Chat Bot & AI Moderation',
              icon: Bot,
            },
            {
              id: 'polls-qa',
              label: 'Live Polls & Q&A',
              icon: BarChart3,
            },
            {
              id: 'trade-copier',
              label: 'Viewer Trade Copier',
              icon: CopyCheck,
            },
            {
              id: 'giveaways-leaderboard',
              label: 'Giveaways & Leaderboard',
              icon: Gift,
            },
            {
              id: 'schedule',
              label: 'Schedule & Reminders',
              icon: Calendar,
            },
            {
              id: 'alerts',
              label: 'Stream Alerts HUD',
              icon: Bell,
            },
            {
              id: 'recording',
              label: 'Recording & Shorts',
              icon: Film,
            },
            {
              id: 'multistream',
              label: 'Multi-Platform RTMP',
              icon: Share2,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                active
                  ? 'bg-[#FFD700] text-[#090B0E]'
                  : 'border border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Automated Chat Bot & AI Co-Host */}
      {activeTab === 'chat-bot' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card
            className="xl:col-span-8"
            title="Unified Multi-Platform Live Chat Feed"
            subtitle="Relays YouTube Live Chat, Twitch, Facebook & TikTok with automated !commands and AI replies"
          >
            <div className="space-y-4">
              <div className="h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-2">
                {state.chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-xs',
                      msg.blocked
                        ? 'border-red-500/30 bg-red-500/5 opacity-70'
                        : msg.role === 'ai' || msg.role === 'bot'
                        ? 'border-[#FFD700]/40 bg-[#FFD700]/10'
                        : 'border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#141821]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-200 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                          {msg.platform}
                        </span>
                        <span className="font-semibold">{msg.author}</span>
                        {msg.badges?.map((b) => (
                          <span
                            key={b}
                            className="rounded bg-[#FFD700]/20 px-1 py-0.5 text-[9px] font-bold text-[#B45309] dark:text-[#FFD700]"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        {msg.timestamp}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-200">
                      {msg.blocked ? msg.moderationReason : msg.message}
                    </p>
                    {msg.tradeAttachmentId && (() => {
                      const shared = state.engagement.sharedTrades.find(
                        (t) => t.id === msg.tradeAttachmentId
                      );
                      if (!shared) return null;
                      return (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FFD700]/40 bg-white dark:bg-[#0F141C] px-2.5 py-1.5">
                          <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                            {shared.side} {shared.symbol} · {shared.copiedCount} copied
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => setActiveCopyTrade(shared)}
                            leftIcon={<CopyCheck className="h-3 w-3" />}
                          >
                            Copy Trade
                          </Button>
                        </div>
                      );
                    })()}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500">Test commands:</span>
                {[
                  '!symbol',
                  '!entry',
                  '!pnl',
                  '!vote 1',
                  '!ask Where is XAUUSD support?',
                  '!giveaway',
                  '!fire',
                  '!rocket',
                  '@ai What is the XAUUSD bias?',
                ].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleSendChat(cmd)}
                    className="rounded border border-slate-200 dark:border-[#242934] px-2 py-0.5 font-mono hover:border-[#FFD700]"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={chatPlatform}
                  onChange={(e) =>
                    setChatPlatform(e.target.value as StreamPlatform)
                  }
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0D1016] px-2 py-2 text-xs"
                >
                  <option value="youtube">YouTube</option>
                  <option value="twitch">Twitch</option>
                  <option value="facebook">Facebook</option>
                  <option value="tiktok">TikTok</option>
                </select>
                <Input
                  value={chatAuthor}
                  onChange={(e) => setChatAuthor(e.target.value)}
                  placeholder="Sender name"
                  className="sm:col-span-3"
                />
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  placeholder="Send message, !command, or ask @ai..."
                  className="sm:col-span-5"
                />
                <Button
                  variant="primary"
                  size="md"
                  className="sm:col-span-2"
                  disabled={sendingChat}
                  onClick={() => handleSendChat()}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Send
                </Button>
              </div>
            </div>
          </Card>

          <Card
            className="xl:col-span-4"
            title="Automation & Moderation"
            subtitle="OpenRouter AI replies & spam protection"
          >
            <div className="space-y-3 text-xs">
              {(
                [
                  ['enabled', 'Enable Chat Bot'],
                  ['welcomeNewViewers', 'Welcome New Viewers'],
                  ['autoTradeAlerts', 'Post Trade Open/Close Alerts'],
                  ['autoDailyPnlUpdates', 'Post Daily P&L Milestones'],
                  ['aiQaEnabled', 'AI Trading Q&A (@ai / ?)'],
                  ['moderationEnabled', 'Block Spam Links & Profanity'],
                ] as const
              ).map(([key, label]) => {
                const checked = state.botConfig[key];
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2.5 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#FFD700]" />
                      {label}
                    </span>
                    <Switch.Root
                      checked={checked}
                      onCheckedChange={(v) => handleToggleBotSetting(key, v)}
                      className={cn(
                        'relative h-5 w-9 rounded-full transition-colors',
                        checked
                          ? 'bg-[#FFD700]'
                          : 'bg-slate-300 dark:bg-[#2a2a2a]'
                      )}
                    >
                      <Switch.Thumb
                        className={cn(
                          'block h-4 w-4 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                          checked ? 'translate-x-4' : 'translate-x-0.5'
                        )}
                      />
                    </Switch.Root>
                  </label>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: Stream Alerts Customizer */}
      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card
            className="xl:col-span-6"
            title="Visual & Sound Stream Alerts"
            subtitle="Real-time WebSocket triggers pushed to OBS Browser Source"
          >
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Animation Style
                  </label>
                  <select
                    value={state.alertSettings.animationStyle}
                    onChange={async (e) => {
                      const res = await fetch('/api/livestream/overlay', {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                          'X-Requested-With': 'PropPayoutsClient',
                        },
                        body: JSON.stringify({
                          alertSettings: {
                            animationStyle: e.target
                              .value as AlertAnimationStyle,
                          },
                        }),
                      });
                      if (res.ok) {
                        setState((await res.json()) as LivestreamStateSnapshot);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#0D1016] px-3 py-2"
                  >
                    <option value="gold-pulse">Gold Pulse Banner</option>
                    <option value="slide">Slide-In Right</option>
                    <option value="pop">Pop Scale</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Display Duration ({(state.alertSettings.durationMs / 1000).toFixed(0)}s)
                  </label>
                  <input
                    type="range"
                    min={2000}
                    max={12000}
                    step={1000}
                    value={state.alertSettings.durationMs}
                    onChange={async (e) => {
                      const res = await fetch('/api/livestream/overlay', {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                          'X-Requested-With': 'PropPayoutsClient',
                        },
                        body: JSON.stringify({
                          alertSettings: {
                            durationMs: Number(e.target.value),
                          },
                        }),
                      });
                      if (res.ok) {
                        setState((await res.json()) as LivestreamStateSnapshot);
                      }
                    }}
                    className="w-full accent-[#FFD700] mt-2"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch('/api/livestream/overlay', {
                      method: 'PATCH',
                      headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'PropPayoutsClient',
                      },
                      body: JSON.stringify({
                        alertSettings: {
                          soundEnabled: !state.alertSettings.soundEnabled,
                        },
                      }),
                    });
                    if (res.ok) {
                      setState((await res.json()) as LivestreamStateSnapshot);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2 font-medium"
                >
                  {state.alertSettings.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                  Sound Alerts:{' '}
                  {state.alertSettings.soundEnabled ? 'Enabled' : 'Muted'}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#242934]">
                <div className="mb-2 font-semibold text-slate-700 dark:text-slate-200">
                  Test Live OBS Alerts:
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleTriggerAlert('trade_open')}
                  >
                    New Trade Opened
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleTriggerAlert('trade_close')}
                  >
                    Position Closed (+$1,140)
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleTriggerAlert('daily_target')}
                    leftIcon={<Award className="h-3.5 w-3.5" />}
                  >
                    Daily Target Reached
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleTriggerAlert('subscriber')}
                  >
                    New Subscriber
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          <Card
            className="xl:col-span-6"
            title="Alert Stage Preview"
            subtitle="Live preview matching the OBS Browser Source HUD"
          >
            <div className="min-h-[160px] rounded-xl border border-dashed border-slate-300 dark:border-[#2a2a2a] bg-[#090B0E] p-5 flex items-center justify-center">
              <StreamAlerts
                alerts={state.recentAlerts}
                settings={state.alertSettings}
                className="max-w-md"
              />
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Recording, Chapters & Shorts */}
      {activeTab === 'recording' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card
            className="xl:col-span-6"
            title="Local WebM Capture & YouTube VOD Upload"
            subtitle="Auto-record session video, build YouTube chapters from trades, and upload replay VODs"
          >
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {!isBrowserRecording ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleStartBrowserRecording}
                    leftIcon={<Video className="h-3.5 w-3.5" />}
                  >
                    Start Studio Recording
                  </Button>
                ) : (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleStopRecording}
                    leftIcon={<Square className="h-3.5 w-3.5" />}
                  >
                    Stop Recording
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleUploadVodToYouTube}
                  disabled={busyAction === 'vod-upload' || !recordedBase64}
                  leftIcon={<Upload className="h-3.5 w-3.5" />}
                >
                  Upload VOD to YouTube
                </Button>

                {recordedBlobUrl && (
                  <a
                    href={recordedBlobUrl}
                    download={
                      state.recording.localFileName ||
                      'aurumdesk-xauusd-session.webm'
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Save .webm
                  </a>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    YouTube Video Chapters ({state.recording.chapters.length})
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch('/api/livestream/recording', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          'X-Requested-With': 'PropPayoutsClient',
                        },
                        body: JSON.stringify({
                          action: 'add_chapter',
                          chapterLabel: `XAUUSD Liquidity Sweep @ $${quote.mid.toFixed(
                            2
                          )}`,
                        }),
                      });
                      if (res.ok) {
                        setState((await res.json()) as LivestreamStateSnapshot);
                      }
                    }}
                    className="text-[#D97706] dark:text-[#FFD700] font-semibold hover:underline"
                  >
                    + Add Timestamp Chapter
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-1.5 font-mono">
                  {state.recording.chapters.map((ch) => (
                    <div key={ch.id} className="flex items-center gap-2">
                      <span className="text-[#FFD700]">{ch.timecode}</span>
                      <span className="text-slate-700 dark:text-slate-200 truncate">
                        {ch.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card
            className="xl:col-span-6"
            title="Highlight Clips (YouTube Shorts & TikTok 9:16)"
            subtitle="Auto-detected high-P&L trade executions ready for 60s vertical exports"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const res = await fetch('/api/livestream/recording', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'X-Requested-With': 'PropPayoutsClient',
                    },
                    body: JSON.stringify({ action: 'detect_highlights' }),
                  });
                  if (res.ok) {
                    setState((await res.json()) as LivestreamStateSnapshot);
                    showToast('ok', 'Detected key trading highlight clips.');
                  }
                }}
                leftIcon={<Scissors className="h-3.5 w-3.5" />}
              >
                Detect 60s Highlights
              </Button>
            }
          >
            <div className="space-y-2.5 text-xs">
              {state.recording.highlights.length === 0 ? (
                <p className="text-slate-500 py-6 text-center">
                  Click &quot;Detect 60s Highlights&quot; to extract key XAUUSD win moments and profit targets.
                </p>
              ) : (
                state.recording.highlights.map((clip) => (
                  <div
                    key={clip.id}
                    className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {clip.title}
                      </span>
                      <span className="font-mono text-[11px] text-[#FFD700]">
                        {clip.durationSec}s · {clip.aspectRatio}
                      </span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                      {clip.reason}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {clip.hashtags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-white dark:bg-[#141821] px-1.5 py-0.5 font-mono text-[10px] text-sky-500"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Multi-Platform Streaming & Nginx RTMP */}
      {activeTab === 'multistream' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card
            className="xl:col-span-7"
            title="Simultaneous Multi-Platform RTMP Targets"
            subtitle="Stream concurrently to YouTube, Twitch, Facebook Live & TikTok Live"
          >
            <div className="space-y-3 text-xs">
              {state.multiStreamTargets.map((target) => {
                const draft = rtmpDrafts[target.platform] ?? {
                  rtmpUrl: target.rtmpUrl,
                  streamKey: '',
                };
                return (
                  <div
                    key={target.platform}
                    className="rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#0D1016] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Layers className="h-4 w-4 text-[#FFD700]" />
                        <span className="font-semibold text-sm">
                          {target.label}
                        </span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 font-mono text-[10px] uppercase',
                            target.status === 'streaming'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                          )}
                        >
                          {target.status}
                        </span>
                      </div>

                      <Switch.Root
                        checked={target.enabled}
                        onCheckedChange={(v) =>
                          handleSaveMultiStreamTarget(target.platform, v)
                        }
                        className={cn(
                          'relative h-5 w-9 rounded-full transition-colors',
                          target.enabled
                            ? 'bg-[#FFD700]'
                            : 'bg-slate-300 dark:bg-[#2a2a2a]'
                        )}
                      >
                        <Switch.Thumb
                          className={cn(
                            'block h-4 w-4 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                            target.enabled ? 'translate-x-4' : 'translate-x-0.5'
                          )}
                        />
                      </Switch.Root>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <Input
                        value={draft.rtmpUrl}
                        onChange={(e) =>
                          setRtmpDrafts((prev) => ({
                            ...prev,
                            [target.platform]: {
                              ...draft,
                              rtmpUrl: e.target.value,
                            },
                          }))
                        }
                        placeholder="RTMP Ingest URL"
                        className="sm:col-span-6 font-mono text-[11px]"
                      />
                      <Input
                        type="password"
                        value={draft.streamKey}
                        onChange={(e) =>
                          setRtmpDrafts((prev) => ({
                            ...prev,
                            [target.platform]: {
                              ...draft,
                              streamKey: e.target.value,
                            },
                          }))
                        }
                        placeholder={`Stream Key (${target.streamKeyMasked})`}
                        className="sm:col-span-4 font-mono text-[11px]"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        className="sm:col-span-2"
                        onClick={() =>
                          handleSaveMultiStreamTarget(target.platform)
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card
            className="xl:col-span-5"
            title="Nginx RTMP Relay Config"
            subtitle="Point OBS Studio to rtmp://localhost:1935/live"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  copyText('nginx', nginxConfig, 'nginx-rtmp.conf')
                }
                leftIcon={<Copy className="h-3.5 w-3.5" />}
              >
                Copy Config
              </Button>
            }
          >
            <pre className="max-h-96 overflow-auto rounded-lg border border-slate-200 dark:border-[#242934] bg-[#0B0D11] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
              {nginxConfig}
            </pre>
          </Card>
        </div>
      )}

      {/* TAB: Live Polls & Q&A */}
      {activeTab === 'polls-qa' && (
        <div className="space-y-6">
          <LivePolls
            activePoll={state.engagement.activePoll}
            pollHistory={state.engagement.pollHistory}
            onStateUpdate={setState}
            onNotice={showToast}
          />
          <QA
            qaQueue={state.engagement.qaQueue}
            onStateUpdate={setState}
            onNotice={showToast}
          />
        </div>
      )}

      {/* TAB: Viewer Trade Copier */}
      {activeTab === 'trade-copier' && (
        <TradeCopier
          sharedTrades={state.engagement.sharedTrades}
          spotMid={quote.mid}
          onStateUpdate={setState}
          onOpenCopyModal={setActiveCopyTrade}
          onNotice={showToast}
        />
      )}

      {/* TAB: Giveaways, Weekly Contest & Leaderboard */}
      {activeTab === 'giveaways-leaderboard' && (
        <div className="space-y-6">
          <Giveaways
            giveaway={state.engagement.giveaway}
            contestEntries={state.engagement.contestEntries}
            onStateUpdate={setState}
            onNotice={showToast}
          />
          <Leaderboard
            entries={state.engagement.leaderboard}
            showOnOverlay={state.overlaySettings.showLeaderboard}
            onToggleOverlay={(nextVal) =>
              handleToggleOverlaySetting('showLeaderboard', nextVal)
            }
          />
        </div>
      )}

      {/* TAB: Weekly Schedule & Reminders */}
      {activeTab === 'schedule' && (
        <StreamSchedule
          schedule={state.engagement.schedule}
          onStateUpdate={setState}
          onNotice={showToast}
        />
      )}

      {state.overlaySettings.showReactions && (
        <FloatingReactionsLayer
          reactions={floatingReactions}
          soundEnabled={state.engagement.reactionSoundEnabled}
        />
      )}

      <CopyTradeModal
        trade={activeCopyTrade}
        onClose={() => setActiveCopyTrade(null)}
        onStateUpdate={setState}
        onNotice={showToast}
      />

      {showAiAssistant && (
        <ChatOverlay
          open={showAiAssistant}
          onOpenChange={setShowAiAssistant}
        />
      )}
    </div>
  );
}
