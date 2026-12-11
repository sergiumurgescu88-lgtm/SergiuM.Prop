'use client';

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, CheckCircle2, FileCheck2, ShieldCheck, Upload } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import type { TraderApplicationRecord } from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

const STRATEGIES = [
  'XAUUSD Liquidity Sweeps',
  'Smart Money (BOS/CHoCH)',
  'Macro Yield Spreads',
  'Asian Range Breakout',
  'Algorithmic Mean Reversion',
  'London Fix Swing',
];

export function TraderApplicationView() {
  const { user, token } = useAuth();
  const [step, setStep] = useState(1);

  const [name, setName] = useState(user?.name ?? 'Sergiu Murgescu');
  const [email, setEmail] = useState(user?.email ?? 'dumdumkebab@gmail.com');
  const [location, setLocation] = useState('London, United Kingdom');
  const [bio, setBio] = useState(
    'Institutional spot gold & macro FX trader maintaining strict FTMO 4% max drawdown controls.'
  );
  const [yearsExperience, setYearsExperience] = useState(6);
  const [selectedStrategies, setSelectedStrategies] = useState<string[]>([
    'XAUUSD Liquidity Sweeps',
    'Smart Money (BOS/CHoCH)',
  ]);
  const [myfxbookUrl, setMyfxbookUrl] = useState(
    'https://www.myfxbook.com/members/aurumdesk-verified'
  );
  const [statementFileName, setStatementFileName] = useState(
    'MT5_XAUUSD_Statement_2026.csv'
  );
  const [statementSummary, setStatementSummary] = useState(
    '14 months verified · +42.6% return · 3.8% max DD'
  );
  const [proMonthlyPrice, setProMonthlyPrice] = useState(49);
  const [eliteMonthlyPrice, setEliteMonthlyPrice] = useState(129);
  const [commissionSplitPct, setCommissionSplitPct] = useState(20);
  const [acceptedAgreement, setAcceptedAgreement] = useState(false);

  const [applications, setApplications] = useState<TraderApplicationRecord[]>(
    []
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    try {
      const res = await fetch('/api/traders/apply', { credentials: 'include' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        applications: TraderApplicationRecord[];
      };
      setApplications(json.applications);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const toggleStrategy = (strategy: string) => {
    setSelectedStrategies((prev) =>
      prev.includes(strategy)
        ? prev.filter((s) => s !== strategy)
        : [...prev, strategy]
    );
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatementFileName(file.name);
    setStatementSummary(
      `Uploaded ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB) for track record verification`
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptedAgreement) {
      setError('Accept the Master Trader Agreement and commission split to submit.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/traders/apply', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name,
          email,
          bio,
          location,
          yearsExperience: Number(yearsExperience),
          strategies: selectedStrategies,
          myfxbookUrl,
          statementFileName,
          statementSummary,
          proMonthlyPrice: Number(proMonthlyPrice),
          eliteMonthlyPrice: Number(eliteMonthlyPrice),
          commissionSplitPct: Number(commissionSplitPct),
          acceptedAgreement: true,
        }),
      });
      const json = (await res.json()) as {
        applications?: TraderApplicationRecord[];
        error?: string;
      };
      if (!res.ok || !json.applications) {
        throw new Error(json.error || 'Submission failed.');
      }
      setApplications(json.applications);
      setSubmittedNotice(
        'Application queued for Manual Admin Review, Background Check, and Track Record Verification.'
      );
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminDecision = async (
    applicationId: string,
    decision: 'Approved' | 'Rejected'
  ) => {
    setError(null);
    const res = await fetch('/api/traders/apply', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PropPayoutsClient',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ applicationId, decision }),
    });
    const json = (await res.json()) as {
      applications?: TraderApplicationRecord[];
      error?: string;
    };
    if (!res.ok || !json.applications) {
      setError(json.error || 'Admin review failed.');
      return;
    }
    setApplications(json.applications);
  };

  const steps = [
    '1. Personal Info',
    '2. Experience',
    '3. Track Record',
    '4. Pricing',
    '5. Agreement',
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Master Trader Application
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Monetize your verified XAUUSD performance through subscription fees and a performance commission split.
        </p>
      </div>

      {submittedNotice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-400">
          {submittedNotice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 5-Step Wizard */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-[#1E2430] pb-4">
            {steps.map((label, idx) => {
              const sNum = idx + 1;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(sNum)}
                  className={cn(
                    'px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap',
                    step === sNum
                      ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {step === 1 && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Desk Location
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Trader Bio
                </label>
                <textarea
                  rows={3}
                  required
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Years of Live Trading Experience
                </label>
                <input
                  type="number"
                  min={1}
                  max={45}
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(Number(e.target.value))}
                  className="w-40 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Primary Strategies
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STRATEGIES.map((strat) => {
                    const active = selectedStrategies.includes(strat);
                    return (
                      <button
                        key={strat}
                        type="button"
                        onClick={() => toggleStrategy(strat)}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors',
                          active
                            ? 'border-[#FFD700] bg-[#FFD700]/10 text-slate-900 dark:text-slate-100'
                            : 'border-slate-200 dark:border-[#242424] text-slate-600 dark:text-slate-400'
                        )}
                      >
                        <Check
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            active ? 'text-[#FFD700] opacity-100' : 'opacity-20'
                          )}
                        />
                        <span>{strat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Audited Myfxbook / FXBlue URL
                </label>
                <input
                  type="url"
                  required
                  value={myfxbookUrl}
                  onChange={(e) => setMyfxbookUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Upload Broker Statement (CSV / PDF / HTML)
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 dark:border-[#363636] bg-slate-50 dark:bg-[#16181D] px-4 py-3 cursor-pointer hover:border-[#FFD700]">
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <Upload className="h-4 w-4 text-[#FFD700]" />
                    <span className="font-mono">{statementFileName}</span>
                  </span>
                  <span className="text-[11px] text-slate-500">Choose file</span>
                  <input
                    type="file"
                    accept=".csv,.pdf,.html"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Track Record Summary
                </label>
                <input
                  type="text"
                  required
                  value={statementSummary}
                  onChange={(e) => setStatementSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pro Monthly Fee ($)
                </label>
                <input
                  type="number"
                  min={19}
                  max={500}
                  value={proMonthlyPrice}
                  onChange={(e) => setProMonthlyPrice(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Elite Monthly Fee ($)
                </label>
                <input
                  type="number"
                  min={49}
                  max={1500}
                  value={eliteMonthlyPrice}
                  onChange={(e) => setEliteMonthlyPrice(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Perf. Commission (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={35}
                  value={commissionSplitPct}
                  onChange={(e) =>
                    setCommissionSplitPct(Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#16181D] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#16181D] p-4 space-y-1.5">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Commission &amp; Verification Summary
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  {name} ({location}) · {yearsExperience} yrs · Pro $
                  {proMonthlyPrice}/mo / Elite ${eliteMonthlyPrice}/mo ·{' '}
                  {commissionSplitPct}% high-water performance fee (80% trader / 20%
                  PropPayouts Dashboard platform).
                </p>
              </div>

              <label className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedAgreement}
                  onChange={(e) => setAcceptedAgreement(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#FFD700]"
                />
                <span>
                  I consent to manual admin review, background verification, live
                  track record auditing, and the Master Trader fee split agreement.
                </span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-[#1E2430]">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 disabled:opacity-40"
            >
              Previous
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E]"
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#FFD700] hover:bg-[#FFC400] disabled:opacity-50 px-5 py-2 text-xs font-semibold text-[#090B0E]"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            )}
          </div>
        </form>

        {/* Verification Queue & Status */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#D97706] dark:text-[#FFD700]" />
              <span>Verification Pipeline Status</span>
            </h2>

            <div className="space-y-3">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#16181D] p-4 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {app.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {app.location} · {app.yearsExperience} yrs · $
                        {app.proMonthlyPrice}/mo
                      </div>
                    </div>
                    <span
                      className={cn(
                        'font-mono text-[11px] font-semibold uppercase',
                        app.status === 'Approved'
                          ? 'text-emerald-500'
                          : app.status === 'Rejected'
                          ? 'text-red-500'
                          : 'text-amber-500'
                      )}
                    >
                      {app.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-[#242424] text-[11px]">
                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <FileCheck2 className="h-3 w-3 text-[#FFD700]" />
                      <span>Admin: {app.checks.manualAdminReview}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                      <span>KYC: {app.checks.backgroundCheck}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <FileCheck2 className="h-3 w-3 text-[#FFD700]" />
                      <span>Audit: {app.checks.trackRecordVerification}</span>
                    </div>
                  </div>

                  {user?.role === 'admin' && app.status === 'Pending' && (
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => void handleAdminDecision(app.id, 'Rejected')}
                        className="rounded border border-red-500/40 px-2.5 py-1 text-[11px] text-red-500 hover:bg-red-500/10"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAdminDecision(app.id, 'Approved')}
                        className="rounded bg-[#FFD700] px-2.5 py-1 text-[11px] font-semibold text-[#090B0E]"
                      >
                        Approve Trader
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
