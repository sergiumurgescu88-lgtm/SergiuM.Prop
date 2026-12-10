'use client';

import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type CardVariant = 'default' | 'elevated' | 'outlined';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: CardVariant;
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  noPadding?: boolean;
}

const VARIANT_STYLES: Record<CardVariant, string> = {
  default:
    'bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] hover:border-slate-300 dark:hover:border-[#3b3b3b]',
  elevated:
    'bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-[#2a2a2a] shadow-lg shadow-black/20 hover:border-slate-300 dark:hover:border-[#3d3d3d]',
  outlined:
    'bg-transparent border border-slate-300 dark:border-[#2a2a2a] hover:border-[#FFD700]/45',
};

export function Card({
  variant = 'default',
  title,
  subtitle,
  action,
  noPadding = false,
  className,
  children,
  ...props
}: CardProps) {
  const hasHeader = Boolean(title || subtitle || action);

  return (
    <section
      className={cn(
        'rounded-[12px] transition-colors duration-150',
        VARIANT_STYLES[variant],
        !noPadding && 'p-6',
        className
      )}
      {...props}
    >
      {hasHeader && (
        <header
          className={cn(
            'flex items-start justify-between gap-4',
            noPadding ? 'px-6 pt-5 pb-4 border-b border-slate-200 dark:border-[#2a2a2a]' : 'pb-4 mb-4 border-b border-slate-200 dark:border-[#2a2a2a]'
          )}
        >
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
