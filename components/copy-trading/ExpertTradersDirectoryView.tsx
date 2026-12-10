'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Copy,
  Layers,
  UserPlus,
} from 'lucide-react';
import { CopyTradingModal } from '@/components/modals/CopyTradingModal';
import { OptimizedImage } from '@/components/ui/OptimizedImage';
import { useAuth } from '@/contexts/AuthContext';
import type {
  CopyTradingStatsPayload,
  MasterTraderProfile,
  PreFundedAccount,
} from '@/lib/copyTradingTypes';
import { cn } from '@/lib/utils';

export interface ExpertTradersDirectoryViewProps {
  onViewProfile: (traderId: string) => void;
  onOpenMyCopyTrades: () => void;
  onOpenApplyTrader: () => void;
  onOpenTraderDashboard: () => void;
}

export function ExpertTradersDirectoryView({
  onViewProfile,
  onOpenMyCopyTrades,
  onOpenApplyTrader,
  onOpenTraderDashboard,
}: ExpertTradersDirectoryViewProps) {
  const { token } = useAuth();
  const [traders, setTraders] = useState<MasterTraderProfile[]>([]);
  const [accounts, setAccounts] = useState<PreFundedAccount[]>([]);
  const [activeTrader, setActiveTrader] = useState<MasterTraderProfile | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);

  const loadDirectory = useCallback(async () => {
    try {
      const res = await fetch('/api/copy-trading/stats', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) return;
      const data = (await res.json()) as CopyTradingStatsPayload;
      setTraders(data.traders);
      setAccounts(data.accounts);
    } catch {
      // Ignore transient load error
    }
  }, [token]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Verified Master Traders
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Mirror institutional XAUUSD strategists in real time over pre-funded WebSocket execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenMyCopyTrades}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>My Copy Trades</span>
          </button>
          <button
            type="button"
            onClick={onOpenApplyTrader}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#D97706] dark:text-[#FFD700]" />
            <span>Become a Trader</span>
          </button>
          <button
            type="button"
            onClick={onOpenTraderDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-2 text-xs font-semibold text-[#090B0E] whitespace-nowrap"
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Trader Desk</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {traders.map((t) => (
          <div
            key={t.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-5 space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <OptimizedImage
                  src={t.avatar}
                  alt={t.name}
                  width={48}
                  height={48}
                  sizes="48px"
                  className="h-12 w-12 rounded-xl object-cover border border-slate-200 dark:border-[#2a2a2a] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onViewProfile(t.id)}
                      className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#B45309] dark:hover:text-[#FFD700] truncate text-left"
                    >
                      {t.name}
                    </button>
                    {t.verified && (
                      <BadgeCheck className="h-4 w-4 text-[#D97706] dark:text-[#FFD700] shrink-0" />
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {t.username} · {t.location}
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                {t.bio}
              </p>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-[#1E2430] text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Win Rate
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {t.stats.winRatePct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Max DD
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {t.stats.maxDrawdownPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Total P&amp;L
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-emerald-500">
                    +${(t.stats.totalPnlUsd / 1000).toFixed(0)}k
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onViewProfile(t.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]/60 whitespace-nowrap"
              >
                <span>Profile</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTrader(t);
                  setModalOpen(true);
                }}
                className={cn(
                  'flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-3 py-2 text-xs font-semibold text-[#090B0E] whitespace-nowrap'
                )}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy (${t.plans[1]?.monthlyPrice ?? 49}/mo)</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <CopyTradingModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        trader={activeTrader}
        accounts={accounts}
        onCompleted={() => void loadDirectory()}
      />
    </div>
  );
}
