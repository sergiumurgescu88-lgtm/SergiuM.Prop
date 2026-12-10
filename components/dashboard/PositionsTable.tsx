'use client';

import { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { Search, X } from 'lucide-react';
import { format } from 'date-fns';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculatePositionPnl,
  formatCurrency,
  formatLots,
  formatPrice,
} from '@/lib/format';
import { cn } from '@/lib/utils';

type TableTab = 'positions' | 'pending' | 'history';

export function PositionsTable() {
  const [activeTab, setActiveTab] = useState<TableTab>('positions');
  const [sideFilter, setSideFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const positions = useTradingStore((s) => s.positions);
  const pendingOrders = useTradingStore((s) => s.pendingOrders);
  const tradeHistory = useTradingStore((s) => s.tradeHistory);
  const closePosition = useTradingStore((s) => s.closePosition);
  const cancelPendingOrder = useTradingStore((s) => s.cancelPendingOrder);

  const filteredPositions = useMemo(
    () =>
      positions.filter((pos) => {
        const matchesSide = sideFilter === 'ALL' || pos.side === sideFilter;
        const matchesQuery =
          !searchQuery ||
          pos.id.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSide && matchesQuery;
      }),
    [positions, sideFilter, searchQuery]
  );

  const filteredPending = useMemo(
    () =>
      pendingOrders.filter((ord) => {
        const matchesSide = sideFilter === 'ALL' || ord.side === sideFilter;
        const matchesQuery =
          !searchQuery ||
          ord.id.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSide && matchesQuery;
      }),
    [pendingOrders, sideFilter, searchQuery]
  );

  const filteredHistory = useMemo(
    () =>
      tradeHistory.filter((item) => {
        const matchesSide = sideFilter === 'ALL' || item.side === sideFilter;
        const matchesQuery =
          !searchQuery ||
          item.id.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSide && matchesQuery;
      }),
    [tradeHistory, sideFilter, searchQuery]
  );

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
      <Tabs.Root
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as TableTab)}
      >
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430]">
          <Tabs.List className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#0B0E12] p-1 border border-slate-200 dark:border-[#1E2430] self-start">
            <Tabs.Trigger
              value="positions"
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                activeTab === 'positions'
                  ? 'bg-white dark:bg-[#191E28] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              Open Positions ({positions.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="pending"
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                activeTab === 'pending'
                  ? 'bg-white dark:bg-[#191E28] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              Pending ({pendingOrders.length})
            </Tabs.Trigger>
            <Tabs.Trigger
              value="history"
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                activeTab === 'history'
                  ? 'bg-white dark:bg-[#191E28] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              )}
            >
              History ({tradeHistory.length})
            </Tabs.Trigger>
          </Tabs.List>

          {/* Search & Side Filter */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter ID..."
                aria-label="Filter orders by ticket ID"
                className="w-32 sm:w-40 rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#FFD700] focus:outline-none"
              />
            </div>

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-[#1E2430] bg-slate-50 dark:bg-[#0B0E12] p-0.5 text-xs">
              {(['ALL', 'BUY', 'SELL'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSideFilter(s)}
                  className={cn(
                    'px-2.5 py-1 rounded-md font-medium transition-colors',
                    sideFilter === s
                      ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  )}
                >
                  {s === 'ALL' ? 'All' : s === 'BUY' ? 'Long' : 'Short'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Open Positions Tab */}
        <Tabs.Content value="positions" className="overflow-x-auto">
          {filteredPositions.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No open XAUUSD positions match the current filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2430] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Ticket</th>
                  <th className="py-2.5 px-3">Side</th>
                  <th className="py-2.5 px-3 text-right">Lots</th>
                  <th className="py-2.5 px-3 text-right">Entry</th>
                  <th className="py-2.5 px-3 text-right">Mark</th>
                  <th className="py-2.5 px-3 text-right">SL / TP</th>
                  <th className="py-2.5 px-3 text-right">Net P&amp;L</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1A202B] text-xs">
                {filteredPositions.map((pos) => {
                  const gross = calculatePositionPnl(
                    pos.side,
                    pos.entryPrice,
                    pos.currentPrice,
                    pos.volumeLots
                  );
                  const netPnl = gross + pos.swap + pos.commission;
                  const isWin = netPnl >= 0;

                  return (
                    <tr
                      key={pos.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#141820] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div>{pos.id}</div>
                        <div className="text-[10px] text-slate-400">
                          {format(new Date(pos.openedAt), 'MMM dd, HH:mm')} UTC
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={cn(
                            'font-medium',
                            pos.side === 'BUY'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          )}
                        >
                          {pos.side === 'BUY' ? 'Long' : 'Short'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatLots(pos.volumeLots)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatPrice(pos.entryPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPrice(pos.currentPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {pos.stopLoss ? formatPrice(pos.stopLoss) : '—'} /{' '}
                        {pos.takeProfit ? formatPrice(pos.takeProfit) : '—'}
                      </td>
                      <td
                        className={cn(
                          'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                          isWin
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        )}
                      >
                        {formatCurrency(netPnl, true)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => closePosition(pos.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#242B38] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <X className="h-3 w-3" />
                          Close
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Tabs.Content>

        {/* Pending Orders Tab */}
        <Tabs.Content value="pending" className="overflow-x-auto">
          {filteredPending.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No pending limit or stop orders.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2430] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Order ID</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Side</th>
                  <th className="py-2.5 px-3 text-right">Lots</th>
                  <th className="py-2.5 px-3 text-right">Trigger</th>
                  <th className="py-2.5 px-3 text-right">SL / TP</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1A202B] text-xs">
                {filteredPending.map((ord) => (
                  <tr
                    key={ord.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#141820] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {ord.id}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {ord.type}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={cn(
                          'font-medium',
                          ord.side === 'BUY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        )}
                      >
                        {ord.side === 'BUY' ? 'Long' : 'Short'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatLots(ord.volumeLots)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                      {formatPrice(ord.triggerPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {ord.stopLoss ? formatPrice(ord.stopLoss) : '—'} /{' '}
                      {ord.takeProfit ? formatPrice(ord.takeProfit) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => cancelPendingOrder(ord.id)}
                        className="rounded-md border border-slate-200 dark:border-[#242B38] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      >
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Tabs.Content>

        {/* Trade History Tab */}
        <Tabs.Content value="history" className="overflow-x-auto">
          {filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No closed trades recorded yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2430] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Ticket</th>
                  <th className="py-2.5 px-3">Side</th>
                  <th className="py-2.5 px-3 text-right">Lots</th>
                  <th className="py-2.5 px-3 text-right">Entry</th>
                  <th className="py-2.5 px-3 text-right">Exit</th>
                  <th className="py-2.5 px-3 text-right">Closed</th>
                  <th className="py-2.5 px-4 text-right">Realized P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1A202B] text-xs">
                {filteredHistory.map((item) => {
                  const realized = item.realizedPnl ?? 0;
                  const isWin = realized >= 0;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#141820] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {item.id}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={cn(
                            'font-medium',
                            item.side === 'BUY'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          )}
                        >
                          {item.side === 'BUY' ? 'Long' : 'Short'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatLots(item.volumeLots)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatPrice(item.entryPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPrice(item.currentPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.closedAt
                          ? format(new Date(item.closedAt), 'MMM dd, HH:mm')
                          : '—'}
                      </td>
                      <td
                        className={cn(
                          'py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                          isWin
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        )}
                      >
                        {formatCurrency(realized, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </section>
  );
}
