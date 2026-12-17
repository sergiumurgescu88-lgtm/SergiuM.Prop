'use client';

import { memo, useEffect, useState } from 'react';
import { TrendingUp, Shield, Target, Calendar, BarChart3, Activity } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

interface FtmoStatus {
  phase: number;
  balance: number;
  equity: number;
  profitTarget: number;
  profitProgress: number;
  profitPercent: number;
  tradingDays: number;
  minTradingDays: number;
  dailyLossLimit: number;
  dailyLossUsed: number;
  maxLossLimit: number;
  maxLossUsed: number;
  lotSize: number;
  winRate: number;
  totalTrades: number;
  avgProfit: number;
  status: string;
}

export const FtmoProgress = memo(function FtmoProgress() {
  const [status, setStatus] = useState<FtmoStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const r = await fetch('/api/ftmo/status');
        const d = await r.json();
        if (d?.ok) setStatus(d.ftmo);
      } catch {}
      finally { setLoading(false); }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !status) {
    return (
      <Card title="FTMO 10k 2-Step Challenge">
        <div className="space-y-3 animate-pulse">
          <div className="h-16 rounded-lg bg-slate-200 dark:bg-[#242424]" />
          <div className="h-24 rounded-lg bg-slate-200 dark:bg-[#242424]" />
        </div>
      </Card>
    );
  }

  const profitPct = (status.profitProgress / status.profitTarget) * 100;
  const daysPct = (status.tradingDays / status.minTradingDays) * 100;
  const dailyLossPct = (status.dailyLossUsed / status.dailyLossLimit) * 100;

  return (
    <Card title="FTMO 10k 2-Step Challenge — Phase 1" className="bg-gradient-to-br from-emerald-950/40 to-slate-900/60 border-emerald-500/30">
      <div className="space-y-4">
        {/* Balance & Profit */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-400 mb-1">💰 Balance</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(status.balance)}</p>
            <p className="text-xs text-emerald-500">+{formatCurrency(status.profitProgress)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-1">🎯 Profit Target</p>
            <p className="text-lg font-semibold text-white">{formatCurrency(status.profitTarget)}</p>
            <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all" style={{ width: `${profitPct}%` }} />
            </div>
            <p className="text-xs text-emerald-400 mt-1">{profitPct.toFixed(1)}%</p>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-4 gap-3">
          <div className="bg-slate-800/50 rounded-lg p-3">
            <Calendar className="h-4 w-4 text-blue-400 mb-1" />
            <p className="text-xs text-slate-400">Trading Days</p>
            <p className="text-lg font-bold text-white">{status.tradingDays}/{status.minTradingDays}</p>
            <div className="mt-1 h-1 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500" style={{ width: `${daysPct}%` }} />
            </div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3">
            <Shield className="h-4 w-4 text-red-400 mb-1" />
            <p className="text-xs text-slate-400">Daily Loss</p>
            <p className="text-lg font-bold text-white">${status.dailyLossUsed}/${status.dailyLossLimit}</p>
            <div className="mt-1 h-1 bg-slate-700 rounded-full overflow-hidden">
              <div className="h-full bg-red-500" style={{ width: `${dailyLossPct}%` }} />
            </div>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3">
            <BarChart3 className="h-4 w-4 text-purple-400 mb-1" />
            <p className="text-xs text-slate-400">Win Rate</p>
            <p className="text-lg font-bold text-white">{status.winRate.toFixed(0)}%</p>
            <p className="text-xs text-slate-500">{status.totalTrades} trades</p>
          </div>
          <div className="bg-slate-800/50 rounded-lg p-3">
            <Activity className="h-4 w-4 text-yellow-400 mb-1" />
            <p className="text-xs text-slate-400">Lot Size</p>
            <p className="text-lg font-bold text-white">{status.lotSize}</p>
            <p className="text-xs text-slate-500">risc ~$45/trade</p>
          </div>
        </div>

        {/* Status */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-700/50">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs text-emerald-400 font-semibold">{status.status}</span>
          </div>
          <span className="text-xs text-slate-400">
            {status.minTradingDays - status.tradingDays} zile rămase · {formatCurrency(status.profitTarget - status.profitProgress)} până la target
          </span>
        </div>
      </div>
    </Card>
  );
});
