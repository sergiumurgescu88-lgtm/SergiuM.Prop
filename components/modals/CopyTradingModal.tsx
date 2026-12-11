'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import {
  calculateFollowerLotSize,
  type CopyRelationshipRecord,
  type CopySettingsConfig,
  type CopyTraderTier,
  type MasterTraderProfile,
  type PreFundedAccount,
} from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

export interface CopyTradingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trader: MasterTraderProfile | null;
  accounts: PreFundedAccount[];
  initialTier?: CopyTraderTier;
  editingRelationship?: CopyRelationshipRecord | null;
  onCompleted?: () => void;
}

const DEFAULT_SETTINGS: CopySettingsConfig = {
  riskPerTradePct: 1.0,
  maxDailyTrades: 5,
  maxPositionLots: 2.5,
  reverseSignals: false,
  pauseDuringNews: true,
};

export function CopyTradingModal({
  open,
  onOpenChange,
  trader,
  accounts,
  initialTier = 'pro',
  editingRelationship = null,
  onCompleted,
}: CopyTradingModalProps) {
  const { token } = useAuth();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [tier, setTier] = useState<CopyTraderTier>(initialTier);
  const [settings, setSettings] = useState<CopySettingsConfig>(DEFAULT_SETTINGS);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError(null);
      setSuccessMsg(null);
      return;
    }
    if (editingRelationship) {
      setAccountId(editingRelationship.accountId);
      setTier(editingRelationship.tier);
      setSettings(editingRelationship.settings);
      setAcceptedTerms(true);
    } else {
      setAccountId(accounts[0]?.id ?? '');
      setTier(initialTier);
      setSettings(DEFAULT_SETTINGS);
      setAcceptedTerms(false);
    }
  }, [open, editingRelationship, accounts, initialTier]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? accounts[0],
    [accounts, accountId]
  );

  const selectedPlan = useMemo(
    () =>
      trader?.plans.find((p) => p.tier === tier) ?? trader?.plans[1] ?? null,
    [trader, tier]
  );

  const preview = useMemo(() => {
    const balance = selectedAccount?.balanceUsd ?? 50_000;
    return calculateFollowerLotSize({
      accountBalanceUsd: balance,
      riskPerTradePct: settings.riskPerTradePct,
      stopDistanceUsd: 12.0,
      maxPositionLots: settings.maxPositionLots,
    });
  }, [selectedAccount, settings]);

  if (!trader) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!editingRelationship && !acceptedTerms) {
      setError('Please accept the copy trading risk disclosure and terms.');
      return;
    }

    setSubmitting(true);
    try {
      const url = editingRelationship
        ? '/api/copy-trading/settings'
        : '/api/copy-trading/start';

      const payload = editingRelationship
        ? {
            relationshipId: editingRelationship.id,
            settings,
          }
        : {
            masterTraderId: trader.id,
            accountId: selectedAccount?.id ?? 'acct-ftmo-100k',
            tier,
            acceptedTerms: true,
            settings,
          };

      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Unable to save copy trading rule.');
      }

      setSuccessMsg(
        editingRelationship
          ? `Updated copy sizing for ${trader.name}.`
          : `Now copying ${trader.name} on ${selectedAccount?.label ?? 'account'}.`
      );
      onCompleted?.();
      setTimeout(() => {
        onOpenChange(false);
      }, 700);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to start copy trading.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const previewSide = settings.reverseSignals ? 'SELL' : 'BUY';

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={
        editingRelationship
          ? `Copy Settings · ${trader.name}`
          : `Copy ${trader.name} (${trader.username})`
      }
      description="Pre-funded account routing with real-time WebSocket risk sizing"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-xs">
            {successMsg ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-500 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {successMsg}
              </span>
            ) : (
              <span className="font-mono text-slate-500 dark:text-slate-400">
                Est. Subscription: ${selectedPlan?.monthlyPrice ?? 0}/mo
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={submitting}
              onClick={(e) => void handleSubmit(e)}
            >
              {editingRelationship ? 'Save Settings' : 'Start Copying'}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {/* Account Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Account to Copy From
            </label>
            <select
              disabled={Boolean(editingRelationship)}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {accounts.map((acct) => (
                <option key={acct.id} value={acct.id}>
                  {acct.label} · Free ${acct.freeMarginUsd.toLocaleString()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Mirroring Tier
            </label>
            <select
              disabled={Boolean(editingRelationship)}
              value={tier}
              onChange={(e) => setTier(e.target.value as CopyTraderTier)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {trader.plans.map((p) => (
                <option key={p.tier} value={p.tier}>
                  {p.name} (${p.monthlyPrice}/mo · {p.latencyLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Risk Slider */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#121212] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-medium text-slate-900 dark:text-slate-100">
              Risk Per Trade (%)
            </label>
            <span className="font-mono font-semibold tabular-nums text-[#B45309] dark:text-[#FFD700]">
              {settings.riskPerTradePct.toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={2.0}
            step={0.1}
            value={settings.riskPerTradePct}
            onChange={(e) =>
              setSettings((s) => ({
                ...s,
                riskPerTradePct: Number(e.target.value),
              }))
            }
            className="w-full accent-[#FFD700]"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500">
            <span>0.1% Conservative</span>
            <span>1.0% Balanced</span>
            <span>2.0% Max FTMO</span>
          </div>
        </div>

        {/* Max Daily Trades & Max Position Size */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Max Daily Trades
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={settings.maxDailyTrades}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  maxDailyTrades: Math.max(1, Number(e.target.value)),
                }))
              }
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Max Position Size (Lots)
            </label>
            <input
              type="number"
              min={0.01}
              max={50}
              step={0.05}
              value={settings.maxPositionLots}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  maxPositionLots: Math.max(0.01, Number(e.target.value)),
                }))
              }
              className="w-full rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-3 border-t border-slate-200 dark:border-[#242424] pt-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-slate-900 dark:text-slate-100">
                Reverse Signals
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Invert master direction (BUY becomes SELL and vice versa)
              </div>
            </div>
            <Switch.Root
              checked={settings.reverseSignals}
              onCheckedChange={(val) =>
                setSettings((s) => ({ ...s, reverseSignals: val }))
              }
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors cursor-pointer shrink-0',
                settings.reverseSignals
                  ? 'bg-[#FFD700]'
                  : 'bg-slate-300 dark:bg-[#2a2a2a]'
              )}
            >
              <Switch.Thumb
                className={cn(
                  'block h-5 w-5 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                  settings.reverseSignals ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </Switch.Root>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-slate-900 dark:text-slate-100">
                Pause During News
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Skip signals during CPI, NFP, and FOMC volatility windows
              </div>
            </div>
            <Switch.Root
              checked={settings.pauseDuringNews}
              onCheckedChange={(val) =>
                setSettings((s) => ({ ...s, pauseDuringNews: val }))
              }
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors cursor-pointer shrink-0',
                settings.pauseDuringNews
                  ? 'bg-[#FFD700]'
                  : 'bg-slate-300 dark:bg-[#2a2a2a]'
              )}
            >
              <Switch.Thumb
                className={cn(
                  'block h-5 w-5 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                  settings.pauseDuringNews ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </Switch.Root>
          </div>
        </div>

        {/* Live Example Trade Preview */}
        <div className="rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#121212] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Example Trade Preview · XAUUSD ($12.00 Stop Distance)</span>
            <span className="font-mono">Pre-Funded Instant Fill</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums pt-1">
            <div>
              <div className="font-sans text-[10px] text-slate-500">Side</div>
              <div
                className={cn(
                  'font-semibold',
                  previewSide === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                )}
              >
                {previewSide}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">
                Follower Lots
              </div>
              <div className="font-semibold text-[#B45309] dark:text-[#FFD700]">
                {preview.lots.toFixed(2)} lots
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">
                Risk Budget
              </div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                ${preview.dollarRisk.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">
                Monthly Fee
              </div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                ${selectedPlan?.monthlyPrice ?? 0}/mo
              </div>
            </div>
          </div>
        </div>

        {!editingRelationship && (
          <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#FFD700]"
            />
            <span>
              I accept the Copy Trading Terms &amp; Conditions and authorize automated
              trade replication on {selectedAccount?.label ?? 'my account'}.
            </span>
          </label>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
