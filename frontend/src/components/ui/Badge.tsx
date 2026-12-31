import * as React from 'react';
import type { ReportStatus, RiskLevel } from '@/types';

export type BadgeVariant =
  | 'default'
  | 'solid'
  | 'outline'
  | 'muted'
  | 'danger'
  | 'warning';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[#111111] text-[#FFFFFF] border-[#262626]',
  solid: 'bg-[#FFFFFF] text-[#000000] border-[#FFFFFF]',
  outline: 'bg-[#000000] text-[#FFFFFF] border-[#333333]',
  muted: 'bg-[#111111] text-[#A3A3A3] border-[#262626]',
  danger: 'bg-[#DC2626]/15 text-[#DC2626] border-[#DC2626]/40',
  warning: 'bg-[#D97706]/15 text-[#D97706] border-[#D97706]/40',
};

export function Badge({
  variant = 'default',
  className = '',
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </span>
  );
}

export function RiskBadge({
  risk,
  className = '',
}: {
  risk: RiskLevel | null | undefined;
  className?: string;
}) {
  if (!risk) {
    return (
      <Badge variant="muted" className={className}>
        N/A
      </Badge>
    );
  }
  const variant: BadgeVariant =
    risk === 'HIGH' ? 'danger' : risk === 'MEDIUM' ? 'warning' : 'outline';
  const label =
    risk === 'HIGH' ? 'HIGH RISK' : risk === 'MEDIUM' ? 'MEDIUM RISK' : 'LOW / WATCH';
  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}

export function StatusBadge({
  status,
  className = '',
}: {
  status: ReportStatus;
  className?: string;
}) {
  let variant: BadgeVariant = 'outline';
  if (status === 'Community Confirmed') variant = 'solid';
  else if (status === 'Unverified') variant = 'warning';
  else if (status === 'False Report') variant = 'danger';
  else if (status === 'Expired' || status === 'Resolved') variant = 'muted';

  return (
    <Badge variant={variant} className={className}>
      {status}
    </Badge>
  );
}
