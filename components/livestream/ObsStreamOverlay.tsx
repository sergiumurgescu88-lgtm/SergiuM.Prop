'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Lock,
  Move,
  Radio,
  RotateCcw,
  Save,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { StreamAlerts } from '@/components/livestream/StreamAlerts';
import { FloatingReactionsLayer } from '@/components/livestream/Reactions';
import { useTradingStore } from '@/hooks/useTradingStore';
import type {
  LivestreamChatMessage,
  LivestreamStateSnapshot,
  OverlayWidgetConfig,
  OverlayWidgetId,
  ReactionEvent,
  StreamAlertEvent,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

type InteractionMode =
  | {
      type: 'drag';
      widgetId: OverlayWidgetId;
      startX: number;
      startY: number;
      origXPct: number;
      origYPct: number;
    }
  | {
      type: 'resize';
      widgetId: OverlayWidgetId;
      startX: number;
      startY: number;
      origWPct: number;
      origHPct: number;
    };

export function ObsStreamOverlay() {
  const quote = useTradingStore((s) => s.quote);
  const [state, setState] = useState<LivestreamStateSnapshot | null>(null);
  const [widgets, setWidgets] = useState<OverlayWidgetConfig[]>([]);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<ReactionEvent[]>(
    []
  );

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const interactionRef = useRef<InteractionMode | null>(null);

  const isObsQuery = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('obs') === '1';
  }, []);

  // Force true transparent viewport body for OBS Browser Source
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, []);

  const loadInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/livestream/state');
      if (res.ok) {
        const snapshot = (await res.json()) as LivestreamStateSnapshot;
        setState(snapshot);
        setWidgets(snapshot.overlayWidgets);
      }
    } catch {
      // Initial fetch retry handled by WebSocket
    }
  }, []);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  // Connect real-time WebSocket /ws/livestream with auto-reconnect
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closedByCleanup = false;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws/livestream`);

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as {
            type: string;
            payload: unknown;
          };
          if (parsed.type === 'livestream:state') {
            const snap = parsed.payload as LivestreamStateSnapshot;
            setState(snap);
            if (!interactionRef.current) {
              setWidgets(snap.overlayWidgets);
            }
          } else if (parsed.type === 'livestream:chat') {
            const msg = parsed.payload as LivestreamChatMessage;
            setState((prev) =>
              prev
                ? {
                    ...prev,
                    chatMessages: prev.chatMessages.some((m) => m.id === msg.id)
                      ? prev.chatMessages
                      : [...prev.chatMessages, msg].slice(-80),
                  }
                : prev
            );
          } else if (parsed.type === 'livestream:alert') {
            const alert = parsed.payload as StreamAlertEvent;
            setState((prev) =>
              prev
                ? {
                    ...prev,
                    recentAlerts: [alert, ...prev.recentAlerts].slice(0, 15),
                  }
                : prev
            );
          } else if (parsed.type === 'livestream:reaction') {
            const reaction = parsed.payload as ReactionEvent;
            setFloatingReactions((prev) => [...prev.slice(-18), reaction]);
            setTimeout(() => {
              setFloatingReactions((prev) =>
                prev.filter((r) => r.id !== reaction.id)
              );
            }, 3200);
          }
        } catch {
          // Ignore malformed frame
        }
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Pointer drag / resize listeners for widget positioning
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const active = interactionRef.current;
      const canvas = canvasRef.current;
      if (!active || !canvas) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPct = ((e.clientX - active.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - active.startY) / rect.height) * 100;

      setWidgets((prev) =>
        prev.map((w) => {
          if (w.id !== active.widgetId) return w;
          if (active.type === 'drag') {
            return {
              ...w,
              xPct: Math.max(0, Math.min(100 - w.wPct, Number((active.origXPct + dxPct).toFixed(1)))),
              yPct: Math.max(0, Math.min(100 - w.hPct, Number((active.origYPct + dyPct).toFixed(1)))),
            };
          }
          return {
            ...w,
            wPct: Math.max(16, Math.min(100 - w.xPct, Number((active.origWPct + dxPct).toFixed(1)))),
            hPct: Math.max(12, Math.min(100 - w.yPct, Number((active.origHPct + dyPct).toFixed(1)))),
          };
        })
      );
    };

    const onPointerUp = () => {
      interactionRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const saveLayout = async (nextWidgets?: OverlayWidgetConfig[], reset = false) => {
    setSaving(true);
    try {
      const res = await fetch('/api/livestream/overlay', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify(
          reset
            ? { resetLayout: true }
            : { overlayWidgets: nextWidgets ?? widgets }
        ),
      });
      if (res.ok) {
        const snap = (await res.json()) as LivestreamStateSnapshot;
        setState(snap);
        setWidgets(snap.overlayWidgets);
      }
    } finally {
      setSaving(false);
    }
  };

  const desk = state?.deskSnapshot;
  const spotMid = desk?.mid ?? quote.mid;
  const spotBid = desk?.bid ?? quote.bid;
  const spotAsk = desk?.ask ?? quote.ask;

  // Generate crisp SVG sparkline coordinates for XAUUSD mini-chart widget
  const sparkPoints = useMemo(() => {
    const pts: number[] = [];
    for (let i = 0; i < 24; i += 1) {
      const wave = Math.sin(i * 0.45) * 3.2 + i * 0.28;
      pts.push(spotMid - 5.5 + wave);
    }
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(0.5, max - min);
    return pts
      .map((val, idx) => {
        const x = (idx / (pts.length - 1)) * 100;
        const y = 90 - ((val - min) / span) * 75;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [spotMid]);

  const visibleChat = useMemo(
    () => (state?.chatMessages ?? []).filter((m) => !m.blocked).slice(-14),
    [state?.chatMessages]
  );

  const renderWidgetContent = (widget: OverlayWidgetConfig) => {
    if (!state || !desk) return null;

    if (widget.id === 'chart') {
      return (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FFD700]">
                  XAUUSD · SPOT GOLD
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">
                  <Radio className="h-2.5 w-2.5" />
                  {state.broadcast.status === 'live' ? 'LIVE' : 'STUDIO'}
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-2xl font-bold text-white">
                  ${spotMid.toFixed(2)}
                </span>
                <span className="text-xs text-emerald-400">
                  +{desk.changePercent.toFixed(2)}%
                </span>
              </div>
            </div>
            <div className="text-right font-mono text-xs tabular-nums text-slate-300">
              <div>Bid ${spotBid.toFixed(2)}</div>
              <div>Ask ${spotAsk.toFixed(2)}</div>
            </div>
          </div>

          <div className="my-2 flex-1 min-h-[70px] rounded-lg border border-white/10 bg-[#090B0E]/75 p-2">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
              <defs>
                <linearGradient id="obsGoldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFD700" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#FFD700" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon
                points={`0,100 ${sparkPoints} 100,100`}
                fill="url(#obsGoldGrad)"
              />
              <polyline
                fill="none"
                stroke="#FFD700"
                strokeWidth="1.6"
                points={sparkPoints}
              />
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
            <span>Host: Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate</span>
            <span className="text-[#FFD700]">
              {state.broadcast.viewersCount} watching
            </span>
          </div>
        </div>
      );
    }

    if (widget.id === 'pnl') {
      const pct = Math.min(100, Math.max(0, (desk.dailyPnl / desk.dailyTarget) * 100));
      return (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              Session P&amp;L
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              Win {desk.winRate.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-baseline justify-between font-mono tabular-nums">
            <span
              className={cn(
                'text-2xl font-bold',
                desk.dailyPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
              )}
            >
              {desk.dailyPnl >= 0 ? '+' : ''}${desk.dailyPnl.toFixed(2)}
            </span>
            <span className="text-xs text-slate-300">
              Eq ${desk.equity.toLocaleString('en-US', { minimumFractionDigits: 0 })}
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>Daily Target</span>
              <span>
                {pct.toFixed(0)}% of ${desk.dailyTarget.toFixed(0)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFD700] to-emerald-400"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      );
    }

    if (widget.id === 'positions') {
      return (
        <div className="flex h-full flex-col overflow-hidden">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              Active Positions ({desk.openPositions.length})
            </span>
            <span className="text-[11px] text-slate-400">Real-Time WS</span>
          </div>
          <div className="flex-1 overflow-hidden">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead className="text-[10px] uppercase text-slate-400 border-b border-white/10">
                <tr>
                  <th className="pb-1">Pair</th>
                  <th className="pb-1">Side</th>
                  <th className="pb-1">Lots</th>
                  <th className="pb-1">Entry</th>
                  <th className="pb-1 text-right">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-100">
                {desk.openPositions.slice(0, 5).map((pos) => (
                  <tr key={pos.id}>
                    <td className="py-1.5 font-semibold">{pos.symbol}</td>
                    <td
                      className={cn(
                        'py-1.5 font-semibold',
                        pos.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                      )}
                    >
                      {pos.side}
                    </td>
                    <td className="py-1.5">{pos.volumeLots.toFixed(2)}</td>
                    <td className="py-1.5">${pos.entryPrice.toFixed(2)}</td>
                    <td
                      className={cn(
                        'py-1.5 text-right font-semibold',
                        pos.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                      )}
                    >
                      {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (widget.id === 'trades') {
      return (
        <div className="flex h-full flex-col overflow-hidden">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              Recent Closed
            </span>
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="space-y-1.5 overflow-hidden">
            {desk.recentTrades.slice(0, 5).map((tr) => (
              <div
                key={tr.id}
                className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs font-mono tabular-nums"
              >
                <div>
                  <span
                    className={
                      tr.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                    }
                  >
                    {tr.side}
                  </span>{' '}
                  <span className="text-slate-200">{tr.volumeLots.toFixed(2)}L</span>
                </div>
                <span
                  className={cn(
                    'font-semibold',
                    tr.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                  )}
                >
                  {tr.pnl >= 0 ? '+' : ''}${tr.pnl.toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (widget.id === 'chat') {
      return (
        <div className="flex h-full flex-col overflow-hidden">
          <div className="mb-2 flex items-center justify-between text-xs border-b border-white/10 pb-1.5">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              Live Chat Stream
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              YT · TW · FB · TT
            </span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {visibleChat.map((msg) => (
              <div
                key={msg.id}
                className="rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs leading-snug"
              >
                <span className="mr-1.5 inline-block rounded bg-[#FFD700]/20 px-1 py-0.5 font-mono text-[9px] font-bold uppercase text-[#FFD700]">
                  {msg.platform.slice(0, 2)}
                </span>
                <span
                  className={cn(
                    'font-semibold mr-1',
                    msg.role === 'ai' || msg.role === 'bot'
                      ? 'text-[#FFD700]'
                      : msg.role === 'host'
                      ? 'text-emerald-400'
                      : 'text-sky-300'
                  )}
                >
                  {msg.author}:
                </span>
                <span className="text-slate-100">{msg.message}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (widget.id === 'alerts') {
      return (
        <StreamAlerts
          alerts={state.recentAlerts}
          settings={state.alertSettings}
        />
      );
    }

    if (widget.id === 'poll') {
      const poll =
        state.engagement?.activePoll ?? state.engagement?.pollHistory?.[0];
      return (
        <div className="flex h-full flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between text-xs border-b border-white/10 pb-1.5">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              {poll?.status === 'active' ? 'Live Poll · !vote' : 'Latest Poll'}
            </span>
            <span className="font-mono text-[10px] text-slate-300 tabular-nums">
              {poll?.totalVotes ?? 0} votes
            </span>
          </div>
          {!poll ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              No active poll — launch from Studio
            </div>
          ) : (
            <div className="mt-2 flex-1 space-y-2 overflow-hidden">
              <div className="text-xs font-semibold text-white line-clamp-2">
                {poll.question}
              </div>
              <div className="space-y-1.5">
                {poll.options.slice(0, 4).map((opt) => {
                  const pct =
                    poll.totalVotes > 0
                      ? Math.round((opt.votes / poll.totalVotes) * 100)
                      : 0;
                  const winner = poll.winnerIndex === opt.index;
                  return (
                    <div key={opt.id} className="space-y-0.5 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="truncate text-slate-200">
                          <span className="font-mono text-[#FFD700] mr-1">
                            !{opt.index}
                          </span>
                          {opt.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-300 shrink-0">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            winner ? 'bg-emerald-400' : 'bg-[#FFD700]'
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (widget.id === 'qa') {
      const featured = state.engagement?.qaQueue?.find(
        (q) => q.status === 'featured'
      );
      const giveawayWinner = state.engagement?.giveaway?.winner;
      return (
        <div className="flex h-full flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between text-xs border-b border-white/10 pb-1.5">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              {featured
                ? 'Live Q&A Spotlight'
                : giveawayWinner
                ? 'Giveaway Winner'
                : 'Q&A Queue (!ask)'}
            </span>
            <span className="font-mono text-[10px] text-slate-300">
              {featured
                ? `${featured.author} · ${featured.platform.toUpperCase()}`
                : 'Sergiu Murgescu'}
            </span>
          </div>
          {featured ? (
            <div className="mt-2 flex-1 flex flex-col justify-between gap-1.5 overflow-hidden">
              <p className="text-xs font-semibold text-white line-clamp-3">
                &ldquo;{featured.question}&rdquo;
              </p>
              {featured.aiSupportingData && (
                <div className="flex items-center justify-between rounded bg-white/[0.06] px-2 py-1 font-mono text-[10px] tabular-nums">
                  <span className="text-emerald-400">
                    Sup ${featured.aiSupportingData.support.toFixed(0)}
                  </span>
                  <span className="text-[#FFD700]">
                    {featured.aiSupportingData.bias}
                  </span>
                  <span className="text-red-400">
                    Res ${featured.aiSupportingData.resistance.toFixed(0)}
                  </span>
                </div>
              )}
            </div>
          ) : giveawayWinner ? (
            <div className="mt-2 flex-1 flex flex-col justify-center gap-1 text-xs">
              <div className="font-bold text-emerald-400">
                Congrats {giveawayWinner.viewer}!
              </div>
              <div className="font-mono text-[11px] text-slate-200">
                Claim: {giveawayWinner.claimCode}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Ask Sergiu in chat with !ask &lt;question&gt;
            </div>
          )}
        </div>
      );
    }

    if (widget.id === 'leaderboard') {
      const leaders = (state.engagement?.leaderboard ?? []).slice(0, 5);
      return (
        <div className="flex h-full flex-col overflow-hidden">
          <div className="mb-1.5 flex items-center justify-between text-xs border-b border-white/10 pb-1">
            <span className="font-bold uppercase tracking-wider text-[#FFD700]">
              Top Viewers
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              Watch · Chat · Copy
            </span>
          </div>
          <div className="space-y-1.5 overflow-hidden text-[11px]">
            {leaders.map((entry, idx) => (
              <div
                key={entry.viewer}
                className="flex items-center justify-between rounded bg-white/[0.04] px-2 py-1"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-bold text-[#FFD700]">
                    #{idx + 1}
                  </span>
                  <span className="truncate font-medium text-white">
                    {entry.viewer}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-emerald-400 shrink-0">
                  {entry.score} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      ref={canvasRef}
      className="relative w-screen h-screen overflow-hidden bg-transparent text-white select-none"
    >
      {widgets
        .filter((w) => w.visible)
        .map((widget) => {
          const isAlerts = widget.id === 'alerts';
          return (
            <div
              key={widget.id}
              style={{
                left: `${widget.xPct}%`,
                top: `${widget.yPct}%`,
                width: `${widget.wPct}%`,
                height: `${widget.hPct}%`,
              }}
              className={cn(
                'absolute transition-shadow',
                isAlerts && !editMode
                  ? 'bg-transparent border-transparent p-0'
                  : 'rounded-xl border border-[#FFD700]/30 bg-[#0B0E14]/88 backdrop-blur-md p-3.5 shadow-2xl',
                editMode && 'ring-2 ring-[#FFD700]/70 cursor-move'
              )}
            >
              {editMode && (
                <div
                  onPointerDown={(e) => {
                    e.preventDefault();
                    interactionRef.current = {
                      type: 'drag',
                      widgetId: widget.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origXPct: widget.xPct,
                      origYPct: widget.yPct,
                    };
                  }}
                  className="mb-1.5 flex items-center justify-between rounded bg-[#FFD700]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FFD700] cursor-move"
                >
                  <span className="flex items-center gap-1">
                    <Move className="h-3 w-3" />
                    {widget.title}
                  </span>
                  <span className="font-mono">
                    {widget.wPct.toFixed(0)}% × {widget.hPct.toFixed(0)}%
                  </span>
                </div>
              )}

              <div className={cn('w-full', editMode ? 'h-[calc(100%-24px)]' : 'h-full')}>
                {renderWidgetContent(widget)}
              </div>

              {editMode && (
                <button
                  type="button"
                  aria-label={`Resize ${widget.title}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    interactionRef.current = {
                      type: 'resize',
                      widgetId: widget.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origWPct: widget.wPct,
                      origHPct: widget.hPct,
                    };
                  }}
                  className="absolute bottom-1 right-1 h-4 w-4 rounded-sm bg-[#FFD700] text-[#090B0E] cursor-nwse-resize flex items-center justify-center text-[9px] font-bold"
                >
                  ↘
                </button>
              )}
            </div>
          );
        })}

      {/* Real-time Floating Emoji Reactions Overlay */}
      {state?.overlaySettings?.showReactions !== false && (
        <FloatingReactionsLayer
          reactions={floatingReactions}
          soundEnabled={state?.engagement?.reactionSoundEnabled ?? false}
        />
      )}

      {/* Floating OBS Layout Toolbar (hidden cleanly when locked or ?obs=1 until hovered) */}
      {!isObsQuery && (
        <div className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl border border-white/15 bg-[#0D1016]/90 px-3 py-1.5 text-xs shadow-xl backdrop-blur-md">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              wsConnected ? 'bg-emerald-400' : 'bg-amber-400'
            )}
          />
          <span className="font-medium text-slate-200">
            1920×1080 OBS Overlay
          </span>
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            {editMode ? (
              <>
                <Lock className="h-3 w-3 text-[#FFD700]" />
                Lock Layout
              </>
            ) : (
              <>
                <Unlock className="h-3 w-3 text-[#FFD700]" />
                Edit Widgets
              </>
            )}
          </button>

          {editMode && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveLayout(widgets, false)}
                className="inline-flex items-center gap-1 rounded-md bg-[#FFD700] px-2 py-1 text-[11px] font-semibold text-[#090B0E] hover:bg-[#F5C400]"
              >
                <Save className="h-3 w-3" />
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveLayout(undefined, true)}
                className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
