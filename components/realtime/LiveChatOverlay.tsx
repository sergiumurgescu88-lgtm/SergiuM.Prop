'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Flag,
  MessageSquare,
  Minimize2,
  Pin,
  Send,
  Smile,
  Sparkles,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { marketWsClient } from '@/lib/websocket';
import { useTradingStore } from '@/hooks/useTradingStore';
import type { ChatMessage } from '@/types';
import { cn } from '@/lib/utils';

interface ChatViewer {
  userId: string;
  name: string;
  role: 'host' | 'ai' | 'member';
}

interface DeskChatEntry extends ChatMessage {
  senderName: string;
  pinned?: boolean;
  reported?: boolean;
}

const VIEWERS: ChatViewer[] = [
  { userId: 'host-1', name: 'Desk Host', role: 'host' },
  { userId: 'ai-quant', name: 'Aurum AI Analyst', role: 'ai' },
  { userId: 'u-mercer', name: 'A. Mercer', role: 'member' },
  { userId: 'u-volkov', name: 'E. Volkov', role: 'member' },
  { userId: 'u-nakamura', name: 'K. Nakamura', role: 'member' },
  { userId: 'u-vance', name: 'Sergiu Murgescu', role: 'member' },
];

const EMOJIS = ['📈', '📉', '🥇', '💰', '🎯', '⚠️', '🔥', '👍'] as const;

const INITIAL_MESSAGES: DeskChatEntry[] = [
  {
    id: 'chat-sys-1',
    userId: 'system',
    senderName: 'Desk System',
    message: 'New York Session Desk Stream connected. Moderation is active.',
    timestamp: '11:30 UTC',
    type: 'system',
  },
  {
    id: 'chat-ai-1',
    userId: 'ai-quant',
    senderName: 'Aurum AI Analyst',
    message:
      'XAUUSD holding above intraday VWAP ($3,702.40). Key buy-side liquidity sits at $3,712.00 ahead of US CPI.',
    timestamp: '11:34 UTC',
    type: 'ai',
    pinned: true,
    metadata: { symbol: 'XAUUSD', confidence: 84 },
  },
  {
    id: 'chat-u-1',
    userId: 'u-mercer',
    senderName: 'A. Mercer',
    message: 'Scaling 0.50 lots on pullback toward $3,701.80.',
    timestamp: '11:38 UTC',
    type: 'user',
  },
];

export interface LiveChatOverlayProps {
  variant?: 'floating' | 'docked';
  className?: string;
}

export function LiveChatOverlay({
  variant = 'docked',
  className,
}: LiveChatOverlayProps) {
  const quote = useTradingStore((s) => s.quote);
  const [messages, setMessages] = useState<DeskChatEntry[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showViewers, setShowViewers] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [mutedUsers, setMutedUsers] = useState<Set<string>>(new Set());
  const [blockedUsers, setBlockedUsers] = useState<Set<string>>(new Set());
  const [modFeedback, setModFeedback] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = marketWsClient.onChatMessage((incoming) => {
      const viewer = VIEWERS.find((v) => v.userId === incoming.userId);
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        return [
          ...prev,
          {
            ...incoming,
            senderName: viewer?.name ?? incoming.userId,
          },
        ];
      });
    });

    return () => unsub();
  }, []);

  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (m) => !blockedUsers.has(m.userId) && !mutedUsers.has(m.userId)
      ),
    [messages, blockedUsers, mutedUsers]
  );

  const pinnedMessages = useMemo(
    () => visibleMessages.filter((m) => m.pinned),
    [visibleMessages]
  );

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [visibleMessages.length]);

  const showNotice = (text: string) => {
    setModFeedback(text);
    setTimeout(() => setModFeedback(null), 2600);
  };

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const nowLabel = new Date().toISOString().slice(11, 16) + ' UTC';
    const userMsg: DeskChatEntry = {
      id: `msg-${Date.now()}`,
      userId: 'u-vance',
      senderName: 'Sergiu Murgescu',
      message: trimmed,
      timestamp: nowLabel,
      type: 'user',
    };

    setMessages((prev) => [...prev, userMsg]);
    marketWsClient.sendChatMessage(userMsg);
    setInput('');
    setShowEmojiPicker(false);

    // Optional AI desk reply if prompt asks AI or mentions XAUUSD/gold
    if (
      trimmed.toLowerCase().includes('@ai') ||
      trimmed.toLowerCase().includes('gold') ||
      trimmed.toLowerCase().includes('level')
    ) {
      setTimeout(() => {
        const aiMsg: DeskChatEntry = {
          id: `msg-ai-${Date.now()}`,
          userId: 'ai-quant',
          senderName: 'Aurum AI Analyst',
          message: `Spot XAUUSD at $${quote.mid.toFixed(
            2
          )} · Nearest structural support $${(quote.mid - 4.2).toFixed(
            2
          )}, upside target $${(quote.mid + 6.5).toFixed(2)}.`,
          timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
          type: 'ai',
          metadata: { symbol: 'XAUUSD', confidence: 81 },
        };
        setMessages((prev) => [...prev, aiMsg]);
      }, 450);
    }
  };

  const togglePin = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m))
    );
  };

  const toggleMuteUser = (userId: string, name: string) => {
    setMutedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
        showNotice(`Unmuted ${name}.`);
      } else {
        next.add(userId);
        showNotice(`Muted ${name}.`);
      }
      return next;
    });
  };

  const blockUser = (userId: string, name: string) => {
    setBlockedUsers((prev) => new Set(prev).add(userId));
    showNotice(`Blocked ${name} from chat feed.`);
  };

  const reportMessage = (id: string, name: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, reported: true } : m))
    );
    showNotice(`Message from ${name} flagged for desk review.`);
  };

  if (variant === 'floating' && minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-[#FFD700]/40 bg-[#101318] px-4 py-2.5 text-xs font-semibold text-[#FFD700] shadow-2xl hover:bg-[#161B23]"
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span>Live Desk Chat ({visibleMessages.length})</span>
      </button>
    );
  }

  return (
    <section
      aria-label="Live stream chat overlay"
      className={cn(
        'flex flex-col rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden',
        variant === 'floating'
          ? 'fixed bottom-4 left-4 z-40 w-[92vw] max-w-sm shadow-2xl'
          : 'w-full',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Desk Chat
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {VIEWERS.length - blockedUsers.size} active viewers · Mention @ai for levels
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowViewers((v) => !v)}
            aria-label="Toggle active viewers list"
            className={cn(
              'flex items-center gap-1 rounded-lg px-2 py-1 text-xs border transition-colors',
              showViewers
                ? 'border-[#FFD700]/50 bg-[#FFD700]/10 text-[#B45309] dark:text-[#FFD700]'
                : 'border-slate-200 dark:border-[#262B36] text-slate-600 dark:text-slate-300'
            )}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono tabular-nums">{VIEWERS.length}</span>
          </button>

          {variant === 'floating' && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize chat window"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <Minimize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Moderation Notice */}
      {modFeedback && (
        <div className="px-3 py-1.5 bg-[#FFD700]/10 border-b border-[#FFD700]/30 text-[11px] font-medium text-[#B45309] dark:text-[#FFD700]">
          {modFeedback}
        </div>
      )}

      {/* Pinned Messages Banner */}
      {pinnedMessages.length > 0 && (
        <div className="px-3 py-2 bg-amber-500/5 border-b border-slate-200 dark:border-[#1E2430] space-y-1">
          {pinnedMessages.map((pin) => (
            <div
              key={`pin-${pin.id}`}
              className="flex items-start justify-between gap-2 text-[11px]"
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <Pin
                  className="h-3 w-3 text-[#FFD700] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="text-slate-700 dark:text-slate-200 truncate">
                  <strong className="text-[#B45309] dark:text-[#FFD700]">
                    {pin.senderName}:
                  </strong>{' '}
                  {pin.message}
                </span>
              </div>
              <button
                type="button"
                onClick={() => togglePin(pin.id)}
                aria-label="Unpin message"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Viewers Panel (if toggled) */}
      {showViewers && (
        <div className="px-3 py-2.5 border-b border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] max-h-40 overflow-y-auto space-y-1.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Active Viewers &amp; Moderation
          </div>
          {VIEWERS.map((viewer) => {
            const isMuted = mutedUsers.has(viewer.userId);
            const isBlocked = blockedUsers.has(viewer.userId);
            return (
              <div
                key={viewer.userId}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span
                  className={cn(
                    'truncate',
                    viewer.role === 'ai'
                      ? 'text-[#B45309] dark:text-[#FFD700] font-medium'
                      : 'text-slate-700 dark:text-slate-300'
                  )}
                >
                  {viewer.name}
                </span>
                {viewer.userId !== 'u-vance' && viewer.role !== 'ai' && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleMuteUser(viewer.userId, viewer.name)}
                      className="px-1.5 py-0.5 rounded text-[10px] border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-amber-500"
                    >
                      {isMuted ? 'Unmute' : 'Mute'}
                    </button>
                    {!isBlocked && (
                      <button
                        type="button"
                        onClick={() => blockUser(viewer.userId, viewer.name)}
                        className="px-1.5 py-0.5 rounded text-[10px] border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                      >
                        Block
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Messages Feed */}
      <div
        ref={listRef}
        className="h-72 overflow-y-auto p-3 space-y-2.5"
      >
        {visibleMessages.map((msg) => {
          const isAi = msg.type === 'ai';
          const isSystem = msg.type === 'system';

          return (
            <div
              key={msg.id}
              className={cn(
                'group rounded-lg border p-2.5 text-xs transition-colors',
                isAi
                  ? 'border-[#FFD700]/40 bg-[#FFD700]/10'
                  : isSystem
                  ? 'border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] text-slate-500 dark:text-slate-400'
                  : 'border-slate-200 dark:border-[#1E2430] bg-slate-50/70 dark:bg-[#141821]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 font-semibold',
                    isAi
                      ? 'text-[#B45309] dark:text-[#FFD700]'
                      : isSystem
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-slate-900 dark:text-slate-100'
                  )}
                >
                  {isAi && <Sparkles className="h-3 w-3" aria-hidden="true" />}
                  {msg.senderName}
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {String(msg.timestamp)}
                  </span>
                  {!isSystem && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => togglePin(msg.id)}
                        aria-label={msg.pinned ? 'Unpin message' : 'Pin message'}
                        className={cn(
                          'p-0.5 rounded hover:text-[#FFD700]',
                          msg.pinned ? 'text-[#FFD700]' : 'text-slate-400'
                        )}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      {msg.userId !== 'u-vance' && msg.type !== 'ai' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              toggleMuteUser(msg.userId, msg.senderName)
                            }
                            aria-label={`Mute ${msg.senderName}`}
                            className="p-0.5 rounded text-slate-400 hover:text-amber-500"
                          >
                            <VolumeX className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => blockUser(msg.userId, msg.senderName)}
                            aria-label={`Block ${msg.senderName}`}
                            className="p-0.5 rounded text-slate-400 hover:text-red-500"
                          >
                            <Ban className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              reportMessage(msg.id, msg.senderName)
                            }
                            aria-label={`Report message from ${msg.senderName}`}
                            className={cn(
                              'p-0.5 rounded hover:text-red-500',
                              msg.reported ? 'text-red-500' : 'text-slate-400'
                            )}
                          >
                            <Flag className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <p className="mt-1 text-slate-700 dark:text-slate-200 leading-relaxed">
                {msg.message}
              </p>
            </div>
          );
        })}
      </div>

      {/* Input & Emoji Bar */}
      <div className="relative p-3 border-t border-slate-200 dark:border-[#1E2430]">
        {showEmojiPicker && (
          <div className="absolute bottom-full left-3 mb-2 flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181B22] p-1.5 shadow-xl">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setInput((prev) => `${prev}${emoji}`)}
                className="h-7 w-7 rounded-md hover:bg-slate-100 dark:hover:bg-white/[0.06] text-sm"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEmojiPicker((v) => !v)}
            aria-label="Open emoji picker"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
          >
            <Smile className="h-4 w-4" aria-hidden="true" />
          </button>

          <Input
            aria-label="Send live desk chat message"
            placeholder="Share a level or ask @ai..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <Button
            variant="primary"
            size="md"
            onClick={handleSend}
            aria-label="Send chat message"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
