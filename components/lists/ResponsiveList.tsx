'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ResponsiveListProps<T extends { id: string }> {
  items: T[];
  renderItem: (item: T) => ReactNode;
  itemHeight?: number;
  containerHeight?: number;
  overscan?: number;
  onEdit?: (item: T) => void;
  onDelete?: (item: T) => void;
  onRefresh?: () => Promise<void> | void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  emptyMessage?: string;
}

export function ResponsiveList<T extends { id: string }>({
  items,
  renderItem,
  itemHeight = 112,
  containerHeight = 520,
  overscan = 4,
  onEdit,
  onDelete,
  onRefresh,
  onLoadMore,
  hasMore = false,
  emptyMessage = 'No items to display.',
}: ResponsiveListProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [scrollTop, setScrollTop] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [swipedState, setSwipedState] = useState<
    Record<string, 'left' | 'right' | null>
  >({});

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const activeItemIdRef = useRef<string | null>(null);

  const totalHeight = items.length * itemHeight;
  const visibleCount = Math.ceil(containerHeight / itemHeight);
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length,
    startIndex + visibleCount + overscan * 2
  );

  const virtualItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const triggerRefresh = useCallback(async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      setPullDistance(0);
    }
  }, [onRefresh, refreshing]);

  // Infinite scroll observer near bottom of virtual container
  useEffect(() => {
    if (!onLoadMore || !hasMore || !sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { root: scrollRef.current, threshold: 0.1 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [onLoadMore, hasMore, items.length]);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>, id?: string) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    activeItemIdRef.current = id ?? null;
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    const start = touchStartRef.current;
    if (!touch || !start) return;

    const dy = touch.clientY - start.y;
    const dx = touch.clientX - start.x;

    // Pull-to-refresh when scrolled to top
    if (scrollRef.current && scrollRef.current.scrollTop === 0 && dy > 0 && Math.abs(dy) > Math.abs(dx)) {
      setPullDistance(Math.min(72, dy * 0.5));
    }

    // Horizontal swipe action on card
    const targetId = activeItemIdRef.current;
    if (targetId && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setSwipedState((prev) => ({
        ...prev,
        [targetId]: dx < 0 ? 'left' : 'right',
      }));
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 52) {
      void triggerRefresh();
    } else {
      setPullDistance(0);
    }
    touchStartRef.current = null;
    activeItemIdRef.current = null;
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {items.length.toLocaleString()} items (virtualized)
        </span>
        {onRefresh && (
          <button
            type="button"
            onClick={() => void triggerRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/50"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        )}
      </div>

      {pullDistance > 12 && (
        <div className="text-center text-xs text-[#D97706] dark:text-[#FFD700] py-1">
          {pullDistance >= 52 ? 'Release to refresh…' : 'Pull down to refresh'}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div
          ref={scrollRef}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{ height: Math.min(containerHeight, Math.max(itemHeight * 2, totalHeight + 16)) }}
          className="relative overflow-y-auto rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#101318] p-2"
        >
          <div style={{ height: totalHeight, position: 'relative' }}>
            {virtualItems.map((item, offsetIdx) => {
              const absoluteIdx = startIndex + offsetIdx;
              const top = absoluteIdx * itemHeight;
              const swipe = swipedState[item.id] ?? null;

              return (
                <div
                  key={item.id}
                  style={{
                    position: 'absolute',
                    top,
                    left: 0,
                    right: 0,
                    height: itemHeight - 8,
                  }}
                  onTouchStart={(e) => handleTouchStart(e, item.id)}
                  className="relative overflow-hidden rounded-xl"
                >
                  {/* Underlying Swipe Reveal Actions */}
                  <div className="absolute inset-0 flex items-center justify-between px-3 rounded-xl bg-slate-200 dark:bg-[#141414]">
                    {onEdit ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSwipedState((p) => ({ ...p, [item.id]: null }));
                          onEdit(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706] dark:text-[#FFD700]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    ) : (
                      <span />
                    )}
                    {onDelete ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSwipedState((p) => ({ ...p, [item.id]: null }));
                          onDelete(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    ) : (
                      <span />
                    )}
                  </div>

                  {/* Foreground Card Content */}
                  <div
                    className={cn(
                      'relative h-full rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-3.5 flex items-center justify-between gap-3 transition-transform duration-150',
                      swipe === 'left' && '-translate-x-20',
                      swipe === 'right' && 'translate-x-20'
                    )}
                  >
                    <div className="min-w-0 flex-1">{renderItem(item)}</div>

                    {/* Explicit Accessible Desktop/Keyboard Action Buttons */}
                    {(onEdit || onDelete) && (
                      <div className="flex items-center gap-1 shrink-0">
                        {onEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            aria-label={`Edit item ${item.id}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#FFD700] hover:bg-white/[0.05]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {onDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            aria-label={`Delete item ${item.id}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-white/[0.05]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div
              ref={sentinelRef}
              className="py-3 text-center text-xs text-slate-500 dark:text-slate-400"
            >
              Loading more records…
            </div>
          )}
        </div>
      )}
    </div>
  );
}
