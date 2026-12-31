'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Mail } from 'lucide-react';
import { AuthProvider, Navbar, useAuth } from '@/components/layout';
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui';
import { ApiError, authApi } from '@/lib/client-api';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();

  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await authApi.login({
        identifier: identifier.trim(),
        password,
      });
      setSession({ user: res.user, farms: res.farms });
      const next = searchParams.get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) {
        router.push(next);
      } else if (res.user.role === 'admin') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setError('Unable to sign in. Please verify your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-3 py-8 sm:px-4 sm:py-12">
        <div className="w-full max-w-md">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Sign in to WildGuard</CardTitle>
              <CardDescription>
                Access your wildlife alerts, farm map, and community reports.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && <AlertBanner variant="danger" message={error} />}

                <Input
                  label="Email or Mobile Number"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="farmer@example.com or +919876543210"
                  leftIcon={<Mail className="h-4 w-4" />}
                  autoComplete="username"
                  error={fieldErrors.identifier?.[0]}
                />

                <Input
                  label="Password"
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  leftIcon={<Lock className="h-4 w-4" />}
                  autoComplete="current-password"
                  error={fieldErrors.password?.[0]}
                />

                <div className="flex items-center justify-end">
                  <Link
                    href="/forgot-password"
                    className="text-xs text-[#A3A3A3] hover:text-[#FFFFFF] underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" fullWidth size="lg" loading={submitting}>
                  Sign In
                </Button>

                <p className="text-center text-xs text-[#A3A3A3] pt-2">
                  New to WildGuard?{' '}
                  <Link href="/register" className="text-[#FFFFFF] font-medium underline">
                    Register your farm
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <React.Suspense fallback={<div className="min-h-screen bg-[#000000]" />}>
        <LoginFormInner />
      </React.Suspense>
    </AuthProvider>
  );
}
