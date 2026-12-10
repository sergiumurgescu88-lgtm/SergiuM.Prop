'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import type {
  AlertAnimationStyle,
  StreamAlertEvent,
  StreamAlertSettings,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

export interface StreamAlertsProps {
  alerts: StreamAlertEvent[];
  settings: StreamAlertSettings;
  className?: string;
}

function playAlertSynth(kind: StreamAlertEvent['kind'], pnl?: number): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      kind === 'daily_target'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'subscriber'
        ? [587.33, 880]
        : kind === 'trade_close' && (pnl ?? 0) < 0
        ? [392.0, 311.13]
        : [523.25, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'daily_target' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  } catch {
    // Browser autoplay policies may block unprompted WebAudio in OBS until interaction
  }
}

function getMotionVariants(style: AlertAnimationStyle) {
  if (style === 'pop') {
    return {
      initial: { opacity: 0, scale: 0.72 },
      animate: { opacity: 1, scale: 1 },
      exit: { opacity: 0, scale: 0.85 },
    };
  }
  if (style === 'gold-pulse') {
    return {
      initial: { opacity: 0, y: -22, scale: 0.94 },
      animate: {
        opacity: 1,
        y: 0,
        scale: [0.97, 1.03, 1],
      },
      exit: { opacity: 0, y: -16, scale: 0.95 },
    };
  }
  return {
    initial: { opacity: 0, x: 48 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 48 },
  };
}

export function StreamAlerts({
  alerts,
  settings,
  className,
}: StreamAlertsProps) {
  const [activeAlert, setActiveAlert] = useState<StreamAlertEvent | null>(null);
  const lastSeenIdRef = useRef<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!settings.enabled || alerts.length === 0) return;
    const latest = alerts[0];
    if (!latest || latest.id === lastSeenIdRef.current) return;
    lastSeenIdRef.current = latest.id;

    if (latest.kind === 'trade_open' && !settings.onTradeOpen) return;
    if (latest.kind === 'trade_close' && !settings.onTradeClose) return;
    if (latest.kind === 'daily_target' && !settings.onDailyTarget) return;
    if (latest.kind === 'subscriber' && !settings.onSubscriber) return;

    setActiveAlert(latest);

    if (settings.soundEnabled) {
      playAlertSynth(latest.kind, latest.pnl);
    }

    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setActiveAlert(null);
    }, Math.max(2000, settings.durationMs || 6000));
  }, [alerts, settings]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!settings.enabled) return null;

  const variants = getMotionVariants(settings.animationStyle);

  const renderIcon = (alert: StreamAlertEvent) => {
    if (alert.kind === 'trade_open') {
      return alert.side === 'SELL' ? (
        <TrendingDown className="h-5 w-5 text-red-400" />
      ) : (
        <TrendingUp className="h-5 w-5 text-emerald-400" />
      );
    }
    if (alert.kind === 'trade_close') {
      return <CheckCircle2 className="h-5 w-5 text-[#FFD700]" />;
    }
    if (alert.kind === 'daily_target') {
      return <Award className="h-5 w-5 text-[#FFD700]" />;
    }
    if (alert.kind === 'subscriber') {
      return <UserPlus className="h-5 w-5 text-sky-400" />;
    }
    return <Bell className="h-5 w-5 text-[#FFD700]" />;
  };

  return (
    <div
      className={cn('pointer-events-none select-none w-full', className)}
      aria-live="polite"
    >
      <AnimatePresence mode="wait">
        {activeAlert && (
          <motion.div
            key={activeAlert.id}
            initial={variants.initial}
            animate={variants.animate}
            exit={variants.exit}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md',
              activeAlert.kind === 'daily_target'
                ? 'border-[#FFD700] bg-[#121008]/95 shadow-[#FFD700]/20'
                : activeAlert.kind === 'trade_close' &&
                  (activeAlert.pnl ?? 0) < 0
                ? 'border-red-500/70 bg-[#140C0E]/95'
                : 'border-[#FFD700]/60 bg-[#0D1016]/95'
            )}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FFD700]/15 border border-[#FFD700]/30">
                {renderIcon(activeAlert)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FFD700]">
                    {activeAlert.title}
                  </span>
                  {activeAlert.pnl !== undefined && (
                    <span
                      className={cn(
                        'font-mono text-sm font-bold tabular-nums',
                        activeAlert.pnl >= 0
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      )}
                    >
                      {activeAlert.pnl >= 0 ? '+' : ''}$
                      {activeAlert.pnl.toFixed(2)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm font-medium text-slate-100 truncate">
                  {activeAlert.message}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
