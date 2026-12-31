'use client';

import * as React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type AlertBannerVariant = 'info' | 'warning' | 'danger' | 'success';

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: string;
  message: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const BANNER_STYLES: Record<
  AlertBannerVariant,
  { container: string; iconColor: string; Icon: React.ElementType }
> = {
  info: {
    container: 'bg-[#111111] border-[#262626] text-[#FFFFFF]',
    iconColor: 'text-[#FFFFFF]',
    Icon: Info,
  },
  success: {
    container: 'bg-[#0A0A0A] border-[#FFFFFF] text-[#FFFFFF]',
    iconColor: 'text-[#FFFFFF]',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'bg-[#D97706]/10 border-[#D97706]/45 text-[#FFFFFF]',
    iconColor: 'text-[#D97706]',
    Icon: AlertTriangle,
  },
  danger: {
    container: 'bg-[#DC2626]/10 border-[#DC2626]/45 text-[#FFFFFF]',
    iconColor: 'text-[#DC2626]',
    Icon: AlertCircle,
  },
};

export function AlertBanner({
  variant = 'info',
  title,
  message,
  action,
  onDismiss,
  className = '',
}: AlertBannerProps) {
  const style = BANNER_STYLES[variant];
  const Icon = style.Icon;

  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm',
        style.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon
        className={`h-4 w-4 mt-0.5 shrink-0 ${style.iconColor}`}
        aria-hidden="true"
      />
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold text-[#FFFFFF]">{title}</p>}
        <div className="text-sm text-[#FFFFFF]/90">{message}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="p-0.5 rounded text-[#A3A3A3] hover:text-[#FFFFFF] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
