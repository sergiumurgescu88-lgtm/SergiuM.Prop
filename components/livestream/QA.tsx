'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Sparkles,
  ThumbsUp,
  Tv,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type {
  LivestreamStateSnapshot,
  StreamQuestionItem,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

interface QAProps {
  qaQueue: StreamQuestionItem[];
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
}

type QaFilter = 'all' | 'queued' | 'featured' | 'answered';

export function QA({ qaQueue, onStateUpdate, onNotice }: QAProps) {
  const [author, setAuthor] = useState('AndreiFX');
  const [questionText, setQuestionText] = useState('');
  const [hostReply, setHostReply] = useState('');
  const [filter, setFilter] = useState<QaFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const featuredItem = useMemo(
    () => qaQueue.find((q) => q.status === 'featured') ?? null,
    [qaQueue]
  );

  const filteredQueue = useMemo(() => {
    const visible = qaQueue.filter((q) => q.status !== 'dismissed');
    if (filter === 'all') return visible;
    return visible.filter((q) => q.status === filter);
  }, [qaQueue, filter]);

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/livestream/qa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action: 'submit',
          author: author.trim() || 'Viewer',
          platform: 'youtube',
          question: questionText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Could not queue question.');
        return;
      }
      setQuestionText('');
      onStateUpdate(data as LivestreamStateSnapshot);
      onNotice?.('ok', 'Question queued for Q&A spotlight.');
    } catch {
      onNotice?.('err', 'Failed to submit Q&A question.');
    } finally {
      setSubmitting(false);
    }
  };

  const runQaAction = async (
    action: 'select' | 'answer' | 'dismiss' | 'upvote',
    questionId: string,
    replyText?: string
  ) => {
    setBusyId(questionId);
    try {
      const res = await fetch('/api/livestream/qa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action,
          questionId,
          hostAnswer: replyText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Unable to update Q&A question.');
        return;
      }
      onStateUpdate(data as LivestreamStateSnapshot);
      if (action === 'select') {
        onNotice?.('ok', 'Question featured on OBS overlay with AI desk assist.');
      } else if (action === 'answer') {
        setHostReply('');
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderSparkline = (points: number[]) => {
    if (!points || points.length < 2) return null;
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = Math.max(0.5, max - min);
    const coords = points
      .map((p, idx) => {
        const x = (idx / (points.length - 1)) * 100;
        const y = 90 - ((p - min) / span) * 76;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return (
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-14 w-full">
        <polyline
          fill="none"
          stroke="#FFD700"
          strokeWidth="2.2"
          points={coords}
        />
      </svg>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-5 space-y-6">
        <Card
          title="Submit Viewer Question (!ask)"
          subtitle="Moderated queue synced with livestream chat command !ask"
        >
          <form onSubmit={handleSubmitQuestion} className="space-y-3">
            <Input
              label="Viewer Handle"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
            />
            <Input
              label="Question"
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="e.g. Where is major XAUUSD liquidity today?"
            />
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              leftIcon={<HelpCircle className="h-4 w-4" />}
            >
              Add to Q&amp;A Queue
            </Button>
          </form>
        </Card>

        <Card
          title="On-Screen Q&A Spotlight"
          subtitle="Displayed on OBS overlay when featured"
        >
          {!featuredItem ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Select any queued question on the right to feature it on screen with AI market data.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#D4AF37]">
                  {featuredItem.author}
                </span>{' '}
                · {featuredItem.platform.toUpperCase()} · {featuredItem.upvotes} upvotes
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                &ldquo;{featuredItem.question}&rdquo;
              </p>

              {featuredItem.aiSuggestedAnswer && (
                <div className="rounded-xl border border-[#FFD700]/30 bg-[#FFD700]/5 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Suggested Desk Answer
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {featuredItem.aiSuggestedAnswer}
                  </p>
                  {featuredItem.aiSupportingData && (
                    <div className="pt-1 border-t border-slate-200 dark:border-[#242934] space-y-2">
                      <div className="grid grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                        <div>
                          <span className="block text-[10px] text-slate-400">Spot</span>
                          <span>${featuredItem.aiSupportingData.spotMid.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">Support</span>
                          <span className="text-emerald-500">
                            ${featuredItem.aiSupportingData.support.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">Resist</span>
                          <span className="text-red-500">
                            ${featuredItem.aiSupportingData.resistance.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-slate-400">Bias</span>
                          <span className="text-[#D4AF37]">
                            {featuredItem.aiSupportingData.bias}
                          </span>
                        </div>
                      </div>
                      {renderSparkline(featuredItem.aiSupportingData.sparkline)}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-end gap-2 pt-1">
                <Input
                  label="Host Response (Optional)"
                  value={hostReply}
                  onChange={(e) => setHostReply(e.target.value)}
                  placeholder="Short note saved with answered question"
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={busyId === featuredItem.id}
                  onClick={() => runQaAction('answer', featuredItem.id, hostReply)}
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                >
                  Mark Answered
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card
        className="xl:col-span-7"
        title="Q&A Moderation Queue"
        subtitle="Select viewer questions to project onto the stream"
        action={
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#131822] p-1 border border-slate-200 dark:border-[#242934]">
            {(['all', 'queued', 'featured', 'answered'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={cn(
                  'px-2 py-1 rounded text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0',
                  filter === tab
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        }
      >
        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {filteredQueue.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No questions match this filter. Viewers can submit via !ask &lt;question&gt; in chat.
            </p>
          ) : (
            filteredQueue.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'rounded-xl border p-3.5 space-y-2 transition-colors',
                  item.status === 'featured'
                    ? 'border-[#FFD700]/60 bg-[#FFD700]/5'
                    : 'border-slate-200 dark:border-[#242934]'
                )}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.author}
                    </span>
                    <span>·</span>
                    <span className="font-mono uppercase text-[11px]">
                      {item.platform}
                    </span>
                    <span>·</span>
                    <span className="capitalize font-medium text-[#D4AF37]">
                      {item.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => runQaAction('upvote', item.id)}
                    className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 hover:text-[#D4AF37]"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    {item.upvotes}
                  </button>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-100">
                  {item.question}
                </p>

                {item.hostAnswer && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Answered: {item.hostAnswer}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.status !== 'featured' && item.status !== 'answered' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      loading={busyId === item.id}
                      onClick={() => runQaAction('select', item.id)}
                      leftIcon={<Tv className="h-3.5 w-3.5" />}
                    >
                      Feature on Overlay
                    </Button>
                  )}
                  {item.status !== 'answered' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={busyId === item.id}
                      onClick={() => runQaAction('answer', item.id)}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    >
                      Answered
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => runQaAction('dismiss', item.id)}
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
