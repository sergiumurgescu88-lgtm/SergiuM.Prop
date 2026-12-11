'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import type {
  ChatConversation,
  ChatEntry,
  ChatHistoryResponse,
  RateLimitInfo,
} from '@/lib/chatTypes';
import { cn } from '@/lib/utils';

export function ChatWorkspace() {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async (targetConvId?: string, targetPage = 1) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (targetConvId) qs.set('conversationId', targetConvId);
      qs.set('page', String(targetPage));
      qs.set('limit', '30');

      const resp = await fetch(`/api/chat/history?${qs.toString()}`, {
        credentials: 'include',
      });
      if (!resp.ok) throw new Error('Unable to fetch chat history.');
      const data = (await resp.json()) as ChatHistoryResponse;

      setConversations(data.conversations);
      setActiveConversationId(data.activeConversationId);
      setRateLimit(data.rateLimit);
      setHasMore(data.pagination.hasMore);
      setPage(data.pagination.page);

      if (targetPage > 1) {
        setMessages((prev) => [...data.messages, ...prev]);
      } else {
        setMessages(data.messages);
      }
    } catch {
      // Keep current state on transient failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(undefined, 1);
  }, [loadHistory]);

  const handleNewChat = async () => {
    try {
      const resp = await fetch('/api/chat/conversations', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ title: 'New XAUUSD Session' }),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        conversation: ChatConversation;
        conversations: ChatConversation[];
      };
      setConversations(data.conversations);
      setActiveConversationId(data.conversation.id);
      setMobileSidebarOpen(false);
      await loadHistory(data.conversation.id, 1);
    } catch {
      // Ignore transient network failure
    }
  };

  const handleSelectConversation = async (convId: string) => {
    setMobileSidebarOpen(false);
    await loadHistory(convId, 1);
  };

  const handleClearHistory = async (targetConvId?: string) => {
    try {
      const url = targetConvId
        ? `/api/chat/clear?conversationId=${encodeURIComponent(targetConvId)}`
        : '/api/chat/clear';
      const resp = await fetch(url, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'PropPayoutsClient' },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        conversations: ChatConversation[];
        activeConversationId: string;
      };
      setConversations(data.conversations);
      setActiveConversationId(data.activeConversationId);
      await loadHistory(data.activeConversationId, 1);
    } catch {
      // Ignore error
    }
  };

  const handleExportTranscript = () => {
    const activeConv = conversations.find((c) => c.id === activeConversationId);
    const lines = [
      `# ${activeConv?.title ?? 'PropPayouts Dashboard Trading Assistant'}`,
      `Exported: ${new Date().toISOString()}`,
      '',
      ...messages.map(
        (m) =>
          `## ${m.role.toUpperCase()} (${m.timestamp})\n${m.content}\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `aurumdesk-chat-${activeConversationId || 'session'}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0D0F13] border-r border-slate-200 dark:border-[#1E2430]">
      <div className="flex flex-col min-h-0 flex-1">
        <div className="flex items-center justify-between gap-2 p-3 border-b border-slate-200 dark:border-[#1E2430]">
          <button
            type="button"
            onClick={() => void handleNewChat()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-2 text-xs font-semibold text-[#090B0E] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close chat history"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Conversations */}
        <div className="p-3 border-b border-slate-200 dark:border-[#1E2430]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter conversations..."
              aria-label="Filter conversations"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#141820] pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#FFD700]"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading && conversations.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500">
              Loading sessions...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500">
              No matching conversations.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const active = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={cn(
                    'group flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                    active
                      ? 'bg-[#FFD700]/12 text-[#B45309] dark:text-[#FFD700]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                  )}
                  onClick={() => void handleSelectConversation(conv.id)}
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <MessageSquare
                      className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-75"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">
                        {conv.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {conv.messageCount} msgs
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleClearHistory(conv.id);
                    }}
                    aria-label={`Delete ${conv.title}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 transition-opacity"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Settings Footer: Clear History & Export */}
      <div className="p-3 border-t border-slate-200 dark:border-[#1E2430] space-y-2">
        <button
          type="button"
          onClick={handleExportTranscript}
          className="w-full flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242B38] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 transition-colors"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export Transcript</span>
        </button>

        <button
          type="button"
          onClick={() => void handleClearHistory()}
          className="w-full flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242B38] px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear All History</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100vh-12rem)] min-h-[560px] rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 h-full">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <div className="lg:hidden flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016]">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242B38] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <Menu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>History ({conversations.length})</span>
          </button>

          {hasMore && (
            <button
              type="button"
              onClick={() => void loadHistory(activeConversationId, page + 1)}
              className="text-xs font-medium text-[#B45309] dark:text-[#FFD700]"
            >
              Load older
            </button>
          )}
        </div>

        {hasMore && (
          <div className="hidden lg:flex justify-center py-1.5 border-b border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016]">
            <button
              type="button"
              onClick={() => void loadHistory(activeConversationId, page + 1)}
              className="text-xs font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
            >
              Load earlier messages
            </button>
          </div>
        )}

        <ChatInterface
          mode="full"
          hideHeader={false}
          conversationId={activeConversationId}
          messages={messages}
          onMessagesChange={setMessages}
          onConversationUpdate={(updated) =>
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === updated.id);
              if (!exists) return [updated, ...prev];
              return prev.map((c) => (c.id === updated.id ? updated : c));
            })
          }
          rateLimit={rateLimit}
          onRateLimitUpdate={setRateLimit}
          className="border-0 rounded-none flex-1 min-h-0"
        />
      </div>
    </div>
  );
}
