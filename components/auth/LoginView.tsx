'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

export interface LoginViewProps {
  onSuccess?: () => void;
  onNavigateRegister?: () => void;
  onNavigateForgot?: () => void;
}

export function LoginView({
  onSuccess,
  onNavigateRegister,
  onNavigateForgot,
}: LoginViewProps) {
  const { login, loginWithOAuth, bootstrapAdmin } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<'google' | 'github' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // First-run admin setup/claim state
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [adminName, setAdminName] = useState('Sergiu Murgescu');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/v1/auth/bootstrap-status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { adminClaimed?: boolean; passcodeRequired?: boolean } | null) => {
        if (!active || !data) return;
        setAdminClaimed(Boolean(data.adminClaimed));
        setPasscodeRequired(Boolean(data.passcodeRequired));
      })
      .catch(() => {
        // Ignore transient status fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await login(
        email,
        password,
        needs2FA ? totpCode.trim() : undefined
      );
      if (result.requires2FA) {
        setNeeds2FA(true);
        return;
      }
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setError(null);
    setOauthBusy(provider);
    try {
      await loginWithOAuth(provider);
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `${provider} OAuth failed.`
      );
    } finally {
      setOauthBusy(null);
    }
  };

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await bootstrapAdmin({
        email: adminEmail,
        name: adminName,
        password: adminPassword,
        passcode: passcodeRequired ? adminPasscode : undefined,
      });
      setAdminClaimed(true);
      setShowAdminSetup(false);
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to claim admin access.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <Card
        title="Sign In to AurumDesk"
        subtitle="JWT session & OAuth 2.0 desk access"
      >
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!needs2FA ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="trader@aurumdesk.io"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  leftIcon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={onNavigateForgot}
                    className="text-[11px] font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                Two-factor authentication is active on <strong>{email}</strong>. Enter your 6-digit authenticator code to continue.
              </div>
              <label
                htmlFor="login-totp"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                6-Digit 2FA Code
              </label>
              <Input
                id="login-totp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                placeholder="123456"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              />
              <button
                type="button"
                onClick={() => {
                  setNeeds2FA(false);
                  setTotpCode('');
                  setError(null);
                }}
                className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Use another account
              </button>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={loading}
          >
            {needs2FA ? 'Verify 2FA & Sign In' : 'Sign In'}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#242934]" />
          <span>or continue with</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#242934]" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="secondary"
            loading={oauthBusy === 'google'}
            disabled={oauthBusy !== null}
            onClick={() => handleOAuth('google')}
          >
            Google
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={oauthBusy === 'github'}
            disabled={oauthBusy !== null}
            onClick={() => handleOAuth('github')}
          >
            GitHub
          </Button>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          New to AurumDesk?{' '}
          <button
            type="button"
            onClick={onNavigateRegister}
            className="font-semibold text-[#B45309] dark:text-[#FFD700] hover:underline"
          >
            Create an account
          </button>
        </p>
      </Card>

      {/* First-Run Admin Claim Form */}
      {!adminClaimed && (
        <Card
          title="First-Run Administrator Claim"
          subtitle="Configure your initial desk administrator credentials"
          action={
            <button
              type="button"
              onClick={() => setShowAdminSetup((v) => !v)}
              className={cn(
                'text-xs font-medium px-2.5 py-1 rounded-md border transition-colors',
                showAdminSetup
                  ? 'border-[#FFD700] bg-[#FFD700]/10 text-[#B45309] dark:text-[#FFD700]'
                  : 'border-slate-200 dark:border-[#2a2a2a] text-slate-600 dark:text-slate-300'
              )}
            >
              {showAdminSetup ? 'Hide Setup' : 'Claim Admin'}
            </button>
          }
        >
          {!showAdminSetup ? (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck
                className="h-4 w-4 text-[#FFD700] shrink-0"
                aria-hidden="true"
              />
              <span>
                No administrator has been claimed yet. Claim the first admin seat to unlock RBAC user management.
              </span>
            </div>
          ) : (
            <form onSubmit={handleClaimAdmin} className="space-y-3">
              <Input
                type="text"
                required
                placeholder="Administrator Name"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
              />
              <Input
                type="email"
                required
                placeholder="admin@aurumdesk.io"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
              <Input
                type="password"
                required
                minLength={8}
                placeholder="Choose strong password (8+ chars)"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
              {passcodeRequired && (
                <Input
                  type="password"
                  required
                  placeholder="Server ADMIN_PASSCODE"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                />
              )}
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="w-full"
                loading={loading}
              >
                Create &amp; Claim Administrator Account
              </Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
