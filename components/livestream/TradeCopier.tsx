'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CopyCheck,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useTradingStore } from '@/hooks/useTradingStore';
import type {
  LivestreamStateSnapshot,
  StreamSharedTrade,
} from '@/lib/livestreamTypes';
import { cn } from '@/lib/utils';

interface CopyTradeModalProps {
  trade: StreamSharedTrade | null;
  onClose: () => void;
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
}

export function CopyTradeModal({
  trade,
  onClose,
  onStateUpdate,
  onNotice,
}: CopyTradeModalProps) {
  const placeOrder = useTradingStore((s) => s.placeOrder);
  const [lots, setLots] = useState<string>(
    trade ? trade.volumeLots.toFixed(2) : '0.50'
  );
  const [viewerHandle, setViewerHandle] = useState('Viewer Desk');
  const [executing, setExecuting] = useState(false);

  if (!trade) return null;

  const parsedLots = Math.max(0.01, Math.min(25, Number(lots) || trade.volumeLots));
  const riskReward =
    Math.abs(trade.entryPrice - trade.stopLoss) > 0
      ? Math.abs(trade.takeProfit - trade.entryPrice) /
        Math.abs(trade.entryPrice - trade.stopLoss)
      : 0;

  const handleConfirmCopy = async () => {
    setExecuting(true);
    try {
      placeOrder({
        side: trade.side,
        type: 'MARKET',
        volumeLots: parsedLots,
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
      });

      const res = await fetch('/api/livestream/trade-copier', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action: 'copy',
          tradeId: trade.id,
          viewer: viewerHandle.trim() || 'Viewer Desk',
          platform: 'desk',
        }),
      });
      if (res.ok) {
        onStateUpdate((await res.json()) as LivestreamStateSnapshot);
      }
      onNotice?.(
        'ok',
        `Copied ${trade.side} ${parsedLots.toFixed(2)} lots ${trade.symbol} into your active terminal.`
      );
      onClose();
    } catch {
      onNotice?.('err', 'Unable to execute copied stream trade.');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Copy Live Stream Trade Setup"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#0F141C] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold',
                  trade.side === 'BUY'
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-red-500/15 text-red-500'
                )}
              >
                {trade.side === 'BUY' ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {trade.side}
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Copy {trade.symbol} Setup
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Shared live by Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate · {trade.copiedCount} viewers copied
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close copy trade modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#191E29]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 dark:border-[#242934] bg-slate-50 dark:bg-[#131822] p-3 font-mono text-xs tabular-nums">
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Entry</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              ${trade.entryPrice.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Stop Loss</span>
            <span className="font-semibold text-red-500">
              ${trade.stopLoss.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase text-slate-400">Take Profit</span>
            <span className="font-semibold text-emerald-500">
              ${trade.takeProfit.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">
            Setup Rationale (1:{riskReward.toFixed(2)} R:R):{' '}
          </span>
          {trade.rationale}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Input
            label="Lot Size"
            type="number"
            step="0.01"
            min="0.01"
            max="25"
            value={lots}
            onChange={(e) => setLots(e.target.value)}
          />
          <Input
            label="Viewer Display Name"
            value={viewerHandle}
            onChange={(e) => setViewerHandle(e.target.value)}
          />
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Risk Disclosure:</strong> This is not financial advice. Trading leveraged XAUUSD carries substantial risk of loss; verify position sizing against your FTMO limits before executing.
          </span>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="button"
            loading={executing}
            onClick={handleConfirmCopy}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            Execute 1-Click Copy
          </Button>
        </div>
      </div>
    </div>
  );
}

interface TradeCopierProps {
  sharedTrades: StreamSharedTrade[];
  spotMid: number;
  onStateUpdate: (next: LivestreamStateSnapshot) => void;
  onOpenCopyModal: (trade: StreamSharedTrade) => void;
  onNotice?: (type: 'ok' | 'err', text: string) => void;
}

export function TradeCopier({
  sharedTrades,
  spotMid,
  onStateUpdate,
  onOpenCopyModal,
  onNotice,
}: TradeCopierProps) {
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [lots, setLots] = useState('1.00');
  const [entryPrice, setEntryPrice] = useState(spotMid.toFixed(2));
  const [stopLoss, setStopLoss] = useState((spotMid - 8).toFixed(2));
  const [takeProfit, setTakeProfit] = useState((spotMid + 20).toFixed(2));
  const [rationale, setRationale] = useState(
    'London/NY overlap liquidity sweep + FVG retest on M15'
  );
  const [publishing, setPublishing] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await fetch('/api/livestream/trade-copier', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PropPayoutsClient',
        },
        body: JSON.stringify({
          action: 'publish',
          symbol: 'XAUUSD',
          side,
          volumeLots: Number(lots) || 1,
          entryPrice: Number(entryPrice) || spotMid,
          stopLoss: Number(stopLoss) || spotMid - 8,
          takeProfit: Number(takeProfit) || spotMid + 20,
          rationale: rationale.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotice?.('err', data.error || 'Could not publish trade setup.');
        return;
      }
      onStateUpdate(data as LivestreamStateSnapshot);
      onNotice?.(
        'ok',
        'Trade setup broadcast to stream chat with 1-click Copy Trade button.'
      );
    } catch {
      onNotice?.('err', 'Network error publishing trade setup.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <Card
        className="xl:col-span-5"
        title="Broadcast Copyable Setup"
        subtitle="Publishes directly into livestream chat so viewers can copy in 1 click"
      >
        <form onSubmit={handlePublish} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSide('BUY');
                setEntryPrice(spotMid.toFixed(2));
                setStopLoss((spotMid - 8).toFixed(2));
                setTakeProfit((spotMid + 20).toFixed(2));
              }}
              className={cn(
                'rounded-lg border py-2 text-xs font-bold transition-colors',
                side === 'BUY'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                  : 'border-slate-200 dark:border-[#242934] text-slate-500'
              )}
            >
              BUY XAUUSD
            </button>
            <button
              type="button"
              onClick={() => {
                setSide('SELL');
                setEntryPrice(spotMid.toFixed(2));
                setStopLoss((spotMid + 8).toFixed(2));
                setTakeProfit((spotMid - 20).toFixed(2));
              }}
              className={cn(
                'rounded-lg border py-2 text-xs font-bold transition-colors',
                side === 'SELL'
                  ? 'border-red-500 bg-red-500/15 text-red-500'
                  : 'border-slate-200 dark:border-[#242934] text-slate-500'
              )}
            >
              SELL XAUUSD
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Reference Lots"
              type="number"
              step="0.01"
              value={lots}
              onChange={(e) => setLots(e.target.value)}
            />
            <Input
              label="Entry Price"
              type="number"
              step="0.01"
              value={entryPrice}
              onChange={(e) => setEntryPrice(e.target.value)}
            />
            <Input
              label="Stop Loss"
              type="number"
              step="0.01"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
            />
            <Input
              label="Take Profit"
              type="number"
              step="0.01"
              value={takeProfit}
              onChange={(e) => setTakeProfit(e.target.value)}
            />
          </div>

          <Input
            label="Desk Rationale"
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
          />

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Disclaimer shown automatically to viewers: &ldquo;This is not financial advice.&rdquo;
          </p>

          <Button
            type="submit"
            variant="primary"
            loading={publishing}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Post Setup to Chat
          </Button>
        </form>
      </Card>

      <Card
        className="xl:col-span-7"
        title="Live Stream Trade Copier Feed"
        subtitle="Track real-time viewer copies and mirror active desk calls"
      >
        <div className="space-y-3">
          {sharedTrades.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No shared stream setups yet. Post one to enable viewer 1-click copying.
            </p>
          ) : (
            sharedTrades.map((trade) => (
              <div
                key={trade.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-[#242934] p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        'font-mono font-bold',
                        trade.side === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                      )}
                    >
                      {trade.side} {trade.symbol}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {trade.volumeLots.toFixed(2)} lots
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#D4AF37]">
                      <Users className="h-3.5 w-3.5" />
                      {trade.copiedCount} copied
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                    <span>Entry ${trade.entryPrice.toFixed(2)}</span>
                    <span className="text-red-500">SL ${trade.stopLoss.toFixed(2)}</span>
                    <span className="text-emerald-500">TP ${trade.takeProfit.toFixed(2)}</span>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {trade.rationale}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenCopyModal(trade)}
                  leftIcon={<CopyCheck className="h-3.5 w-3.5" />}
                >
                  Copy Trade
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
