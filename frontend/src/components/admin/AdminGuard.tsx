'use client';

import React, { useEffect } from 'react';
import { Lock } from 'lucide-react';
import type { UserPublic } from '@/types';

interface AdminGuardProps {
  user: UserPublic | null;
  isLoading: boolean;
  onRedirect: (path: string) => void;
  children: React.ReactNode;
}

export function AdminGuard({
  user,
  isLoading,
  onRedirect,
  children,
}: AdminGuardProps) {
  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      onRedirect('/login');
      return;
    }
    if (user.role !== 'admin') {
      onRedirect('/dashboard');
    }
  }, [user, isLoading, onRedirect]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-[#262626] bg-[#0A0A0A] p-12 text-center text-sm text-[#A3A3A3]">
        Verifying administrator permissions...
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-md rounded-lg border border-[#DC2626] bg-[#0A0A0A] p-8 text-center">
        <Lock className="mx-auto mb-3 h-8 w-8 text-[#DC2626]" />
        <h2 className="text-base font-semibold text-[#FFFFFF]">
          Administrator Access Required
        </h2>
        <p className="mt-1 text-xs text-[#A3A3A3]">
          Only authorized administrators can access this section. Redirecting...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
