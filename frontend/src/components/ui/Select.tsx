'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: SelectOption[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      helperText,
      options,
      placeholder,
      id,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;

    return (
      <div className="w-full min-w-0 space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-sm font-medium text-[#FFFFFF]"
          >
            {label}
            {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={[
              'w-full min-h-[42px] sm:min-h-[40px] sm:h-10 appearance-none rounded-md border bg-[#0A0A0A] pl-3 pr-9 text-base sm:text-sm text-[#FFFFFF] [color-scheme:dark]',
              'transition-colors focus:outline-none focus:border-[#FFFFFF]',
              'disabled:bg-[#111111] disabled:text-[#A3A3A3] disabled:cursor-not-allowed',
              error ? 'border-[#DC2626]' : 'border-[#262626]',
              className,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-invalid={Boolean(error)}
            {...props}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <ChevronDown
            className="h-4 w-4 text-[#A3A3A3] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
        {!error && helperText && (
          <p className="text-xs text-[#A3A3A3]">{helperText}</p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
