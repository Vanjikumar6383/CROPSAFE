'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2, ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './AuthProvider';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { AlertBanner } from '@/components/ui';
import type { UserRole } from '@/types';

export interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  requiredRole?: UserRole;
  requireAuth?: boolean;
}

function AppShellContent({
  children,
  title,
  description,
  actions,
  requiredRole,
  requireAuth = true,
}: AppShellProps) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  React.useEffect(() => {
    if (loading) return;
    if (requireAuth && !user) {
      const next = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
      return;
    }
    if (requiredRole && user && user.role !== requiredRole) {
      router.replace('/dashboard');
    }
  }, [loading, requireAuth, requiredRole, user, router, pathname]);

  if (loading && requireAuth) {
    return (
      <div className="min-h-screen bg-[#000000] flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="flex items-center gap-2.5 text-sm text-[#A3A3A3]">
            <Loader2 className="h-4 w-4 animate-spin text-[#FFFFFF]" />
            <span>Loading WildGuard workspace...</span>
          </div>
        </div>
      </div>
    );
  }

  if (requireAuth && !user) {
    return null;
  }

  if (requiredRole && user && user.role !== requiredRole) {
    return (
      <div className="min-h-screen bg-[#000000] flex flex-col">
        <Navbar />
        <div className="max-w-lg mx-auto mt-16 px-4 w-full">
          <AlertBanner
            variant="danger"
            title="Administrator Access Required"
            message="You do not have permission to access this administrative page. Redirecting to your farmer dashboard..."
            action={
              <span className="inline-flex items-center gap-1.5 text-xs text-[#A3A3A3]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Role required: {requiredRole}
              </span>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col">
      <Navbar showMenuButton onMenuClick={() => setSidebarOpen(true)} />
      <div className="flex flex-1 min-h-0">
        {user && (
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        )}
        <main className="flex-1 min-w-0 bg-[#000000] max-w-full overflow-x-hidden">
          <div className="max-w-7xl mx-auto px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
            {(title || description || actions) && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-[#262626]">
                <div className="min-w-0">
                  {title && (
                    <h1 className="text-xl sm:text-2xl font-semibold text-[#FFFFFF] tracking-tight break-words">
                      {title}
                    </h1>
                  )}
                  {description && (
                    <p className="text-sm text-[#A3A3A3] mt-1 break-words">
                      {description}
                    </p>
                  )}
                </div>
                {actions && (
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {actions}
                  </div>
                )}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  return (
    <AuthProvider>
      <AppShellContent {...props} />
    </AuthProvider>
  );
}
