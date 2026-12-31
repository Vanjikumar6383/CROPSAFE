'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#FFFFFF] text-[#000000] border border-[#FFFFFF] hover:bg-[#E5E5E5] active:bg-[#D4D4D4]',
  secondary:
    'bg-[#111111] text-[#FFFFFF] border border-[#333333] hover:bg-[#1A1A1A]',
  outline:
    'bg-[#000000] text-[#FFFFFF] border border-[#262626] hover:bg-[#111111] hover:border-[#FFFFFF]',
  ghost:
    'bg-transparent text-[#FFFFFF] border border-transparent hover:bg-[#111111]',
  danger:
    'bg-[#DC2626] text-[#FFFFFF] border border-[#DC2626] hover:bg-[#B91C1C]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] sm:min-h-[32px] sm:h-8 px-3 text-xs gap-1.5',
  md: 'min-h-[42px] sm:min-h-[40px] sm:h-10 px-4 text-sm gap-2',
  lg: 'min-h-[44px] sm:h-11 px-5 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      disabled,
      className = '',
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={[
          'inline-flex items-center justify-center rounded-md font-medium transition-colors',
          'disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
