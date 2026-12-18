'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Paperclip,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { AIResponse } from '@/components/chat/AIResponse';
import { VoiceInput } from '@/components/chat/VoiceInput';
import {
  PlaceOrderModal,
  type PlaceOrderInitialValues,
} from '@/components/modals/PlaceOrderModal';
import { AlertModal } from '@/components/modals/AlertModal';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useAppStore } from '@/lib/store';
import { calculatePositionPnl } from '@/lib/format';
import type {
  ChatAttachment,
  ChatConversation,
  ChatEntry,
  ChatHistoryResponse,
  ChatSendResponse,
  RateLimitInfo,
  TradeProposal,
  TradingContextSnapshot,
} from '@/lib/chatTypes';
import { cn } from '@/lib/utils';

export interface ChatInterfaceProps {
  mode?: 'full' | 'compact';
  conversationId?: string;
  messages?: ChatEntry[];
  onMessagesChange?: (messages: ChatEntry[]) => void;
  onConversationUpdate?: (conversation: ChatConversation) => void;
  onRateLimitUpdate?: (rateLimit: RateLimitInfo) => void;
  rateLimit?: RateLimitInfo | null;
  hideHeader?: boolean;
  className?: string;
}

const QUICK_ACTIONS = [
  'Analyze XAUUSD',
  "What's the trend?",
  'Suggest a trade',
] as const;

function formatMessageTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatInterface({
  mode = 'full',
  conversationId,
  messages: controlledMessages,
  onMessagesChange,
  onConversationUpdate,
  onRateLimitUpdate,
  rateLimit: controlledRateLimit,
  hideHeader = false,
  className,
}: ChatInterfaceProps) {
  const isCompact = mode === 'compact';

  const quote = useTradingStore((s) => s.quote);
  const timeframe = useTradingStore((s) => s.timeframe);
  const positions = useTradingStore((s) => s.positions);
  const tradeHistory = useTradingStore((s) => s.tradeHistory);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);
  const account = useAccountSummary();
  const currentSymbol = useAppStore((s) => s.currentSymbol);
  const setAppSymbol = useAppStore((s) => s.setSymbol);

  const [internalMessages, setInternalMessages] = useState<ChatEntry[]>([]);
  const [internalConvId, setInternalConvId] = useState<string | undefined>(
    conversationId
  );
  const [internalRateLimit, setInternalRateLimit] =
    useState<RateLimitInfo | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals triggered from AIResponse action buttons
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderInitial, setOrderInitial] = useState<
    PlaceOrderInitialValues | undefined
  >(undefined);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertInitial, setAlertInitial] = useState<{
    symbol: string;
    price: number;
  }>({ symbol: 'XAUUSD', price: quote.mid });

  const messages = controlledMessages ?? internalMessages;
  const activeConversationId = conversationId ?? internalConvId;
  const rateLimit = controlledRateLimit ?? internalRateLimit;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateMessages = useCallback(
    (updater: (prev: ChatEntry[]) => ChatEntry[]) => {
      if (onMessagesChange) {
        onMessagesChange(updater(messages));
      } else {
        setInternalMessages(updater);
      }
    },
    [messages, onMessagesChange]
  );

  // Load history autonomously when used standalone (e.g. inside ChatOverlay)
  useEffect(() => {
    if (controlledMessages !== undefined) return;
    let cancelled = false;
    setLoadingHistory(true);

    const url = conversationId
      ? `/api/chat/history?conversationId=${encodeURIComponent(conversationId)}`
      : '/api/chat/history';

    fetch(url, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load history'))))
      .then((data: ChatHistoryResponse) => {
        if (cancelled) return;
        setInternalConvId(data.activeConversationId);
        setInternalMessages(data.messages);
        setInternalRateLimit(data.rateLimit);
      })
      .catch(() => {
        if (!cancelled) {
          setInternalMessages([
            {
              id: 'sys-fallback',
              conversationId: 'local',
              userId: 'preview',
              role: 'system',
              content: 'Trading Assistant ready. Ask about XAUUSD levels, trend, or setups.',
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [controlledMessages, conversationId]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isThinking]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, isCompact ? 100 : 148)}px`;
  }, [input, isCompact]);

  const contextSnapshot = useMemo<TradingContextSnapshot>(
    () => ({
      symbol: currentSymbol || 'XAUUSD',
      timeframe,
      quote: {
        bid: quote.bid,
        ask: quote.ask,
        mid: quote.mid,
        spread: quote.spread,
        change24h: quote.change24h,
        changePercent24h: quote.changePercent24h,
      },
      account: {
        balance: account.balance,
        equity: account.equity,
        marginUsed: account.marginUsed,
        freeMargin: account.freeMargin,
        marginLevel: account.marginLevel,
        leverage: account.leverage,
        tier: account.tier,
        unrealizedPnl: account.unrealizedPnl,
      },
      openPositions: positions.map((p) => ({
        id: p.id,
        symbol: p.symbol,
        side: p.side,
        volumeLots: p.volumeLots,
        entryPrice: p.entryPrice,
        currentPrice: p.currentPrice,
        stopLoss: p.stopLoss,
        takeProfit: p.takeProfit,
        pnl: Number(
          (
            calculatePositionPnl(p.side, p.entryPrice, p.currentPrice, p.volumeLots) +
            p.swap +
            p.commission
          ).toFixed(2)
        ),
      })),
      recentTrades: tradeHistory.slice(0, 6).map((t) => ({
        id: t.id,
        symbol: t.symbol,
        side: t.side,
        volumeLots: t.volumeLots,
        entryPrice: t.entryPrice,
        closedPrice: t.currentPrice,
        realizedPnl: t.realizedPnl ?? 0,
        closedAt: t.closedAt,
      })),
    }),
    [account, currentSymbol, positions, quote, timeframe, tradeHistory]
  );

  const sendMessage = useCallback(
    async (
      rawText: string,
      options?: { regenerateMessageId?: string; explicitAttachments?: ChatAttachment[] }
    ) => {
      const trimmed = rawText.trim();
      const filesToSend = options?.explicitAttachments ?? attachments;
      if (!trimmed && filesToSend.length === 0 && !options?.regenerateMessageId) {
        return;
      }
      if (isThinking) return;

      setErrorMsg(null);
      setIsThinking(true);

      const optimisticId = `temp-user-${Date.now()}`;
      if (!options?.regenerateMessageId) {
        const optimisticUser: ChatEntry = {
          id: optimisticId,
          conversationId: activeConversationId ?? 'pending',
          userId: 'me',
          role: 'user',
          content: trimmed || 'Analyze attached chart screenshot.',
          timestamp: new Date().toISOString(),
          attachments: filesToSend.length > 0 ? filesToSend : undefined,
        };
        updateMessages((prev) => [...prev, optimisticUser]);
        setInput('');
        setAttachments([]);
      }

      try {
        // Hermes pentru Suggest a trade / What's the trend
        const isHermesQuery = trimmed === 'Suggest a trade' || trimmed === "What's the trend?";
        const endpoint = isHermesQuery ? '/api/ai/hermes-chat' : '/api/chat/send';
        
        const resp = await fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'PropPayoutsClient',
          },
          body: JSON.stringify({
            message: trimmed,
            conversationId: activeConversationId,
            attachments: filesToSend.length > 0 ? filesToSend : undefined,
            context: contextSnapshot,
            regenerateMessageId: options?.regenerateMessageId,
          }),
        });

        const data = (await resp.json()) as ChatSendResponse & { error?: string };
        if (!resp.ok) {
          throw new Error(data.error || `Request failed (${resp.status})`);
        }

        if (!conversationId) {
          setInternalConvId(data.conversation.id);
        }
        onConversationUpdate?.(data.conversation);
        onRateLimitUpdate?.(data.rateLimit);
        setInternalRateLimit(data.rateLimit);

        if (options?.regenerateMessageId) {
          const targetIdx = messages.findIndex(
            (m) => m.id === options.regenerateMessageId
          );
          const next =
            targetIdx >= 0
              ? [...messages.slice(0, targetIdx), data.aiMessage]
              : [...messages, data.aiMessage];
          if (onMessagesChange) {
            onMessagesChange(next);
          } else {
            setInternalMessages(next);
          }
        } else {
          updateMessages((prev) => [
            ...prev.filter((m) => m.id !== optimisticId),
            data.userMessage,
            data.aiMessage,
          ]);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach AI Trading Assistant.';
        setErrorMsg(msg);
      } finally {
        setIsThinking(false);
      }
    },
    [
      activeConversationId,
      attachments,
      contextSnapshot,
      conversationId,
      isThinking,
      messages,
      onConversationUpdate,
      onMessagesChange,
      onRateLimitUpdate,
      updateMessages,
    ]
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const allowed = files.slice(0, Math.max(0, 3 - attachments.length));
    for (const file of allowed) {
      if (!file.type.startsWith('image/')) {
        setErrorMsg('Only image chart screenshots (PNG, JPG, WebP) are supported.');
        continue;
      }
      if (file.size > 4 * 1024 * 1024) {
        setErrorMsg('Screenshot file must be smaller than 4 MB.');
        continue;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        setAttachments((prev) => [
          ...prev.slice(0, 2),
          {
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: file.type,
            dataUrl,
            sizeBytes: file.size,
          },
        ]);
      };
      reader.readAsDataURL(file);
    }

    e.target.value = '';
  };

  const handleCopyMessage = async (entry: ChatEntry) => {
    try {
      await navigator.clipboard.writeText(entry.content);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handlePlaceTrade = (proposal: TradeProposal) => {
    setOrderInitial({
      orderType: proposal.orderType,
      symbol: proposal.symbol,
      side: proposal.side,
      limitPrice: proposal.entryPrice,
      quantity: proposal.volumeLots,
      slTpMode: 'price',
      stopLossInput: proposal.stopLoss,
      takeProfitInput: proposal.takeProfit,
    });
    setOrderModalOpen(true);
  };

  const handleSetAlert = (symbol: string, targetPrice: number) => {
    setAlertInitial({ symbol, price: targetPrice });
    setAlertModalOpen(true);
  };

  const handleViewChart = (symbol: string) => {
    setAppSymbol(symbol);
    setActiveRoute('terminal');
  };

  return (
    <div
      className={cn(
        'flex flex-col h-full min-h-0 bg-white dark:bg-[#101318]',
        !hideHeader &&
          'rounded-xl border border-slate-200 dark:border-[#1E2430] overflow-hidden',
        className
      )}
    >
      {/* Header */}
      {!hideHeader && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFD700] to-[#FFA500] text-[#090B0E] shadow-xs">
              <Bot className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Trading Assistant
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>{isThinking ? 'Thinking...' : 'Ready'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {currentSymbol} ${quote.mid.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {rateLimit && (
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {rateLimit.remaining}/{rateLimit.limit} min
            </div>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div
        ref={scrollRef}
        className={cn(
          'flex-1 min-h-0 overflow-y-auto space-y-4',
          isCompact ? 'p-3' : 'p-4 sm:p-6'
        )}
      >
        {loadingHistory ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500 dark:text-slate-400 gap-2">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading conversation history...</span>
          </div>
        ) : (
          messages.map((entry) => {
            if (entry.role === 'system') {
              return (
                <div
                  key={entry.id}
                  className="mx-auto max-w-xl text-center text-xs italic text-slate-500 dark:text-slate-400 py-1"
                >
                  {entry.content}
                </div>
              );
            }

            if (entry.role === 'user') {
              return (
                <div key={entry.id} className="flex justify-end">
                  <div className="group max-w-[85%] sm:max-w-[75%] space-y-1.5">
                    <div className="rounded-2xl rounded-tr-sm bg-blue-600 px-3.5 py-2.5 text-sm text-white shadow-xs">
                      {entry.attachments && entry.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {entry.attachments.map((att) => (
                            <img
                              key={att.id}
                              src={att.dataUrl}
                              alt={att.name}
                              className="max-h-36 rounded-lg border border-white/20 object-cover"
                            />
                          ))}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {entry.content}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(entry)}
                        aria-label="Copy message"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {copiedId === entry.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <span>{formatMessageTime(entry.timestamp)}</span>
                    </div>
                  </div>
                </div>
              );
            }

            // AI message (left-aligned, gray/obsidian)
            return (
              <div key={entry.id} className="flex justify-start">
                <div
                  className={cn(
                    'group space-y-1.5',
                    isCompact ? 'max-w-[95%]' : 'max-w-[92%] sm:max-w-[82%]'
                  )}
                >
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 dark:border-[#242B38] bg-slate-100 dark:bg-[#161B23] px-4 py-3">
                    <AIResponse
                      content={entry.content}
                      rich={entry.rich}
                      compact={isCompact}
                      onPlaceTrade={handlePlaceTrade}
                      onSetAlert={handleSetAlert}
                      onViewChart={handleViewChart}
                    />
                  </div>

                  <div className="flex items-center gap-3 px-1 text-[11px] text-slate-400 font-mono tabular-nums">
                    <span>{formatMessageTime(entry.timestamp)}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage(entry)}
                      className="inline-flex items-center gap-1 font-sans hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                    >
                      {copiedId === entry.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isThinking}
                      onClick={() =>
                        void sendMessage('', { regenerateMessageId: entry.id })
                      }
                      className="inline-flex items-center gap-1 font-sans hover:text-[#D97706] dark:hover:text-[#FFD700] transition-colors disabled:opacity-40"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Typing Indicator */}
        {isThinking && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 dark:border-[#242B38] bg-slate-100 dark:bg-[#161B23] px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-[#D97706] dark:text-[#FFD700]"
                aria-hidden="true"
              />
              <span>AI is thinking...</span>
            </div>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="shrink-0 p-0.5 hover:opacity-80"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Actions & Input Area */}
      <div className="border-t border-slate-200 dark:border-[#1E2430] p-3 space-y-2.5 shrink-0 bg-slate-50/70 dark:bg-[#0D1016]">
        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_ACTIONS.map((promptText) => (
            <button
              key={promptText}
              type="button"
              disabled={isThinking}
              onClick={() => void sendMessage(promptText)}
              className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#16181D] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 hover:text-[#B45309] dark:hover:text-[#FFD700] transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {promptText}
            </button>
          ))}
        </div>

        {/* Pending Screenshot Attachments */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] p-1.5 pr-2 text-xs"
              >
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  className="h-8 w-8 rounded object-cover"
                />
                <span className="max-w-32 truncate text-slate-700 dark:text-slate-200">
                  {att.name}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                  }
                  aria-label={`Remove ${att.name}`}
                  className="text-slate-400 hover:text-red-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Composer Row */}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={isThinking || attachments.length >= 3}
            onClick={() => fileInputRef.current?.click()}
            title="Attach chart screenshot"
            aria-label="Attach chart screenshot"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] text-slate-500 dark:text-slate-300 hover:border-[#FFD700]/50 hover:text-[#D97706] dark:hover:text-[#FFD700] transition-colors disabled:opacity-40"
          >
            {attachments.length > 0 ? (
              <ImagePlus className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" aria-hidden="true" />
            ) : (
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about XAUUSD levels, risk, or trade setups..."
            aria-label="Message Trading Assistant"
            className="flex-1 resize-none rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#16181D] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#FFD700]"
          />

          <VoiceInput
            compact={isCompact}
            disabled={isThinking}
            onTranscriptReady={(text, autoSend) => {
              if (autoSend) {
                void sendMessage(text);
              } else {
                setInput((prev) => (prev ? `${prev} ${text}` : text));
                textareaRef.current?.focus();
              }
            }}
          />

          <button
            type="button"
            disabled={isThinking || (!input.trim() && attachments.length === 0)}
            onClick={() => void sendMessage(input)}
            aria-label="Send message"
            className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3.5 text-xs font-semibold text-[#090B0E] transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {!isCompact && <span>Send</span>}
          </button>
        </div>
      </div>

      {/* Trade & Alert Modals triggered by AI Actions */}
      <PlaceOrderModal
        open={orderModalOpen}
        onOpenChange={setOrderModalOpen}
        initialValues={orderInitial}
      />
      <AlertModal
        open={alertModalOpen}
        onOpenChange={setAlertModalOpen}
        initialSymbol={alertInitial.symbol}
        initialPrice={alertInitial.price}
      />
    </div>
  );
}
