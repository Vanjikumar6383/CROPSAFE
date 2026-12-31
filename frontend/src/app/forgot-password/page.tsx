'use client';

import * as React from 'react';
import Link from 'next/link';
import { AuthProvider, Navbar } from '@/components/layout';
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

export default function ForgotPasswordPage() {
  const [step, setStep] = React.useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = React.useState('');
  const [token, setToken] = React.useState('');
  const [devToken, setDevToken] = React.useState<string | null>(null);
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setInfo(res.message);
      if (res.dev_reset_token) {
        setDevToken(res.dev_reset_token);
        setToken(res.dev_reset_token);
      }
      setStep('reset');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.resetPassword({
        token: token.trim(),
        new_password: newPassword,
      });
      setInfo(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthProvider>
      <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-3 py-8 sm:px-4 sm:py-12">
          <div className="w-full max-w-md">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Reset Password</CardTitle>
                <CardDescription>
                  Recover access to your WildGuard farmer or administrator account.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {error && <AlertBanner variant="danger" message={error} />}
                {info && <AlertBanner variant="info" message={info} />}
                {devToken && step === 'reset' && (
                  <AlertBanner
                    variant="warning"
                    title="Local Development Reset Token"
                    message={
                      <span className="font-mono text-xs break-all">
                        {devToken}
                      </span>
                    }
                  />
                )}

                {step === 'request' && (
                  <form onSubmit={handleRequestReset} className="space-y-4">
                    <Input
                      label="Registered Email Address"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="farmer@example.com"
                    />
                    <Button type="submit" fullWidth loading={loading}>
                      Send Reset Instructions
                    </Button>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setStep('reset')}
                        className="text-xs text-[#A3A3A3] hover:text-[#FFFFFF] underline cursor-pointer"
                      >
                        Already have a reset token?
                      </button>
                    </div>
                  </form>
                )}

                {step === 'reset' && (
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <Input
                      label="Reset Token"
                      required
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="Paste reset token"
                    />
                    <Input
                      label="New Password"
                      required
                      type="password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                    />
                    <Input
                      label="Confirm New Password"
                      required
                      type="password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                    />
                    <Button type="submit" fullWidth loading={loading}>
                      Update Password
                    </Button>
                  </form>
                )}

                {step === 'done' && (
                  <div className="space-y-4">
                    <Link href="/login" className="block">
                      <Button fullWidth>Return to Login</Button>
                    </Link>
                  </div>
                )}

                <p className="text-center text-xs text-[#A3A3A3] pt-2">
                  <Link href="/login" className="text-[#FFFFFF] font-medium underline">
                    Back to Sign In
                  </Link>
                </p>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </AuthProvider>
  );
}
