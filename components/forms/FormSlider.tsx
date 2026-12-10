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

export interface FormSliderProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  helperText?: string;
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormSlider<T extends FieldValues>({
  name,
  control,
  label,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  helperText,
  disabled = false,
  rules,
}: FormSliderProps<T>) {
  const sliderId = useId();

  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => {
        const currentValue =
          typeof field.value === 'number' ? field.value : Number(field.value ?? min);

        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              {label && (
                <label
                  htmlFor={sliderId}
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  {label}
                </label>
              )}
              <span className="font-mono font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
                {currentValue}
                {unit}
              </span>
            </div>

            <input
              id={sliderId}
              type="range"
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              value={currentValue}
              onChange={(e) => field.onChange(Number(e.target.value))}
              className={cn(
                'w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-[#2a2a2a] accent-[#FFD700]',
                disabled && 'opacity-50 cursor-not-allowed'
              )}
            />

            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                {min}
                {unit}
              </span>
              <span>
                {max}
                {unit}
              </span>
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
      }}
    />
  );
}
