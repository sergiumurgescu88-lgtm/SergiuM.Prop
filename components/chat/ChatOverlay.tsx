'use client';

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Bot,
  Maximize2,
  Minimize2,
  Move,
  X,
} from 'lucide-react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { cn } from '@/lib/utils';

export interface ChatOverlayProps {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ChatOverlay({
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
}: ChatOverlayProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [minimized, setMinimized] = useState(false);
  const [expandedLarge, setExpandedLarge] = useState(false);
  const [closed, setClosed] = useState(false);

  // Draggable offset relative to bottom-right anchor
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const isExpanded = controlledOpen ?? internalOpen;
  const setExpanded = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      const maxLeftShift = typeof window !== 'undefined' ? -(window.innerWidth - 160) : -800;
      const maxUpShift = typeof window !== 'undefined' ? -(window.innerHeight - 160) : -500;

      setOffset({
        x: Math.min(16, Math.max(maxLeftShift, dragStateRef.current.originX + dx)),
        y: Math.min(16, Math.max(maxUpShift, dragStateRef.current.originY + dy)),
      });
    };

    const handlePointerUp = () => {
      dragStateRef.current.dragging = false;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  if (closed) {
    return null;
  }

  // Minimized launcher button at bottom-right
  if (!isExpanded || minimized) {
    return (
      <div
        className="fixed bottom-5 right-5 z-40"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        }}
      >
        <button
          type="button"
          onClick={() => {
            setMinimized(false);
            setExpanded(true);
          }}
          aria-label="Open Trading Assistant chat overlay"
          className="flex items-center gap-2.5 rounded-xl border border-[#FFD700]/50 bg-[#101318] px-4 py-2.5 text-xs font-semibold text-[#FFD700] shadow-2xl hover:bg-[#161B23] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
        >
          <Bot className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Trading Assistant</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Floating Trading Assistant"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={cn(
        'fixed bottom-5 right-5 z-40 flex flex-col rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] shadow-2xl overflow-hidden',
        expandedLarge
          ? 'w-[min(520px,calc(100vw-2rem))] h-[min(720px,calc(100vh-3rem))]'
          : 'w-[min(400px,calc(100vw-2rem))] h-[min(600px,calc(100vh-3rem))]'
      )}
    >
      {/* Draggable Header */}
      <div
        onPointerDown={startDrag}
        className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0D1016] cursor-grab active:cursor-grabbing select-none shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#FFD700] to-[#FFA500] text-[#090B0E]">
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              Trading Assistant
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Livestream AI Desk
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className="hidden sm:inline-flex items-center justify-center p-1 text-slate-400"
            title="Drag header to reposition"
          >
            <Move className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <button
            type="button"
            onClick={() => setExpandedLarge((v) => !v)}
            aria-label={expandedLarge ? 'Restore 400x600 size' : 'Maximize overlay'}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMinimized(true);
              setExpanded(false);
            }}
            aria-label="Minimize chat overlay"
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              setClosed(true);
            }}
            aria-label="Close chat overlay"
            className="p-1.5 rounded-md text-slate-400 hover:bg-red-500/10 hover:text-red-500"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ChatInterface mode="compact" hideHeader />
      </div>
    </section>
  );
}
