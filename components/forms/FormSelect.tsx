'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
}

export interface FormSelectProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  options: SelectOption[];
  label?: string;
  placeholder?: string;
  helperText?: string;
  searchable?: boolean;
  disabled?: boolean;
  rules?: RegisterOptions<T, FieldPath<T>>;
}

export function FormSelect<T extends FieldValues>({
  name,
  control,
  options,
  label,
  placeholder = 'Select option…',
  helperText,
  searchable = true,
  disabled = false,
  rules,
}: FormSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const fieldId = useId();

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const filtered = options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(query.toLowerCase()) ||
      opt.value.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => {
        const selected = options.find((o) => o.value === field.value);

        return (
          <div ref={wrapperRef} className="relative w-full space-y-1.5">
            {label && (
              <label
                htmlFor={fieldId}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {label}
              </label>
            )}

            <button
              id={fieldId}
              type="button"
              disabled={disabled}
              aria-expanded={open}
              aria-haspopup="listbox"
              onClick={() => !disabled && setOpen((o) => !o)}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm text-left transition-colors',
                'bg-white dark:bg-[#121212] border-slate-200 dark:border-[#2a2a2a]',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD700]/40',
                disabled && 'opacity-50 cursor-not-allowed',
                fieldState.error && 'border-red-500'
              )}
            >
              <span
                className={cn(
                  'truncate',
                  selected
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-slate-400 dark:text-slate-500'
                )}
              >
                {selected ? selected.label : placeholder}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 text-slate-400 transition-transform',
                  open && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>

            {open && (
              <div
                role="listbox"
                className="absolute left-0 right-0 z-50 mt-1 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-1.5 shadow-2xl"
              >
                {searchable && (
                  <div className="relative mb-1.5">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter options…"
                      className="w-full rounded-md border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>
                )}

                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {filtered.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-500">
                      No matches found
                    </div>
                  ) : (
                    filtered.map((opt) => {
                      const isSelected = opt.value === field.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            field.onChange(opt.value);
                            setOpen(false);
                            setQuery('');
                          }}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-left transition-colors',
                            isSelected
                              ? 'bg-[#FFD700]/15 text-[#B45309] dark:text-[#FFD700] font-medium'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{opt.label}</div>
                            {opt.description && (
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {opt.description}
                              </div>
                            )}
                          </div>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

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
