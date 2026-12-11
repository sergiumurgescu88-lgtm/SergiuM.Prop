'use client';

import { useState } from 'react';
import {
  Award,
  Gift,
  Plus,
  Sparkles,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type {
  ContestTradeEntry,
  LivestreamStateSnapshot,
  StreamGiveaway,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

interface GiveawaysProps {
  giveaway: StreamGiveaway | null;
  contestEntries: ContestTradeEntry[];
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
}

export function Giveaways({
  giveaway,
  contestEntries,
  onStateUpdate,
  onNotice,
}: GiveawaysProps) {
  const [title, setTitle] = useState('London Session Institutional Drop');
  const [prize, setPrize] = useState('50% Off 3-Month Pro Desk Subscription');
  const [keyword, setKeyword] = useState('!giveaway');
  const [entryViewer, setEntryViewer] = useState('Elena_Gold');

  // Best Trade of the Week Contest submission
  const [contestViewer, setContestViewer] = useState('Stefan_M15');
  const [contestSide, setContestSide] = useState<'BUY' | 'SELL'>('BUY');
  const [returnPct, setReturnPct] = useState('4.2');
  const [pnlUsd, setPnlUsd] = useState('2100');
  const [notes, setNotes] = useState('XAUUSD London sweep into NY continuation');
  const [busy, setBusy] = useState<string | null>(null);

  const callGiveawayApi = async (
    payload: Record<string, unknown>,
    actionName: string,
    successMsg?: string
  ) => {
    setBusy(actionName);
    try {
      const res = await fetch('/api/livestream/giveaways', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Action failed.');
        return;
      }
      onStateUpdate(data as LivestreamStateSnapshot);
      if (successMsg) onNotice?.('ok', successMsg);
    } catch {
      onNotice?.('err', 'Network error while updating giveaways.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <Card
        className="xl:col-span-6"
        title="Automated Stream Giveaways"
        subtitle={`Entry command: ${giveaway?.keyword ?? '!giveaway'} in chat or manual entry`}
      >
        <div className="space-y-5">
          {giveaway ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#242934] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Gift className="h-4 w-4 text-[#D4AF37]" />
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {giveaway.title}
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Prize: <span className="font-semibold text-[#D4AF37]">{giveaway.prize}</span>
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {giveaway.entries.length} entries · {giveaway.status.toUpperCase()}
                </span>
              </div>

              {giveaway.winner && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-500 shrink-0" />
                    <div className="text-xs">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        Winner: {giveaway.winner.viewer}
                      </span>
                      <span className="ml-2 font-mono text-slate-500 dark:text-slate-300">
                        Claim: {giveaway.winner.claimCode}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[160px]">
                  <Input
                    label="Enter Viewer"
                    value={entryViewer}
                    onChange={(e) => setEntryViewer(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  loading={busy === 'enter'}
                  disabled={giveaway.status !== 'open'}
                  onClick={() =>
                    callGiveawayApi(
                      {
                        action: 'enter',
                        viewer: entryViewer.trim() || 'Viewer',
                        platform: 'youtube',
                      },
                      'enter',
                      'Viewer entered into active giveaway.'
                    )
                  }
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                >
                  Enter (!giveaway)
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  loading={busy === 'draw'}
                  disabled={giveaway.entries.length === 0 || giveaway.status !== 'open'}
                  onClick={() =>
                    callGiveawayApi(
                      { action: 'draw' },
                      'draw',
                      'Random winner selected and announced in chat!'
                    )
                  }
                  leftIcon={<Award className="h-3.5 w-3.5" />}
                >
                  Draw Winner
                </Button>
              </div>

              {giveaway.entries.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-[#1E2430] text-xs text-slate-500 dark:text-slate-400">
                  Recent entrants:{' '}
                  {giveaway.entries
                    .slice(-8)
                    .map((e) => e.viewer)
                    .join(' · ')}
                </div>
              )}
            </div>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              callGiveawayApi(
                {
                  action: 'create',
                  title: title.trim(),
                  prize: prize.trim(),
                  keyword: keyword.trim() || '!giveaway',
                },
                'create',
                'New live giveaway started!'
              );
            }}
            className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#242934]"
          >
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Start New Giveaway Round
            </h4>
            <Input
              label="Giveaway Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Prize Reward"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
              />
              <Input
                label="Chat Command"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              loading={busy === 'create'}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Launch New Giveaway
            </Button>
          </form>
        </div>
      </Card>

      <Card
        className="xl:col-span-6"
        title="Best Trade of the Week Contest"
        subtitle="Top verified return wins 50% Pro Subscription discount"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {contestEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border p-3',
                  idx === 0
                    ? 'border-[#FFD700]/50 bg-[#FFD700]/5'
                    : 'border-slate-200 dark:border-[#242934]'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#D4AF37]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {entry.viewer}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={cn(
                        'font-mono font-semibold',
                        entry.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                      )}
                    >
                      {entry.side} {entry.symbol}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {entry.notes}
                  </p>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-xs font-bold text-emerald-500">
                    +{entry.returnPct.toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    +${entry.pnlUsd.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              callGiveawayApi(
                {
                  action: 'submit_contest',
                  viewer: contestViewer.trim() || 'Trader',
                  platform: 'youtube',
                  symbol: 'XAUUSD',
                  side: contestSide,
                  returnPct: Number(returnPct) || 0,
                  pnlUsd: Number(pnlUsd) || 0,
                  notes: notes.trim() || 'Live session setup',
                },
                'contest',
                'Trade submitted to weekly contest leaderboard!'
              );
            }}
            className="space-y-3 pt-3 border-t border-slate-200 dark:border-[#242934]"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Trophy className="h-3.5 w-3.5 text-[#D4AF37]" />
              Submit Contest Trade
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Input
                label="Viewer"
                value={contestViewer}
                onChange={(e) => setContestViewer(e.target.value)}
              />
              <Input
                label="Return %"
                type="number"
                step="0.1"
                value={returnPct}
                onChange={(e) => setReturnPct(e.target.value)}
              />
              <Input
                label="P&L ($)"
                type="number"
                step="10"
                value={pnlUsd}
                onChange={(e) => setPnlUsd(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div className="sm:col-span-2">
                <Input
                  label="Setup Notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setContestSide((s) => (s === 'BUY' ? 'SELL' : 'BUY'))
                  }
                  className={cn(
                    'rounded-lg border px-3 py-2 text-xs font-mono font-bold',
                    contestSide === 'BUY'
                      ? 'border-emerald-500 text-emerald-500'
                      : 'border-red-500 text-red-500'
                  )}
                >
                  {contestSide}
                </button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={busy === 'contest'}
                >
                  Submit
                </Button>
              </div>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
