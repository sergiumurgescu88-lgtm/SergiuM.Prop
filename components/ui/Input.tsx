'use client';

import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export type InputVariant = 'default' | 'outlined' | 'filled';
export type AllowedInputType = 'text' | 'number' | 'password' | 'email';

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  variant?: InputVariant;
  type?: AllowedInputType;
}

const VARIANT_CLASSES: Record<InputVariant, string> = {
  default:
    'bg-white dark:bg-[#121212] border border-slate-200 dark:border-[#2a2a2a] focus:border-[#FFD700]',
  outlined:
    'bg-transparent border border-slate-300 dark:border-[#363636] focus:border-[#FFD700]',
  filled:
    'bg-slate-100 dark:bg-[#1f1f1f] border border-transparent focus:border-[#FFD700]',
};

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      leftIcon,
      rightIcon,
      variant = 'default',
      type = 'text',
      disabled = false,
      id,
      className,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const helperId = `${inputId}-helper`;
    const errorId = `${inputId}-error`;
    const [showPassword, setShowPassword] = useState(false);

    const resolvedType =
      type === 'password' ? (showPassword ? 'text' : 'password') : type;

    const describedBy = error
      ? errorId
      : helperText
      ? helperId
      : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <span
              className="pointer-events-none absolute left-3 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            disabled={disabled}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            className={cn(
              'w-full rounded-lg py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]/30',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              type === 'number' && 'font-mono tabular-nums',
              leftIcon ? 'pl-9' : 'pl-3',
              rightIcon || type === 'password' ? 'pr-9' : 'pr-3',
              VARIANT_CLASSES[variant],
              error && 'border-red-500 dark:border-red-500 focus:border-red-500',
              className
            )}
            {...props}
          />

          {type === 'password' ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          ) : (
            rightIcon && (
              <span
                className="pointer-events-none absolute right-3 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              >
                {rightIcon}
              </span>
            )
          )}
        </div>

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="text-xs text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        ) : (
          helperText && (
            <p
              id={helperId}
              className="text-xs text-slate-500 dark:text-slate-400"
            >
              {helperText}
            </p>
          )
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
