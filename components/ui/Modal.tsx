'use client';

import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  hideCloseButton?: boolean;
  children: ReactNode;
  className?: string;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[95vw] h-[90vh]',
};

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = 'md',
  closeOnOverlayClick = true,
  closeOnEscape = true,
  hideCloseButton = false,
  children,
  className,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs"
              />
            </Dialog.Overlay>

            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <Dialog.Content
                asChild
                forceMount
                onPointerDownOutside={(e) => {
                  if (!closeOnOverlayClick) e.preventDefault();
                }}
                onEscapeKeyDown={(e) => {
                  if (!closeOnEscape) e.preventDefault();
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    'pointer-events-auto relative flex flex-col w-full rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] shadow-2xl focus:outline-none',
                    size !== 'full' && 'max-h-[90vh]',
                    SIZE_CLASSES[size],
                    className
                  )}
                >
                  {(title || description || !hideCloseButton) && (
                    <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-[#2a2a2a] shrink-0">
                      <div className="min-w-0">
                        {title && (
                          <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            {title}
                          </Dialog.Title>
                        )}
                        {description && (
                          <Dialog.Description className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {description}
                          </Dialog.Description>
                        )}
                      </div>

                      {!hideCloseButton && (
                        <Dialog.Close asChild>
                          <button
                            type="button"
                            aria-label="Close modal"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </Dialog.Close>
                      )}
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto px-6 py-5">
                    {children}
                  </div>

                  {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-[#2a2a2a] shrink-0">
                      {footer}
                    </div>
                  )}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
