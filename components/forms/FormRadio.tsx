'use client';

import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { cn } from '@/lib/utils';

export interface RadioOption {
  label: string;
  value: string;
  description?: string;
}

export interface FormRadioProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  options: RadioOption[];
  label?: string;
  helperText?: string;
  orientation?: 'horizontal' | 'vertical';
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormRadio<T extends FieldValues>({
  name,
  control,
  options,
  label,
  helperText,
  orientation = 'horizontal',
  disabled = false,
  rules,
}: FormRadioProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => (
        <fieldset className="space-y-2" disabled={disabled}>
          {label && (
            <legend className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {label}
            </legend>
          )}
          <div
            role="radiogroup"
            className={cn(
              'grid gap-2',
              orientation === 'horizontal'
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-1'
            )}
          >
            {options.map((opt) => {
              const selected = field.value === opt.value;
              return (
                <label
                  key={opt.value}
                  className={cn(
                    'flex items-start gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors',
                    selected
                      ? 'border-[#FFD700] bg-[#FFD700]/10 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] text-slate-600 dark:text-slate-300',
                    disabled && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <input
                    type="radio"
                    name={field.name}
                    value={opt.value}
                    checked={selected}
                    disabled={disabled}
                    onChange={() => field.onChange(opt.value)}
                    className="mt-0.5 accent-[#FFD700]"
                  />
                  <div>
                    <div className="font-medium">{opt.label}</div>
                    {opt.description && (
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {opt.description}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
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
        </fieldset>
      )}
    />
  );
}
