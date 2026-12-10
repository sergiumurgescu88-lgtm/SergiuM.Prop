'use client';

import { useId } from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { cn } from '@/lib/utils';

export interface FormSwitchProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label: string;
  helperText?: string;
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormSwitch<T extends FieldValues>({
  name,
  control,
  label,
  helperText,
  disabled = false,
  rules,
}: FormSwitchProps<T>) {
  const switchId = useId();

  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => {
        const checked = Boolean(field.value);
        return (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor={switchId}
                  className="text-xs font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {label}
                </label>
                {helperText && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {helperText}
                  </p>
                )}
              </div>

              <Switch.Root
                id={switchId}
                checked={checked}
                disabled={disabled}
                onCheckedChange={field.onChange}
                className={cn(
                  'relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]',
                  checked
                    ? 'bg-[#FFD700]'
                    : 'bg-slate-300 dark:bg-[#2a2a2a]',
                  disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                <Switch.Thumb
                  className={cn(
                    'block h-5 w-5 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                    checked ? 'translate-x-5' : 'translate-x-0.5'
                  )}
                />
              </Switch.Root>
            </div>

            {fieldState.error?.message && (
              <p role="alert" className="text-xs text-red-500">
                {fieldState.error.message}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
