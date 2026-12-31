'use client';

import * as React from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const SIZE_MAP = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  children,
}: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#000000]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'wg-modal-title' : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={[
          'w-full mx-3 sm:mx-auto bg-[#0A0A0A] border border-[#262626] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]',
          SIZE_MAP[size],
        ].join(' ')}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#262626] shrink-0">
            <div className="min-w-0">
              {title && (
                <h2
                  id="wg-modal-title"
                  className="text-base font-semibold text-[#FFFFFF] break-words"
                >
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-xs sm:text-sm text-[#A3A3A3] mt-0.5 break-words">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-[#A3A3A3] hover:text-[#FFFFFF] hover:bg-[#111111] cursor-pointer shrink-0 -mr-1 -mt-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-[#262626] bg-[#111111] flex flex-wrap items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
