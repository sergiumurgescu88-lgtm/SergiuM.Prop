'use client';

import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from 'react-hook-form';
import { Input, type AllowedInputType, type InputVariant } from '@/components/ui/Input';

export interface FormInputProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label?: string;
  placeholder?: string;
  helperText?: string;
  type?: AllowedInputType;
  variant?: InputVariant;
  disabled?: boolean;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  rules?: RegisterOptions<T, FieldPath<T>>;
  className?: string;
}

export function FormInput<T extends FieldValues>({
  name,
  control,
  label,
  placeholder,
  helperText,
  type = 'text',
  variant = 'default',
  disabled = false,
  step,
  min,
  max,
  rules,
  className,
}: FormInputProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      rules={rules}
      render={({ field, fieldState }) => (
        <Input
          label={label}
          placeholder={placeholder}
          helperText={helperText}
          type={type}
          variant={variant}
          disabled={disabled}
          step={step}
          min={min}
          max={max}
          error={fieldState.error?.message}
          className={className}
          value={field.value ?? ''}
          onChange={(e) => {
            if (type === 'number') {
              const raw = e.target.value;
              field.onChange(raw === '' ? '' : Number(raw));
            } else {
              field.onChange(e.target.value);
            }
          }}
          onBlur={field.onBlur}
          ref={field.ref}
        />
      )}
    />
  );
}
