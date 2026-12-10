'use client';

import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { cn } from '@/lib/utils';

export interface CheckboxOption {
  label: string;
  value: string;
}

export interface FormCheckboxProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label?: string;
  options?: CheckboxOption[];
  helperText?: string;
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormCheckbox<T extends FieldValues>({
  name,
  control,
  label,
  options,
  helperText,
  disabled = false,
  rules,
}: FormCheckboxProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => {
        if (options && options.length > 0) {
          const currentArray = Array.isArray(field.value)
            ? (field.value as string[])
            : [];

          const toggleItem = (val: string) => {
            if (currentArray.includes(val)) {
              field.onChange(currentArray.filter((v) => v !== val));
            } else {
              field.onChange([...currentArray, val]);
            }
          };

          return (
            <fieldset className="space-y-2" disabled={disabled}>
              {label && (
                <legend className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {label}
                </legend>
              )}
              <div className="grid grid-cols-2 gap-2">
                {options.map((opt) => {
                  const checked = currentArray.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors',
                        checked
                          ? 'border-[#FFD700]/60 bg-[#FFD700]/10 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] text-slate-600 dark:text-slate-300',
                        disabled && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleItem(opt.value)}
                        className="rounded accent-[#FFD700]"
                      />
                      <span>{opt.label}</span>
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
          );
        }

        return (
          <div className="space-y-1">
            <label
              className={cn(
                'flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer',
                disabled && 'opacity-50 cursor-not-allowed'
              )}
            >
              <input
                type="checkbox"
                checked={Boolean(field.value)}
                disabled={disabled}
                onChange={(e) => field.onChange(e.target.checked)}
                className="h-4 w-4 rounded accent-[#FFD700]"
              />
              <span>{label}</span>
            </label>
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
