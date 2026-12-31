import * as React from 'react';
import { Inbox } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center text-center py-10 px-6',
        'border border-dashed border-[#262626] rounded-lg bg-[#0A0A0A]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="h-10 w-10 rounded-full bg-[#111111] border border-[#262626] flex items-center justify-center text-[#A3A3A3] mb-3">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h4 className="text-sm font-semibold text-[#FFFFFF]">{title}</h4>
      {description && (
        <p className="text-sm text-[#A3A3A3] mt-1 max-w-md">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
