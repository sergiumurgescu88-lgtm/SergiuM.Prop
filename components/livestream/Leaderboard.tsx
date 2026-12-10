'use client';

import { useMemo, useState } from 'react';
import { Award, Clock, CopyCheck, MessageSquare, Tv } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { ViewerLeaderboardEntry } from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

interface LeaderboardProps {
  entries: ViewerLeaderboardEntry[];
  showOnOverlay: boolean;
  onToggleOverlay: (nextVal: boolean) => void;
}

type SortKey = 'score' | 'watch' | 'chat' | 'trades';

export function Leaderboard({
  entries,
  showOnOverlay,
  onToggleOverlay,
}: LeaderboardProps) {
  const [sortBy, setSortBy] = useState<SortKey>('score');

  const sorted = useMemo(() => {
    const copy = [...entries];
    if (sortBy === 'watch') {
      return copy.sort((a, b) => b.watchMinutes - a.watchMinutes);
    }
    if (sortBy === 'chat') {
      return copy.sort((a, b) => b.chatMessages - a.chatMessages);
    }
    if (sortBy === 'trades') {
      return copy.sort((a, b) => b.copiedPnlUsd - a.copiedPnlUsd);
    }
    return copy.sort((a, b) => b.score - a.score);
  }, [entries, sortBy]);

  return (
    <Card
      title="Viewer Engagement Leaderboard"
      subtitle="Ranked across live watch time, chat activity, and copy-trade results"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleOverlay(!showOnOverlay)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0',
              showOnOverlay
                ? 'border-[#FFD700]/60 bg-[#FFD700]/15 text-[#D4AF37]'
                : 'border-slate-200 dark:border-[#242934] text-slate-500'
            )}
          >
            <Tv className="h-3.5 w-3.5" />
            OBS Overlay: {showOnOverlay ? 'Shown' : 'Hidden'}
          </button>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#131822] p-1 border border-slate-200 dark:border-[#242934]">
            {(
              [
                { id: 'score', label: 'Overall' },
                { id: 'watch', label: 'Watch' },
                { id: 'chat', label: 'Chat' },
                { id: 'trades', label: 'Copied P&L' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortBy(tab.id)}
                className={cn(
                  'px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0',
                  sortBy === tab.id
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-[#242934] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="py-2.5 pr-3">Rank</th>
              <th className="py-2.5 pr-3">Viewer</th>
              <th className="py-2.5 pr-3">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Watch
                </span>
              </th>
              <th className="py-2.5 pr-3">
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" /> Chat
                </span>
              </th>
              <th className="py-2.5 pr-3">
                <span className="inline-flex items-center gap-1">
                  <CopyCheck className="h-3 w-3" /> Copied P&amp;L
                </span>
              </th>
              <th className="py-2.5 pr-3">Reward Tier</th>
              <th className="py-2.5 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1C222D]">
            {sorted.map((item, idx) => (
              <tr key={item.viewer} className="hover:bg-slate-50/70 dark:hover:bg-[#141923]">
                <td className="py-3 pr-3 font-mono font-bold text-[#D4AF37]">
                  #{idx + 1}
                </td>
                <td className="py-3 pr-3">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {item.viewer}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">
                    {item.platform}
                  </div>
                </td>
                <td className="py-3 pr-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {Math.floor(item.watchMinutes / 60)}h {item.watchMinutes % 60}m
                </td>
                <td className="py-3 pr-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                  {item.chatMessages} msgs
                </td>
                <td className="py-3 pr-3 font-mono tabular-nums">
                  <span
                    className={
                      item.copiedPnlUsd >= 0 ? 'text-emerald-500' : 'text-red-500'
                    }
                  >
                    {item.copiedPnlUsd >= 0 ? '+' : ''}$
                    {item.copiedPnlUsd.toLocaleString('en-US')}
                  </span>
                  <span className="ml-1.5 text-[11px] text-slate-400">
                    ({item.copiedTradesCount})
                  </span>
                </td>
                <td className="py-3 pr-3">
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF37]">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.badge}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.discountReward}
                  </div>
                </td>
                <td className="py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {item.score.toLocaleString('en-US')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
