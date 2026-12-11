'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import type {
  LivestreamStateSnapshot,
  ReactionEvent,
  ReactionKind,
  ReactionTotals,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

const REACTION_BUTTONS: Array<{
  kind: ReactionKind;
  emoji: string;
  command: string;
  label: string;
}> = [
  { kind: 'fire', emoji: '🔥', command: '!fire', label: 'Fire' },
  { kind: 'rocket', emoji: '🚀', command: '!rocket', label: 'Rocket' },
  { kind: 'gold', emoji: '🥇', command: '!gold', label: 'Gold' },
  { kind: 'target', emoji: '🎯', command: '!target', label: 'TP Hit' },
  { kind: 'bull', emoji: '🐂', command: '!bull', label: 'Bullish' },
  { kind: 'clap', emoji: '👏', command: '!clap', label: 'Clap' },
];

export function playReactionChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Browser autoplay guard ignored gracefully
  }
}

interface FloatingReactionsLayerProps {
  reactions: ReactionEvent[];
  soundEnabled?: boolean;
  className?: string;
}

export function FloatingReactionsLayer({
  reactions,
  soundEnabled = false,
  className,
}: FloatingReactionsLayerProps) {
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const item of reactions) {
      if (!seenIdsRef.current.has(item.id)) {
        seenIdsRef.current.add(item.id);
        if (soundEnabled) {
          playReactionChime();
        }
      }
    }
    if (seenIdsRef.current.size > 120) {
      seenIdsRef.current = new Set(reactions.map((r) => r.id));
    }
  }, [reactions, soundEnabled]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-0 overflow-hidden z-40',
        className
      )}
    >
      <AnimatePresence>
        {reactions.map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 0, scale: 0.75 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -360,
              scale: [0.85, 1.25, 1.05, 0.95],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.8, ease: 'easeOut' }}
            style={{ left: `${item.xPercent}%`, bottom: '5%' }}
            className="absolute flex flex-col items-center drop-shadow-lg"
          >
            <span className="text-3xl leading-none">{item.emoji}</span>
            <span className="mt-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
              {item.author}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

interface ReactionsBarProps {
  totals: ReactionTotals;
  soundEnabled: boolean;
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onSpawnLocalReaction?: (reaction: ReactionEvent) => void;
}

export function ReactionsBar({
  totals,
  soundEnabled,
  onStateUpdate,
  onSpawnLocalReaction,
}: ReactionsBarProps) {
  const sendReaction = async (kind: ReactionKind) => {
    try {
      const res = await fetch('/api/livestream/reactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          kind,
          author: 'Sergiu Desk',
          platform: 'desk',
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reaction?: ReactionEvent;
          state: LivestreamStateSnapshot;
        };
        if (data.reaction) onSpawnLocalReaction?.(data.reaction);
        onStateUpdate(data.state);
      }
    } catch {
      // Ignored cleanly
    }
  };

  const toggleSound = async () => {
    try {
      const res = await fetch('/api/livestream/reactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          soundEnabled: !soundEnabled,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { state: LivestreamStateSnapshot };
        onStateUpdate(data.state);
      }
    } catch {
      // Ignored cleanly
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#0F141C] px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
          Live Reactions
        </span>
        {REACTION_BUTTONS.map((btn) => (
          <button
            key={btn.kind}
            type="button"
            onClick={() => sendReaction(btn.kind)}
            title={`Trigger ${btn.command} reaction`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] px-2.5 py-1 text-xs hover:border-[#FFD700]/60 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{btn.emoji}</span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {btn.command}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
              {totals[btn.kind] ?? 0}
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={toggleSound}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0',
          soundEnabled
            ? 'border-[#FFD700]/50 bg-[#FFD700]/10 text-[#D4AF37]'
            : 'border-slate-200 dark:border-[#242934] text-slate-500'
        )}
      >
        {soundEnabled ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" />
        )}
        Chime {soundEnabled ? 'On' : 'Off'}
      </button>
    </div>
  );
}
