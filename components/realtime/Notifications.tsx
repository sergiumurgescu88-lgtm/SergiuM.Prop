'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { marketWsClient } from '@/lib/websocket';
import { useTradingStore } from '@/hooks/useTradingStore';
import type { NavRoute, NotificationItem } from '@/types/trading';
import { cn } from '@/lib/utils';

export type NotificationKind =
  | 'price-alert'
  | 'trade-executed'
  | 'signal-generated'
  | 'position-closed'
  | 'risk-limit';

export interface ToastNotice {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  timestamp: string;
  targetRoute: NavRoute;
}

export interface NotificationsProps {
  position?: 'top-right' | 'bottom-right';
  autoDismissMs?: number;
}

function classifyNotification(item: NotificationItem): {
  kind: NotificationKind;
  targetRoute: NavRoute;
} {
  const text = `${item.title} ${item.detail}`.toLowerCase();
  if (text.includes('risk') || text.includes('limit') || text.includes('margin')) {
    return { kind: 'risk-limit', targetRoute: 'overview' };
  }
  if (text.includes('closed') || text.includes('realized')) {
    return { kind: 'position-closed', targetRoute: 'positions' };
  }
  if (item.category === 'price-alert' || text.includes('alert')) {
    return { kind: 'price-alert', targetRoute: 'terminal' };
  }
  if (text.includes('signal')) {
    return { kind: 'signal-generated', targetRoute: 'signals' };
  }
  if (item.category === 'execution') {
    return { kind: 'trade-executed', targetRoute: 'positions' };
  }
  return { kind: 'price-alert', targetRoute: 'calendar' };
}

function playChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // Browser autoplay guard or unavailable Web Audio API
  }
}

export function Notifications({
  position = 'bottom-right',
  autoDismissMs = 5000,
}: NotificationsProps) {
  const storeNotifications = useTradingStore((s) => s.notifications);
  const soundAlerts = useTradingStore((s) => s.settings.soundAlerts);
  const updateSettings = useTradingStore((s) => s.updateSettings);
  const markNotificationRead = useTradingStore((s) => s.markNotificationRead);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [selectedToast, setSelectedToast] = useState<ToastNotice | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(
    new Set(storeNotifications.map((n) => n.id))
  );

  const pushToast = useCallback(
    (toast: ToastNotice) => {
      setToasts((prev) => [toast, ...prev].slice(0, 4));
      if (soundAlerts) {
        playChime();
      }
    },
    [soundAlerts]
  );

  // Watch new store notifications (trade executions, closures, alerts)
  useEffect(() => {
    for (const item of storeNotifications) {
      if (!seenIdsRef.current.has(item.id)) {
        seenIdsRef.current.add(item.id);
        const { kind, targetRoute } = classifyNotification(item);
        pushToast({
          id: item.id,
          kind,
          title: item.title,
          detail: item.detail,
          timestamp: item.timestamp,
          targetRoute,
        });
      }
    }
  }, [storeNotifications, pushToast]);

  // Listen for live WebSocket signal broadcasts
  useEffect(() => {
    const unsubSignal = marketWsClient.onSignalUpdate((signal) => {
      const id = `ws-sig-${signal.id}`;
      if (seenIdsRef.current.has(id)) return;
      seenIdsRef.current.add(id);
      pushToast({
        id,
        kind: 'signal-generated',
        title: `New ${signal.symbol} Signal (${signal.direction.toUpperCase()})`,
        detail: `Entry $${signal.entryPrice.toFixed(2)} · Conf ${signal.confidence}%`,
        timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
        targetRoute: 'signals',
      });
    });

    return () => unsubSignal();
  }, [pushToast]);

  // Auto-dismiss timers (5s default, paused on hover)
  useEffect(() => {
    if (toasts.length === 0) return;

    const timers = toasts.map((toast) => {
      if (hoveredId === toast.id) return null;
      return setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, autoDismissMs);
    });

    return () => {
      timers.forEach((t) => {
        if (t) clearTimeout(t);
      });
    };
  }, [toasts, hoveredId, autoDismissMs]);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleOpenToast = (toast: ToastNotice) => {
    markNotificationRead(toast.id);
    setSelectedToast(toast);
    dismiss(toast.id);
  };

  const getIcon = (kind: NotificationKind) => {
    switch (kind) {
      case 'trade-executed':
        return <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />;
      case 'position-closed':
        return <CheckCircle2 className="h-4 w-4 text-[#FFD700] shrink-0" aria-hidden="true" />;
      case 'signal-generated':
        return <Zap className="h-4 w-4 text-[#FFD700] shrink-0" aria-hidden="true" />;
      case 'risk-limit':
        return <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" aria-hidden="true" />;
      default:
        return <Bell className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />;
    }
  };

  const positionClass =
    position === 'top-right' ? 'top-20 right-4 sm:right-6' : 'bottom-4 right-4 sm:right-6';

  return (
    <>
      <div
        aria-live="polite"
        aria-label="Real-time trading notifications"
        className={cn(
          'fixed z-40 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none',
          positionClass
        )}
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: position === 'top-right' ? -12 : 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onMouseEnter={() => setHoveredId(toast.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="pointer-events-auto rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white/95 dark:bg-[#141820]/95 backdrop-blur-md p-3.5 shadow-2xl"
            >
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5">{getIcon(toast.kind)}</div>
                <button
                  type="button"
                  onClick={() => handleOpenToast(toast)}
                  className="flex-1 min-w-0 text-left focus:outline-none"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {toast.title}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                      {toast.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                    {toast.detail}
                  </p>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateSettings({ soundAlerts: !soundAlerts })}
                    aria-label={soundAlerts ? 'Mute alert sound' : 'Enable alert sound'}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {soundAlerts ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => dismiss(toast.id)}
                    aria-label="Dismiss notification"
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Selected Notification Detail Dialog */}
      {selectedToast && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notification details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setSelectedToast(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#161920] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                {getIcon(selectedToast.kind)}
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedToast.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedToast(null)}
                aria-label="Close notification details"
                className="text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedToast.detail}
            </p>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#242934] text-xs">
              <span className="font-mono text-slate-400 tabular-nums">
                {selectedToast.timestamp}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedToast(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoute(selectedToast.targetRoute);
                    setSelectedToast(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#FFD700] text-[#090B0E] font-semibold hover:bg-[#FFC400]"
                >
                  Open Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
