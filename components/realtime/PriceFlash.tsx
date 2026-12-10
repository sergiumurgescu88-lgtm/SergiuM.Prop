'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type FlashIntensity = 'subtle' | 'medium' | 'strong';

export interface PriceFlashProps {
  value: number;
  format?: (value: number) => string;
  intensity?: FlashIntensity;
  durationMs?: number;
  className?: string;
  children?: ReactNode;
}

const INTENSITY_STYLES: Record<
  FlashIntensity,
  { up: string; down: string }
> = {
  subtle: {
    up: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    down: 'bg-red-500/10 text-red-600 dark:text-red-400',
  },
  medium: {
    up: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30',
    down: 'bg-red-500/20 text-red-600 dark:text-red-400 ring-1 ring-red-500/30',
  },
  strong: {
    up: 'bg-emerald-500/35 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/50',
    down: 'bg-red-500/35 text-red-700 dark:text-red-300 ring-1 ring-red-500/50',
  },
};

export function PriceFlash({
  value,
  format,
  intensity = 'medium',
  durationMs = 300,
  className,
  children,
}: PriceFlashProps) {
  const [flashDir, setFlashDir] = useState<'up' | 'down' | null>(null);
  const prevRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (prevRef.current === null) {
      prevRef.current = value;
      return;
    }

    const prev = prevRef.current;
    if (value !== prev) {
      setFlashDir(value > prev ? 'up' : 'down');
      prevRef.current = value;

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setFlashDir(null);
      }, durationMs);
    }
  }, [value, durationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashClass =
    flashDir === 'up'
      ? INTENSITY_STYLES[intensity].up
      : flashDir === 'down'
      ? INTENSITY_STYLES[intensity].down
      : '';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1 -mx-1 font-mono tabular-nums transition-colors duration-300',
        flashClass,
        className
      )}
    >
      {children ?? (format ? format(value) : value.toFixed(2))}
    </span>
  );
}
