'use client';

import { Fragment, useMemo, useState } from 'react';
import { formatDistanceToNow, intervalToDuration } from 'date-fns';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart2,
  Coins,
  Download,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { FtmoProgress } from '@/components/widgets/FtmoProgress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EditPositionModal } from '@/components/modals/EditPositionModal';
import { PlaceOrderModal } from '@/components/modals/PlaceOrderModal';
import { useDataTable, type ExportColumn } from '@/hooks/useDataTable';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculatePositionPnl,
  calculateRequiredMargin,
  formatCurrency,
  formatLots,
  formatPercent,
  formatPrice,
} from '@/lib/format';
import type { Position } from '@/types/trading';
import { cn } from '@/lib/utils';

interface EnrichedPosition extends Position {
  netPnl: number;
  pnlPercent: number;
  leverage: number;
  durationLabel: string;
}

function formatDuration(openedAtIso: string): string {
  try {
    const d = intervalToDuration({
      start: new Date(openedAtIso),
      end: new Date(),
    });
    if (d.days && d.days > 0) return `${d.days}d ${d.hours ?? 0}h`;
    if (d.hours && d.hours > 0) return `${d.hours}h ${d.minutes ?? 0}m`;
    return `${d.minutes ?? 0}m`;
  } catch {
    return '—';
  }
}

export function PositionsTable() {
  const positions = useTradingStore((s) => s.positions);
  const leverage = useTradingStore((s) => s.leverage);
  const closePosition = useTradingStore((s) => s.closePosition);
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingPos, setEditingPos] = useState<EnrichedPosition | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const rows: EnrichedPosition[] = useMemo(() => {
    return positions.map((pos) => {
      const gross = calculatePositionPnl(
        pos.side,
        pos.entryPrice,
        pos.currentPrice,
        pos.volumeLots
      );
      const netPnl = gross + pos.swap + pos.commission;
      const notional = pos.entryPrice * pos.volumeLots * 100;
      const pnlPercent = notional > 0 ? (netPnl / notional) * 100 : 0;
      return {
        ...pos,
        netPnl,
        pnlPercent,
        leverage,
        durationLabel: formatDuration(pos.openedAt),
      };
    });
  }, [positions, leverage]);

  const table = useDataTable<EnrichedPosition>({
    data: rows,
    initialSortKey: 'openedAt',
    initialSortDirection: 'desc',
    initialPageSize: 10,
    persistKey: 'pos',
    searchPredicate: (row, query) =>
      row.id.toLowerCase().includes(query) ||
      row.symbol.toLowerCase().includes(query) ||
      row.side.toLowerCase().includes(query),
    filterPredicate: (row, filters) => {
      if (filters.side && filters.side !== 'ALL' && row.side !== filters.side) {
        return false;
      }
      if (
        filters.symbol &&
        filters.symbol !== 'ALL' &&
        row.symbol !== filters.symbol
      ) {
        return false;
      }
      if (filters.status && filters.status !== 'ALL') {
        if (filters.status === 'PROFIT' && row.netPnl < 0) return false;
        if (filters.status === 'LOSS' && row.netPnl >= 0) return false;
      }
      return true;
    },
    sortValueGetter: (row, key) => {
      if (key === 'openedAt') return new Date(row.openedAt).getTime();
      if (key === 'netPnl') return row.netPnl;
      if (key === 'pnlPercent') return row.pnlPercent;
      if (key === 'entryPrice') return row.entryPrice;
      return row.id;
    },
  });

  const exportColumns: ExportColumn<EnrichedPosition>[] = [
    { header: 'Position ID', accessor: (r) => r.id },
    { header: 'Symbol', accessor: (r) => r.symbol },
    { header: 'Side', accessor: (r) => r.side },
    { header: 'Entry Price', accessor: (r) => r.entryPrice.toFixed(2) },
    { header: 'Current Price', accessor: (r) => r.currentPrice.toFixed(2) },
    { header: 'Lots', accessor: (r) => r.volumeLots.toFixed(2) },
    { header: 'Leverage', accessor: (r) => `1:${r.leverage}` },
    { header: 'P&L ($)', accessor: (r) => r.netPnl.toFixed(2) },
    { header: 'P&L (%)', accessor: (r) => r.pnlPercent.toFixed(2) },
    { header: 'Stop Loss', accessor: (r) => r.stopLoss ?? '' },
    { header: 'Take Profit', accessor: (r) => r.takeProfit ?? '' },
    { header: 'Opened At', accessor: (r) => r.openedAt },
  ];

  const handleBulkClose = () => {
    table.selectedIds.forEach((id) => closePosition(id));
    table.clearSelection();
  };

  const openEditor = (pos: EnrichedPosition) => {
    setEditingPos(pos);
  };

  const sortIcon = (key: string) => {
    if (table.sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden="true" />;
    }
    return table.sortDirection === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
    );
  };

  return (
    <>
      <FtmoProgress />
      <Card
        noPadding
        title="Open Positions Ledger"
        subtitle="Sortable, filterable institutional exposure with bulk execution"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setOrderModalOpen(true)}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              New Order
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                table.export('csv', 'xauusd-positions', exportColumns)
              }
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                table.export('excel', 'xauusd-positions', exportColumns)
              }
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Excel
            </Button>
          </div>
        }
      >
        {/* Filter & Bulk Controls Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-200 dark:border-[#2a2a2a]">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-52">
              <Input
                aria-label="Search positions"
                placeholder="Search ID, symbol, side..."
                value={table.searchQuery}
                onChange={(e) => table.setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
                className="py-1.5 text-xs"
              />
            </div>

            <select
              aria-label="Filter by symbol"
              value={table.filters.symbol ?? 'ALL'}
              onChange={(e) => table.filter('symbol', e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">All Symbols</option>
              <option value="XAUUSD">XAUUSD</option>
            </select>

            <select
              aria-label="Filter by side"
              value={table.filters.side ?? 'ALL'}
              onChange={(e) => table.filter('side', e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">All Sides</option>
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>

            <select
              aria-label="Filter by P&L status"
              value={table.filters.status ?? 'ALL'}
              onChange={(e) => table.filter('status', e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">All Statuses</option>
              <option value="PROFIT">In Profit</option>
              <option value="LOSS">In Drawdown</option>
            </select>
          </div>

          {table.selectedIds.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD700]">
                {table.selectedIds.length} selected
              </span>
              <Button variant="danger" size="sm" onClick={handleBulkClose}>
                Close Selected
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => table.clearSelection()}
              >
                Clear
              </Button>
            </div>
          )}
        </div>

        {/* Table Body */}
        {table.paginatedRows.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No open positions match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-6 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible positions"
                      checked={table.allVisibleSelected}
                      onChange={() => table.selectAll()}
                      className="rounded border-slate-400 accent-[#FFD700]"
                    />
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => table.sort('id')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      ID {sortIcon('id')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Symbol</th>
                  <th className="py-2.5 px-3">Side</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => table.sort('entryPrice')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Entry {sortIcon('entryPrice')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">Current</th>
                  <th className="py-2.5 px-3 text-right">Lots</th>
                  <th className="py-2.5 px-3 text-right">Lev.</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => table.sort('netPnl')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      P&amp;L $ {sortIcon('netPnl')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => table.sort('pnlPercent')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      P&amp;L % {sortIcon('pnlPercent')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">SL / TP</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => table.sort('openedAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Opened {sortIcon('openedAt')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">Duration</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#242424] text-xs">
                {table.paginatedRows.map((pos) => {
                  const isWin = pos.netPnl >= 0;
                  const isSelected = table.selectedIds.includes(pos.id);
                  const isExpanded = expandedId === pos.id;
                  const marginReq = calculateRequiredMargin(
                    pos.entryPrice,
                    pos.volumeLots,
                    pos.leverage
                  );

                  return (
                    <Fragment key={pos.id}>
                      <tr
                        onClick={() =>
                          setExpandedId(isExpanded ? null : pos.id)
                        }
                        className={cn(
                          'cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]',
                          isSelected && 'bg-[#FFD700]/6'
                        )}
                      >
                        <td
                          className="py-3 pl-6 pr-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select position ${pos.id}`}
                            checked={isSelected}
                            onChange={() => table.select(pos.id)}
                            className="rounded border-slate-400 accent-[#FFD700]"
                          />
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {pos.id}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                            <Coins
                              className="h-3.5 w-3.5 text-[#FFD700]"
                              aria-hidden="true"
                            />
                            {pos.symbol}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={cn(
                              'font-semibold',
                              pos.side === 'BUY'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            )}
                          >
                            {pos.side}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          ${formatPrice(pos.entryPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          ${formatPrice(pos.currentPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {formatLots(pos.volumeLots)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          1:{pos.leverage}
                        </td>
                        <td
                          className={cn(
                            'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                            isWin
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          )}
                        >
                          {formatCurrency(pos.netPnl, true)}
                        </td>
                        <td
                          className={cn(
                            'py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap',
                            isWin
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          )}
                        >
                          {formatPercent(pos.pnlPercent)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {pos.stopLoss ? formatPrice(pos.stopLoss) : '—'} /{' '}
                          {pos.takeProfit ? formatPrice(pos.takeProfit) : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDistanceToNow(new Date(pos.openedAt), {
                            addSuffix: true,
                          })}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {pos.durationLabel}
                        </td>
                        <td
                          className="py-3 pl-3 pr-6 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setActiveRoute('terminal')}
                              aria-label={`View chart for ${pos.id}`}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                            >
                              <BarChart2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditor(pos)}
                              aria-label={`Edit SL/TP for ${pos.id}`}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => closePosition(pos.id)}
                              aria-label={`Close position ${pos.id}`}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50 dark:bg-[#121212]">
                          <td colSpan={14} className="px-6 py-4">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
                              <div>
                                <div className="font-sans text-slate-500 dark:text-slate-400">
                                  Required Margin
                                </div>
                                <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                                  {formatCurrency(marginReq)}
                                </div>
                              </div>
                              <div>
                                <div className="font-sans text-slate-500 dark:text-slate-400">
                                  Commission
                                </div>
                                <div className="mt-0.5 text-slate-700 dark:text-slate-300">
                                  {formatCurrency(pos.commission)}
                                </div>
                              </div>
                              <div>
                                <div className="font-sans text-slate-500 dark:text-slate-400">
                                  Overnight Swap
                                </div>
                                <div className="mt-0.5 text-slate-700 dark:text-slate-300">
                                  {formatCurrency(pos.swap)}
                                </div>
                              </div>
                              <div>
                                <div className="font-sans text-slate-500 dark:text-slate-400">
                                  Contract Exposure
                                </div>
                                <div className="mt-0.5 text-slate-900 dark:text-slate-100">
                                  {(pos.volumeLots * 100).toFixed(0)} troy oz
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-t border-slate-200 dark:border-[#2a2a2a] text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span>Rows per page</span>
            <select
              aria-label="Rows per page"
              value={table.limit}
              onChange={(e) => table.paginate(1, Number(e.target.value))}
              className="rounded-md border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#121212] px-2 py-1 font-mono text-xs text-slate-900 dark:text-slate-100"
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span>
              Page {table.page} of {table.totalPages} ({table.totalCount} total)
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={table.page <= 1}
                onClick={() => table.paginate(table.page - 1)}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={table.page >= table.totalPages}
                onClick={() => table.paginate(table.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <EditPositionModal
        position={editingPos}
        onOpenChange={(open) => {
          if (!open) setEditingPos(null);
        }}
      />

      <PlaceOrderModal
        open={orderModalOpen}
        onOpenChange={setOrderModalOpen}
      />
    </>
  );
}
