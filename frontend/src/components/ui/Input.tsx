'use client';

import * as React from 'react';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full min-w-0 space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-[#FFFFFF]"
          >
            {label}
            {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A3A3A3] pointer-events-none">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={[
              'w-full min-h-[42px] sm:min-h-[40px] sm:h-10 rounded-md border bg-[#0A0A0A] text-base sm:text-sm text-[#FFFFFF] placeholder:text-[#A3A3A3] [color-scheme:dark]',
              'transition-colors focus:outline-none focus:border-[#FFFFFF]',
              'disabled:bg-[#111111] disabled:text-[#A3A3A3] disabled:cursor-not-allowed',
              leftIcon ? 'pl-9 pr-3' : 'px-3',
              error ? 'border-[#DC2626]' : 'border-[#262626]',
              className,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-invalid={Boolean(error)}
            {...props}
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

Input.displayName = 'Input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="w-full min-w-0 space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-[#FFFFFF]"
          >
            {label}
            {props.required && <span className="text-[#DC2626] ml-0.5">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={[
            'w-full rounded-md border bg-[#0A0A0A] px-3 py-2.5 text-base sm:text-sm text-[#FFFFFF] placeholder:text-[#A3A3A3]',
            'transition-colors focus:outline-none focus:border-[#FFFFFF]',
            'disabled:bg-[#111111] disabled:text-[#A3A3A3] disabled:cursor-not-allowed',
            error ? 'border-[#DC2626]' : 'border-[#262626]',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
        {!error && helperText && (
          <p className="text-xs text-[#A3A3A3]">{helperText}</p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
