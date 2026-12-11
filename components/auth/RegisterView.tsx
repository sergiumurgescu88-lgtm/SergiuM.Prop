'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Check, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/contexts/AuthContext';
import type { SubscriptionTier } from '@/types';
import { cn } from '@/lib/utils';

export interface RegisterViewProps {
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}

const PLAN_OPTIONS: Array<{
  id: SubscriptionTier;
  name: string;
  price: string;
  roleGrant: string;
  summary: string;
}> = [
  {
    id: 'free',
    name: 'Free Observer',
    price: '$0 / mo',
    roleGrant: 'User role',
    summary: 'Dashboard overview & copy-trading mirror execution',
  },
  {
    id: 'pro',
    name: 'Pro Desk',
    price: '$79 / mo',
    roleGrant: 'Trader role',
    summary: 'Live order execution, institutional signals & depth charts',
  },
  {
    id: 'elite',
    name: 'Elite FTMO',
    price: '$199 / mo',
    roleGrant: 'Trader role',
    summary: 'Full SMC suite, Monte Carlo simulator & live desk room',
  },
];

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Good', color: 'bg-emerald-500' };
  return { score, label: 'Strong', color: 'bg-[#FFD700]' };
}

export function RegisterView({
  onSuccess,
  onNavigateLogin,
}: RegisterViewProps) {
  const { register, verifyEmail, loginWithOAuth } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [subscription, setSubscription] = useState<SubscriptionTier>('pro');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [verificationCode, setVerificationCode] = useState('');
  const [previewCodeHint, setPreviewCodeHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  const handleNextStep1 = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2 || username.trim().length < 2) {
      setError('Please enter both your display name and username.');
      return;
    }
    setStep(3);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptedTerms) {
      setError('Please accept the Terms & Risk Disclosure to continue.');
      return;
    }
    setLoading(true);
    try {
      const res = await register({
        email,
        password,
        name,
        username,
        subscription,
      });
      setPreviewCodeHint(res.verificationCodePreview ?? null);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyEmail(email, verificationCode);
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Email verification failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setError(null);
    setLoading(true);
    try {
      await loginWithOAuth(provider);
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `${provider} sign-up failed.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg">
      <Card
        title="Create PropPayouts Dashboard Account"
        subtitle={`Step ${step} of 4 · ${
          step === 1
            ? 'Credentials'
            : step === 2
            ? 'Trader Profile'
            : step === 3
            ? 'Subscription Plan'
            : 'Email Verification'
        }`}
      >
        {/* Step Progress Strip */}
        <div className="mb-5 grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                step >= idx ? 'bg-[#FFD700]' : 'bg-slate-200 dark:bg-[#242934]'
              )}
            />
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleNextStep1} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Email Address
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

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <Input
                type="password"
                required
                minLength={8}
                placeholder="Min 8 characters, mixed case & symbol"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                leftIcon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              />

              {/* Password Strength Meter */}
              <div className="pt-1 space-y-1">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((bar) => (
                    <div
                      key={bar}
                      className={cn(
                        'h-1 rounded-full transition-colors',
                        strength.score >= bar
                          ? strength.color
                          : 'bg-slate-200 dark:bg-[#242934]'
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Strength: {strength.label}</span>
                  <span>8+ chars, number, uppercase</span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Confirm Password
              </label>
              <Input
                type="password"
                required
                placeholder="Repeat password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                leftIcon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <Button type="submit" variant="primary" className="w-full">
              Continue to Profile
            </Button>

            <div className="pt-2 space-y-3">
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <div className="h-px flex-1 bg-slate-200 dark:bg-[#242934]" />
                <span>or sign up instantly with</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-[#242934]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading}
                  onClick={() => handleOAuth('google')}
                >
                  Google
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading}
                  onClick={() => handleOAuth('github')}
                >
                  GitHub
                </Button>
              </div>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleNextStep2} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <Input
                type="text"
                required
                placeholder="Sergiu Murgescu"
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftIcon={<UserIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Desk Username
              </label>
              <Input
                type="text"
                required
                placeholder="sergiu_tp"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(1)}
              >
                Back
              </Button>
              <Button type="submit" variant="primary" className="flex-1">
                Continue to Plan
              </Button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div className="space-y-2.5">
              {PLAN_OPTIONS.map((plan) => {
                const selected = subscription === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSubscription(plan.id)}
                    className={cn(
                      'w-full rounded-xl border p-3.5 text-left transition-colors',
                      selected
                        ? 'border-[#FFD700] bg-[#FFD700]/10'
                        : 'border-slate-200 dark:border-[#242934] hover:border-slate-300 dark:hover:border-[#363D4E]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {plan.name}
                      </span>
                      <span className="font-mono font-semibold text-[#B45309] dark:text-[#FFD700]">
                        {plan.price}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {plan.roleGrant} · {plan.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#FFD700]"
              />
              <span>
                I accept the PropPayouts Dashboard Terms of Service and acknowledge spot metals trading risk rules.
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(2)}
              >
                Back
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                loading={loading}
              >
                Create Account &amp; Send Code
              </Button>
            </div>
          </form>
        )}

        {step === 4 && (
          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div className="rounded-lg border border-[#FFD700]/40 bg-[#FFD700]/10 p-3 text-xs text-slate-700 dark:text-slate-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#B45309] dark:text-[#FFD700]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verify Email Address</span>
              </div>
              <p>
                Enter the 6-digit verification code sent to{' '}
                <span className="font-mono">{email}</span>.
              </p>
              {previewCodeHint && (
                <p className="font-mono text-[11px] text-[#B45309] dark:text-[#FFD700]">
                  Preview verification code: {previewCodeHint}
                </p>
              )}
            </div>

            <Input
              type="text"
              required
              maxLength={6}
              placeholder="6-digit code (e.g. 482910)"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              className="font-mono tracking-widest text-center"
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
              leftIcon={<Check className="h-4 w-4" />}
            >
              Verify &amp; Enter Dashboard
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onNavigateLogin}
            className="font-semibold text-[#B45309] dark:text-[#FFD700] hover:underline"
          >
            Sign in
          </button>
        </p>
      </Card>
    </div>
  );
}
