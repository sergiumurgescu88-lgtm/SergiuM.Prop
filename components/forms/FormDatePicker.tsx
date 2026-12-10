'use client';

import { useId } from 'react';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { cn } from '@/lib/utils';

export interface DateRangeValue {
  startDate: string;
  endDate: string;
}

export interface FormDatePickerProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label?: string;
  mode?: 'single' | 'range';
  helperText?: string;
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormDatePicker<T extends FieldValues>({
  name,
  control,
  label,
  mode = 'single',
  helperText,
  disabled = false,
  rules,
}: FormDatePickerProps<T>) {
  const baseId = useId();

  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => {
        if (mode === 'range') {
          const val = (field.value as DateRangeValue | undefined) ?? {
            startDate: '',
            endDate: '',
          };
          return (
            <div className="space-y-1.5">
              {label && (
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {label}
                </span>
              )}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  aria-label={`${label ?? 'Date'} start`}
                  disabled={disabled}
                  value={val.startDate}
                  onChange={(e) =>
                    field.onChange({ ...val, startDate: e.target.value })
                  }
                  className={cn(
                    'w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                />
                <input
                  type="date"
                  aria-label={`${label ?? 'Date'} end`}
                  disabled={disabled}
                  value={val.endDate}
                  onChange={(e) =>
                    field.onChange({ ...val, endDate: e.target.value })
                  }
                  className={cn(
                    'w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                />
              </div>
              {fieldState.error?.message ? (
                <p role="alert" className="text-xs text-red-500">
                  {fieldState.error.message}
                </p>
              ) : (
                helperText && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {helperText}
                  </p>
                )
              )}
            </div>
          );
        }

        return (
          <div className="space-y-1.5">
            {label && (
              <label
                htmlFor={baseId}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {label}
              </label>
            )}
            <input
              id={baseId}
              type="date"
              disabled={disabled}
              value={String(field.value ?? '')}
              onChange={(e) => field.onChange(e.target.value)}
              className={cn(
                'w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none',
                disabled && 'opacity-50 cursor-not-allowed',
                fieldState.error && 'border-red-500'
              )}
            />
            {fieldState.error?.message ? (
              <p role="alert" className="text-xs text-red-500">
                {fieldState.error.message}
              </p>
            ) : (
              helperText && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {helperText}
                </p>
              )
            )}
          </div>
        );
      }}
    />
  );
}
