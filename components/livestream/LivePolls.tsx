'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Plus,
  StopCircle,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { LivePoll, LivestreamStateSnapshot } from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

interface LivePollsProps {
  activePoll: LivePoll | null;
  pollHistory: LivePoll[];
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
}

const DURATION_OPTIONS: Array<{ value: 30 | 60 | 300; label: string }> = [
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 300, label: '5m' },
];

export function LivePolls({
  activePoll,
  pollHistory,
  onStateUpdate,
  onNotice,
}: LivePollsProps) {
  const [question, setQuestion] = useState(
    'Next XAUUSD move before NY session close?'
  );
  const [options, setOptions] = useState<string[]>([
    'Breakout above resistance',
    'Pullback to support',
    'Range consolidation',
  ]);
  const [durationSec, setDurationSec] = useState<30 | 60 | 300>(60);
  const [voterName, setVoterName] = useState('Sergiu Viewer');
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!activePoll || activePoll.status !== 'active') {
      setSecondsLeft(0);
      return;
    }
    const updateRemaining = () => {
      const rem = Math.max(
        0,
        Math.ceil((new Date(activePoll.endsAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(rem);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [activePoll]);

  const displayPoll = activePoll ?? pollHistory[0] ?? null;

  const chartData = useMemo(() => {
    if (!displayPoll) return [];
    const total = Math.max(1, displayPoll.totalVotes);
    return displayPoll.options.map((opt) => ({
      name: `#${opt.index}`,
      label: opt.label,
      votes: opt.votes,
      pct: Math.round((opt.votes / total) * 100),
      isWinner: displayPoll.winnerIndex === opt.index,
    }));
  }, [displayPoll]);

  const handleOptionChange = (idx: number, val: string) => {
    setOptions((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const handleAddOption = () => {
    if (options.length >= 5) return;
    setOptions((prev) => [...prev, `Option ${prev.length + 1}`]);
  };

  const handleRemoveOption = (idx: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleaned.length < 2) {
      onNotice?.('err', 'Provide a question and at least 2 poll options.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/livestream/polls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action: 'create',
          question: question.trim(),
          options: cleaned,
          durationSec,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Could not launch live poll.');
        return;
      }
      onStateUpdate(data as LivestreamStateSnapshot);
      onNotice?.('ok', 'Live poll launched on stream & chat (!vote enabled).');
    } catch {
      onNotice?.('err', 'Network error while creating live poll.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (optionIndex: number) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/livestream/polls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action: 'vote',
          optionIndex,
          voter: voterName.trim() || 'Viewer',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Vote could not be recorded.');
        return;
      }
      onStateUpdate(data as LivestreamStateSnapshot);
    } catch {
      onNotice?.('err', 'Failed to submit poll vote.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndPoll = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/livestream/polls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({ action: 'end' }),
      });
      if (res.ok) {
        onStateUpdate((await res.json()) as LivestreamStateSnapshot);
        onNotice?.('ok', 'Poll closed and winner posted to chat.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Poll ID', 'Question', 'Status', 'Duration (s)', 'Total Votes', 'Option #', 'Option Label', 'Votes', 'Winner'].join(','),
    ];
    const allPolls = [
      ...(activePoll ? [activePoll] : []),
      ...pollHistory,
    ];
    for (const p of allPolls) {
      for (const opt of p.options) {
        rows.push(
          [
            p.id,
            `"${p.question.replace(/"/g, '""')}"`,
            p.status,
            p.durationSec,
            p.totalVotes,
            opt.index,
            `"${opt.label.replace(/"/g, '""')}"`,
            opt.votes,
            p.winnerIndex === opt.index ? 'YES' : 'NO',
          ].join(',')
        );
      }
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sergiu-tp-polls-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <Card
        className="xl:col-span-5"
        title="Launch Live Stream Poll"
        subtitle="Viewers vote in real time via OBS overlay or chat (!vote 1)"
      >
        <form onSubmit={handleCreatePoll} className="space-y-4">
          <Input
            label="Poll Question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Where does XAUUSD close today?"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Options (2–5)
              </span>
              {options.length < 5 && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF37] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Option
                </button>
              )}
            </div>
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 text-center font-mono text-xs font-semibold text-slate-500">
                    !{idx + 1}
                  </span>
                  <Input
                    value={opt}
                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      aria-label={`Remove option ${idx + 1}`}
                      className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Duration
            </span>
            <div className="grid grid-cols-3 gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDurationSec(opt.value)}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-xs font-mono font-semibold transition-colors',
                    durationSec === opt.value
                      ? 'border-[#FFD700] bg-[#FFD700]/15 text-slate-900 dark:text-[#FFD700]'
                      : 'border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#191E29]'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              leftIcon={<BarChart3 className="h-4 w-4" />}
            >
              Start Live Poll
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleExportCsv}
              disabled={!activePoll && pollHistory.length === 0}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
          </div>
        </form>
      </Card>

      <Card
        className="xl:col-span-7"
        title={
          activePoll?.status === 'active'
            ? 'Active Stream Poll'
            : 'Latest Poll Results'
        }
        subtitle={
          displayPoll
            ? `${displayPoll.totalVotes} total votes · Chat command: !vote 1–${displayPoll.options.length}`
            : 'Create a poll to engage viewers across OBS overlay and chat.'
        }
        action={
          activePoll?.status === 'active' ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs font-semibold text-amber-500">
                <Timer className="h-3.5 w-3.5" />
                {secondsLeft}s
              </span>
              <Button
                variant="danger"
                size="sm"
                onClick={handleEndPoll}
                loading={submitting}
                leftIcon={<StopCircle className="h-3.5 w-3.5" />}
              >
                End Poll
              </Button>
            </div>
          ) : undefined
        }
      >
        {!displayPoll ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No live or completed polls yet. Launch one on the left to test real-time voting.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                  {displayPoll.question}
                </h4>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {displayPoll.status === 'active'
                    ? 'Accepting votes live on stream'
                    : 'Poll closed · Final standings'}
                </p>
              </div>
              {displayPoll.status === 'ended' && displayPoll.winnerIndex && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <Trophy className="h-3.5 w-3.5" />
                  Winner:{' '}
                  {
                    displayPoll.options.find(
                      (o) => o.index === displayPoll.winnerIndex
                    )?.label
                  }
                </div>
              )}
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, bottom: 4, left: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148,163,184,0.16)"
                    horizontal={false}
                  />
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={36}
                    tick={{ fontSize: 12, fill: '#94A3B8' }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} votes`, 'Count']}
                    contentStyle={{
                      backgroundColor: '#0F141C',
                      border: '1px solid #242934',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="votes" radius={[0, 6, 6, 0]} barSize={22}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={`cell-${idx}`}
                        fill={entry.isWinner ? '#10B981' : '#FFD700'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {displayPoll.status === 'active' && (
                <div className="flex items-center gap-2 pb-1">
                  <Input
                    label="Test Vote As Viewer"
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    placeholder="Viewer handle"
                  />
                </div>
              )}

              {displayPoll.options.map((opt) => {
                const pct =
                  displayPoll.totalVotes > 0
                    ? Math.round((opt.votes / displayPoll.totalVotes) * 100)
                    : 0;
                const isWinner = displayPoll.winnerIndex === opt.index;
                return (
                  <div
                    key={opt.id}
                    className={cn(
                      'rounded-lg border p-3 transition-colors',
                      isWinner
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-slate-200 dark:border-[#242934]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-semibold text-[#D4AF37]">
                          !vote {opt.index}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {opt.label}
                        </span>
                        {isWinner && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                          {opt.votes} ({pct}%)
                        </span>
                        {displayPoll.status === 'active' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => handleVote(opt.index)}
                            disabled={submitting}
                          >
                            Vote
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#1A202B] overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          isWinner ? 'bg-emerald-500' : 'bg-[#FFD700]'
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
      </Card>
    </div>
  );
}
