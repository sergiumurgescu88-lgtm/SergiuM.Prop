'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { BellPlus, Check, Copy, LineChart } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { FtmoProgress } from '@/components/widgets/FtmoProgress';
import { AlertModal } from '@/components/modals/AlertModal';
import { SignalDetailModal } from '@/components/modals/SignalDetailModal';
import { useDataTable } from '@/hooks/useDataTable';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export type SignalLifecycleStatus =
  | 'Pending'
  | 'Active'
  | 'Hit TP1'
  | 'Hit TP2'
  | 'Closed'
  | 'Expired';

export interface SignalTableRow {
  id: string;
  timestamp: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  confidence: number;
  status: SignalLifecycleStatus;
  resultPnl?: number;
}

const INITIAL_SIGNALS: SignalTableRow[] = [
  {
    id: 'SIG-2041',
    timestamp: '2026-12-10T11:15:00Z',
    symbol: 'XAUUSD',
    direction: 'BUY',
    entryPrice: 3702.0,
    stopLoss: 3687.0,
    takeProfit1: 3717.0,
    takeProfit2: 3732.0,
    takeProfit3: 3748.0,
    confidence: 88,
    status: 'Active',
  },
  {
    id: 'SIG-2038',
    timestamp: '2026-12-10T09:05:00Z',
    symbol: 'XAUUSD',
    direction: 'BUY',
    entryPrice: 3689.0,
    stopLoss: 3678.0,
    takeProfit1: 3701.0,
    takeProfit2: 3713.0,
    takeProfit3: 3727.0,
    confidence: 84,
    status: 'Hit TP1',
  },
  {
    id: 'SIG-2034',
    timestamp: '2026-12-09T16:20:00Z',
    symbol: 'XAUUSD',
    direction: 'BUY',
    entryPrice: 3668.4,
    stopLoss: 3658.0,
    takeProfit1: 3678.0,
    takeProfit2: 3686.0,
    takeProfit3: 3698.0,
    confidence: 91,
    status: 'Hit TP2',
    resultPnl: 1760.0,
  },
  {
    id: 'SIG-2030',
    timestamp: '2026-12-09T10:40:00Z',
    symbol: 'XAUUSD',
    direction: 'SELL',
    entryPrice: 3680.5,
    stopLoss: 3687.5,
    takeProfit1: 3672.0,
    takeProfit2: 3664.0,
    takeProfit3: 3654.0,
    confidence: 73,
    status: 'Closed',
    resultPnl: -350.0,
  },
  {
    id: 'SIG-2026',
    timestamp: '2026-12-08T14:10:00Z',
    symbol: 'XAGUSD',
    direction: 'BUY',
    entryPrice: 31.1,
    stopLoss: 30.65,
    takeProfit1: 31.6,
    takeProfit2: 32.1,
    takeProfit3: 32.8,
    confidence: 77,
    status: 'Pending',
  },
  {
    id: 'SIG-2021',
    timestamp: '2026-12-08T08:00:00Z',
    symbol: 'XAUUSD',
    direction: 'SELL',
    entryPrice: 3675.0,
    stopLoss: 3683.0,
    takeProfit1: 3665.0,
    takeProfit2: 3657.0,
    takeProfit3: 3646.0,
    confidence: 68,
    status: 'Expired',
  },
];

export function SignalsTable() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [alertedId, setAlertedId] = useState<string | null>(null);
  const [chartSignal, setChartSignal] = useState<SignalTableRow | null>(null);
  const [alertPrefill, setAlertPrefill] = useState<{ symbol: string; price: number } | null>(null);
  const [minConfidence, setMinConfidence] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState('');

  const addNotification = useTradingStore((s) => s.markAllNotificationsRead);

  const table = useDataTable<SignalTableRow>({
    data: INITIAL_SIGNALS,
    initialSortKey: 'timestamp',
    initialSortDirection: 'desc',
    filterPredicate: (row, filters) => {
      if (
        filters.symbol &&
        filters.symbol !== 'ALL' &&
        row.symbol !== filters.symbol
      ) {
        return false;
      }
      if (
        filters.status &&
        filters.status !== 'ALL' &&
        row.status !== filters.status
      ) {
        return false;
      }
      if (row.confidence < minConfidence) return false;
      if (
        dateFrom &&
        new Date(row.timestamp).getTime() < new Date(dateFrom).getTime()
      ) {
        return false;
      }
      return true;
    },
    sortValueGetter: (row, key) => {
      if (key === 'timestamp') return new Date(row.timestamp).getTime();
      return row.confidence;
    },
  });

  const perfStats = useMemo(() => {
    const rows = table.filteredRows;
    const tp1Hits = rows.filter(
      (r) => r.status === 'Hit TP1' || r.status === 'Hit TP2'
    ).length;
    const tp2Hits = rows.filter((r) => r.status === 'Hit TP2').length;
    const closedRows = rows.filter((r) => r.resultPnl !== undefined);
    const winningClosed = closedRows.filter((r) => (r.resultPnl ?? 0) > 0).length;

    const avgRR =
      rows.length > 0
        ? rows.reduce((sum, r) => {
            const risk = Math.max(0.01, Math.abs(r.entryPrice - r.stopLoss));
            const reward = Math.abs(r.takeProfit2 - r.entryPrice);
            return sum + reward / risk;
          }, 0) / rows.length
        : 0;

    return {
      total: rows.length,
      tp1Rate: rows.length > 0 ? Math.round((tp1Hits / rows.length) * 100) : 0,
      tp2Rate: rows.length > 0 ? Math.round((tp2Hits / rows.length) * 100) : 0,
      avgRR,
      winRate:
        closedRows.length > 0
          ? Math.round((winningClosed / closedRows.length) * 100)
          : 0,
    };
  }, [table.filteredRows]);

  const handleCopy = async (sig: SignalTableRow) => {
    const summary = `${sig.symbol} ${sig.direction} @ ${sig.entryPrice} | SL: ${sig.stopLoss} | TP1: ${sig.takeProfit1} | TP2: ${sig.takeProfit2} | TP3: ${sig.takeProfit3}`;
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      // Clipboard API fallback not required
    }
    setCopiedId(sig.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSetAlert = (sig: SignalTableRow) => {
    useTradingStore.setState((state) => ({
      notifications: [
        {
          id: `alert-${Date.now()}`,
          title: `Price Alert Armed (${sig.symbol})`,
          detail: `Alert set for ${sig.direction} entry $${formatPrice(sig.entryPrice)} (${sig.id})`,
          category: 'price-alert',
          timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
          read: false,
        },
        ...state.notifications,
      ],
    }));
    void addNotification;
    setAlertedId(sig.id);
    setTimeout(() => setAlertedId(null), 1800);
  };

  return (
    <>
      <FtmoProgress />
      <Card
        noPadding
        title="AI Signals Matrix"
        subtitle="Multi-target setups with hit-rate attribution and marker preview"
      >
        {/* Performance Metrics Header */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 py-4 border-b border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#141414] text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Total Signals
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {perfStats.total}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Hit Rate (TP1 / TP2)
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {perfStats.tp1Rate}% / {perfStats.tp2Rate}%
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Average R:R
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
              1 : {perfStats.avgRR.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Closed Win Rate
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {perfStats.winRate}%
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 px-6 py-3.5 border-b border-slate-200 dark:border-[#2a2a2a]">
          <select
            aria-label="Filter signals by symbol"
            value={table.filters.symbol ?? 'ALL'}
            onChange={(e) => table.filter('symbol', e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Symbols</option>
            <option value="XAUUSD">XAUUSD</option>
            <option value="XAGUSD">XAGUSD</option>
          </select>

          <select
            aria-label="Filter signals by status"
            value={table.filters.status ?? 'ALL'}
            onChange={(e) => table.filter('status', e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Active">Active</option>
            <option value="Hit TP1">Hit TP1</option>
            <option value="Hit TP2">Hit TP2</option>
            <option value="Closed">Closed</option>
            <option value="Expired">Expired</option>
          </select>

          <select
            aria-label="Filter signals by minimum confidence"
            value={minConfidence}
            onChange={(e) => setMinConfidence(Number(e.target.value))}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value={0}>Any Confidence</option>
            <option value={70}>Confidence ≥ 70%</option>
            <option value={80}>Confidence ≥ 80%</option>
            <option value={90}>Confidence ≥ 90%</option>
          </select>

          <input
            type="date"
            aria-label="Filter signals from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-200"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {table.paginatedRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No signals match your current filters.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6">Timestamp</th>
                  <th className="py-2.5 px-3">Symbol</th>
                  <th className="py-2.5 px-3">Direction</th>
                  <th className="py-2.5 px-3 text-right">Entry</th>
                  <th className="py-2.5 px-3 text-right">SL / TP1 / TP2 / TP3</th>
                  <th className="py-2.5 px-3 text-right">Confidence</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Result</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#242424] text-xs">
                {table.paginatedRows.map((sig) => (
                  <tr
                    key={sig.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 px-6 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {format(new Date(sig.timestamp), 'MMM dd, HH:mm')}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {sig.symbol}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={cn(
                          'font-semibold',
                          sig.direction === 'BUY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        )}
                      >
                        {sig.direction}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      ${formatPrice(sig.entryPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <span className="text-red-500">{formatPrice(sig.stopLoss)}</span>{' '}
                      / {formatPrice(sig.takeProfit1)} /{' '}
                      {formatPrice(sig.takeProfit2)} /{' '}
                      <span className="text-emerald-500">
                        {formatPrice(sig.takeProfit3)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                      {sig.confidence}%
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={cn(
                          'font-medium',
                          sig.status === 'Active' || sig.status === 'Hit TP2'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : sig.status === 'Hit TP1'
                            ? 'text-[#D97706] dark:text-[#FFD700]'
                            : 'text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {sig.status}
                      </span>
                    </td>
                    <td
                      className={cn(
                        'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                        sig.resultPnl === undefined
                          ? 'text-slate-400'
                          : sig.resultPnl >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      )}
                    >
                      {sig.resultPnl !== undefined
                        ? formatCurrency(sig.resultPnl, true)
                        : '—'}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(sig)}
                          aria-label={`Copy signal ${sig.id}`}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                        >
                          {copiedId === sig.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetAlert(sig)}
                          aria-label={`Set alert for ${sig.id}`}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                        >
                          {alertedId === sig.id ? (
                            <Check className="h-3.5 w-3.5 text-[#FFD700]" />
                          ) : (
                            <BellPlus className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartSignal(sig)}
                          aria-label={`View chart markers for ${sig.id}`}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                        >
                          <LineChart className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <SignalDetailModal
        signal={chartSignal}
        onOpenChange={(open) => {
          if (!open) setChartSignal(null);
        }}
        onOpenAlertModal={(symbol, price) => setAlertPrefill({ symbol, price })}
      />

      <AlertModal
        open={alertPrefill !== null}
        onOpenChange={(open) => {
          if (!open) setAlertPrefill(null);
        }}
        initialSymbol={alertPrefill?.symbol}
        initialPrice={alertPrefill?.price}
      />
    </>
  );
}
