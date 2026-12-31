'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, authApi, notificationsApi } from '@/lib/client-api';
import type { Farm, UserPublic, UserRole } from '@/types';

export interface AuthContextValue {
  user: UserPublic | null;
  farms: Farm[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refreshSession: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setSession: (session: { user: UserPublic | null; farms?: Farm[] }) => void;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function AuthProviderInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<UserPublic | null>(null);
  const [farms, setFarms] = React.useState<Farm[]>([]);
  const [unreadCount, setUnreadCount] = React.useState<number>(0);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const refreshUnreadCount = React.useCallback(async () => {
    try {
      const res = await notificationsApi.list({ unread: true, limit: 1 });
      setUnreadCount(res.unread_count ?? 0);
    } catch {
      // Non-fatal; keep existing unread count
    }
  }, []);

  const refreshSession = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.me();
      setUser(res.user);
      setFarms(res.farms ?? []);
      if (res.user) {
        try {
          const notifRes = await notificationsApi.list({ unread: true, limit: 1 });
          setUnreadCount(notifRes.unread_count ?? 0);
        } catch {
          // ignore notification badge fetch failure
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setFarms([]);
        setUnreadCount(0);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load session');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setSession = React.useCallback(
    (session: { user: UserPublic | null; farms?: Farm[] }) => {
      setUser(session.user);
      if (session.farms !== undefined) {
        setFarms(session.farms);
      } else if (!session.user) {
        setFarms([]);
      }
      if (!session.user) {
        setUnreadCount(0);
      }
      setLoading(false);
      setError(null);
    },
    []
  );

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setFarms([]);
      setUnreadCount(0);
      router.push('/login');
    }
  }, [router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      farms,
      unreadCount,
      loading,
      error,
      refreshSession,
      refreshUnreadCount,
      setSession,
      logout,
    }),
    [
      user,
      farms,
      unreadCount,
      loading,
      error,
      refreshSession,
      refreshUnreadCount,
      setSession,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const parent = React.useContext(AuthContext);
  if (parent) {
    return <>{children}</>;
  }
  return <AuthProviderInner>{children}</AuthProviderInner>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider> or <AppShell>');
  }
  return ctx;
}

export function useRequireAuth(options?: {
  role?: UserRole;
  redirectTo?: string;
}) {
  const auth = useAuth();
  const router = useRouter();
  const redirectTo = options?.redirectTo ?? '/login';
  const requiredRole = options?.role;

  React.useEffect(() => {
    if (auth.loading) return;
    if (!auth.user) {
      router.replace(redirectTo);
      return;
    }
    if (requiredRole && auth.user.role !== requiredRole) {
      router.replace('/dashboard');
    }
  }, [auth.loading, auth.user, requiredRole, redirectTo, router]);

  return auth;
}
