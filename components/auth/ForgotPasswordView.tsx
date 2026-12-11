'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound, Lock, Mail } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export interface ForgotPasswordViewProps {
  initialResetToken?: string;
  onNavigateLogin?: () => void;
}

export function ForgotPasswordView({
  initialResetToken = '',
  onNavigateLogin,
}: ForgotPasswordViewProps) {
  const [stage, setStage] = useState<'request' | 'sent' | 'reset' | 'done'>(
    initialResetToken ? 'reset' : 'request'
  );
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        resetTokenPreview?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to process reset request.');
      }
      if (data.resetTokenPreview) {
        setResetToken(data.resetTokenPreview);
      }
      setStage('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Password reset failed.');
      }
      setStage('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <Card
        title="Password Recovery"
        subtitle="Reset access to your PropPayouts trading account"
      >
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            {error}
          </div>
        )}

        {stage === 'request' && (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Registered Email
              </label>
              <Input
                type="email"
                required
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
            >
              Send Reset Instructions
            </Button>
          </form>
        )}

        {stage === 'sent' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-emerald-700 dark:text-emerald-300 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Check your email</span>
              </div>
              <p>
                If an account exists for <span className="font-mono">{email}</span>, we sent password reset instructions.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={() => setStage('reset')}
            >
              Open Reset Password Form
            </Button>
          </div>
        )}

        {stage === 'reset' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Reset Token
              </label>
              <Input
                type="text"
                required
                placeholder="Paste token from email link"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                leftIcon={<KeyRound className="h-3.5 w-3.5" aria-hidden="true" />}
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                New Password
              </label>
              <Input
                type="password"
                required
                minLength={8}
                placeholder="Min 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                leftIcon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Confirm New Password
              </label>
              <Input
                type="password"
                required
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                leftIcon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
            >
              Update Password
            </Button>
          </form>
        )}

        {stage === 'done' && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-emerald-700 dark:text-emerald-300">
              Your password has been updated securely. You can now sign in.
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={onNavigateLogin}
            >
              Return to Sign In
            </Button>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={onNavigateLogin}
            className="font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
          >
            Back to Sign In
          </button>
        </p>
      </Card>
    </div>
  );
}
