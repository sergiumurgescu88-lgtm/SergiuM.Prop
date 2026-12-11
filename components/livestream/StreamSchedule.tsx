'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Radio,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type {
  LivestreamStateSnapshot,
  ScheduledStreamSlot,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

const TIMEZONE_CHOICES = [
  'UTC',
  'America/New_York',
  'Europe/London',
  'Europe/Bucharest',
  'Asia/Dubai',
  'Asia/Tokyo',
];

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return `${days}d ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(
      2,
      '0'
    )}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(
    2,
    '0'
  )}m ${String(secs).padStart(2, '0')}s`;
}

function toIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function buildGoogleCalendarUrl(slot: ScheduledStreamSlot): string {
  const start = toIcsTimestamp(slot.startIso);
  const end = toIcsTimestamp(
    new Date(
      new Date(slot.startIso).getTime() + slot.durationMinutes * 60_000
    ).toISOString()
  );
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${slot.title} — Sergiu Murgescu Live`,
    details: `${slot.topic}\nSession: ${slot.session}\nHost: ${slot.host}`,
    dates: `${start}/${end}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildOutlookCalendarUrl(slot: ScheduledStreamSlot): string {
  const start = new Date(slot.startIso).toISOString();
  const end = new Date(
    new Date(slot.startIso).getTime() + slot.durationMinutes * 60_000
  ).toISOString();
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: `${slot.title} — Sergiu Murgescu Live`,
    body: `${slot.topic} (${slot.session})`,
    startdt: start,
    enddt: end,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function downloadIcsFile(slot: ScheduledStreamSlot) {
  const start = toIcsTimestamp(slot.startIso);
  const end = toIcsTimestamp(
    new Date(
      new Date(slot.startIso).getTime() + slot.durationMinutes * 60_000
    ).toISOString()
  );
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sergiu Murgescu Desk//Livestream Schedule//EN',
    'BEGIN:VEVENT',
    `UID:${slot.id}@sergiutp-desk`,
    `DTSTAMP:${toIcsTimestamp(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${slot.title} — Sergiu Murgescu Live`,
    `DESCRIPTION:${slot.topic.replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slot.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

interface StreamScheduleProps {
  schedule?: ScheduledStreamSlot[];
  onStateUpdate?: (next: LivestreamStateSnapshot) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
  onNavigateStudio?: () => void;
}

export function StreamSchedule({
  schedule: propSchedule,
  onStateUpdate,
  onNotice,
  onNavigateStudio,
}: StreamScheduleProps) {
  const [localSchedule, setLocalSchedule] = useState<ScheduledStreamSlot[]>(
    propSchedule ?? []
  );
  const [timezone, setTimezone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (propSchedule && propSchedule.length > 0) {
      setLocalSchedule(propSchedule);
      if (!selectedSlotId) setSelectedSlotId(propSchedule[0].id);
      return;
    }
    fetch('/api/livestream/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LivestreamStateSnapshot | null) => {
        if (data?.engagement?.schedule) {
          setLocalSchedule(data.engagement.schedule);
          if (!selectedSlotId && data.engagement.schedule[0]) {
            setSelectedSlotId(data.engagement.schedule[0].id);
          }
        }
      })
      .catch(() => undefined);
  }, [propSchedule, selectedSlotId]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const nextSlot = useMemo(() => {
    const upcoming = localSchedule
      .filter((s) => new Date(s.startIso).getTime() > nowMs)
      .sort(
        (a, b) =>
          new Date(a.startIso).getTime() - new Date(b.startIso).getTime()
      );
    return upcoming[0] ?? localSchedule[0] ?? null;
  }, [localSchedule, nowMs]);

  const formatSlotTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone,
        timeZoneName: 'short',
      }).format(new Date(iso));
    } catch {
      return new Date(iso).toUTCString();
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedSlotId || nextSlot?.id;
    if (!targetId || !email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/livestream/schedule/remind', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          slotId: targetId,
          email: email.trim(),
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Could not save reminder.');
        return;
      }
      const nextState = data as LivestreamStateSnapshot;
      setLocalSchedule(nextState.engagement.schedule);
      onStateUpdate?.(nextState);
      setSubscribedMsg(
        `Reminder confirmed for ${email.trim()} (${timezone}).`
      );
      setEmail('');
      onNotice?.('ok', 'Email stream reminder saved.');
    } catch {
      onNotice?.('err', 'Network error saving reminder.');
    } finally {
      setSubmitting(false);
    }
  };

  const tzOptions = useMemo(() => {
    return TIMEZONE_CHOICES.includes(timezone)
      ? TIMEZONE_CHOICES
      : [timezone, ...TIMEZONE_CHOICES];
  }, [timezone]);

  return (
    <div className="space-y-6">
      {/* Live Countdown Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-[#FFD700]/30 bg-white dark:bg-[#0F141C] p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            <Radio className="h-3.5 w-3.5" />
            Next Live Broadcast Countdown
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {nextSlot ? nextSlot.title : 'Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate'}
          </h2>
          {nextSlot && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {nextSlot.topic} · {formatSlotTime(nextSlot.startIso)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {nextSlot && (
            <div className="rounded-xl border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] px-4 py-2.5 text-center">
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                Starts In
              </span>
              <span className="font-mono text-lg font-bold tabular-nums text-[#D4AF37]">
                {formatCountdown(new Date(nextSlot.startIso).getTime() - nowMs)}
              </span>
            </div>
          )}

          {onNavigateStudio && (
            <Button variant="secondary" size="sm" onClick={onNavigateStudio}>
              Back to Livestream Studio
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Card
          className="xl:col-span-8"
          title="Weekly Broadcast Calendar"
          subtitle="All session slots auto-converted to your selected timezone"
          action={
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5 text-[#D4AF37]" />
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100"
              >
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {localSchedule.map((slot) => {
              const isSelected = (selectedSlotId || nextSlot?.id) === slot.id;
              return (
                <div
                  key={slot.id}
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={cn(
                    'cursor-pointer rounded-xl border p-4 space-y-3 transition-colors',
                    isSelected
                      ? 'border-[#FFD700] bg-[#FFD700]/5'
                      : 'border-slate-200 dark:border-[#242934] hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono font-semibold uppercase text-[#D4AF37]">
                        {slot.dayLabel} · {slot.session}
                      </span>
                      <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {slot.title}
                      </h4>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      {slot.durationMinutes}m
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {slot.topic}
                  </p>

                  <div className="text-xs font-mono text-slate-700 dark:text-slate-200">
                    {formatSlotTime(slot.startIso)}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1E2430]">
                    <span className="text-[11px] font-mono text-slate-400">
                      {slot.subscribersCount} reminded
                    </span>
                    <div className="flex items-center gap-2 text-[11px]">
                      <a
                        href={buildGoogleCalendarUrl(slot)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#242934] px-2 py-1 font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
                      >
                        <Calendar className="h-3 w-3 text-[#D4AF37]" />
                        Google
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </a>
                      <a
                        href={buildOutlookCalendarUrl(slot)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#242934] px-2 py-1 font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
                      >
                        Outlook
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </a>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadIcsFile(slot);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#242934] px-2 py-1 font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
                      >
                        <Download className="h-3 w-3" />
                        .ICS
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          className="xl:col-span-4"
          title="Subscribe to Stream Reminders"
          subtitle="Get alerted 15 minutes before Sergiu Murgescu goes live"
        >
          <form onSubmit={handleSubscribe} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Selected Session
              </label>
              <select
                value={selectedSlotId || nextSlot?.id || ''}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#131822] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {localSchedule.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.dayLabel} — {s.title}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Notification Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trader@domain.com"
            />

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              className="w-full"
              leftIcon={<Bell className="h-4 w-4" />}
            >
              Notify Me Before Live
            </Button>

            {subscribedMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{subscribedMsg}</span>
              </div>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
