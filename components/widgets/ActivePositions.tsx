'use client';

import { Fragment, memo, useCallback, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Coins,
  Pencil,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useTradingStore } from '@/hooks/useTradingStore';
import {
  calculatePositionPnl,
  formatCurrency,
  formatLots,
  formatPercent,
  formatPrice,
} from '@/lib/format';
import type { Position } from '@/types/trading';
import { cn } from '@/lib/utils';

type SortKey = 'symbol' | 'side' | 'entryPrice' | 'currentPrice' | 'volumeLots' | 'pnl';

export const ActivePositions = memo(function ActivePositions() {
  const positions = useTradingStore((s) => s.positions);
  const closePosition = useTradingStore((s) => s.closePosition);
  const updatePositionLevels = useTradingStore((s) => s.updatePositionLevels);

  const [sortKey, setSortKey] = useState<SortKey>('pnl');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingPos, setEditingPos] = useState<Position | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');

  const enriched = useMemo(() => {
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
      return { ...pos, netPnl, pnlPercent };
    });
  }, [positions]);

  const sorted = useMemo(() => {
    return [...enriched].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'symbol') return a.symbol.localeCompare(b.symbol) * dir;
      if (sortKey === 'side') return a.side.localeCompare(b.side) * dir;
      if (sortKey === 'pnl') return (a.netPnl - b.netPnl) * dir;
      return (a[sortKey] - b[sortKey]) * dir;
    });
  }, [enriched, sortKey, sortDir]);

  const totalPnl = useMemo(
    () => enriched.reduce((sum, p) => sum + p.netPnl, 0),
    [enriched]
  );

  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortKey(key);
        setSortDir('desc');
      }
    },
    [sortKey]
  );

  const openEditor = useCallback((pos: Position) => {
    setEditingPos(pos);
    setEditSl(pos.stopLoss ? pos.stopLoss.toFixed(2) : '');
    setEditTp(pos.takeProfit ? pos.takeProfit.toFixed(2) : '');
  }, []);

  const handleSaveLevels = useCallback(() => {
    if (!editingPos) return;
    const parsedSl = Number.parseFloat(editSl);
    const parsedTp = Number.parseFloat(editTp);
    updatePositionLevels(
      editingPos.id,
      Number.isFinite(parsedSl) && parsedSl > 0 ? parsedSl : undefined,
      Number.isFinite(parsedTp) && parsedTp > 0 ? parsedTp : undefined
    );
    setEditingPos(null);
  }, [editingPos, editSl, editTp, updatePositionLevels]);

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#FFD700]" aria-hidden="true" />
    );
  };

  return (
    <>
      <Card
        noPadding
        title="Active Positions"
        subtitle="Click any row to inspect entry/exit marker levels"
        action={
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {positions.length} open
          </span>
        }
      >
        {sorted.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No active positions
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('symbol')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Symbol {renderSortIcon('symbol')}
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSort('side')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Side {renderSortIcon('side')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('entryPrice')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Entry {renderSortIcon('entryPrice')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('currentPrice')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Current {renderSortIcon('currentPrice')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('volumeLots')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Lots {renderSortIcon('volumeLots')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('pnl')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      P&amp;L {renderSortIcon('pnl')}
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">SL / TP</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#242424] text-xs">
                {sorted.map((pos) => {
                  const isWin = pos.netPnl >= 0;
                  const isExpanded = expandedId === pos.id;
                  const lowBound = pos.stopLoss ?? pos.entryPrice - 15;
                  const highBound = pos.takeProfit ?? pos.entryPrice + 25;
                  const minPrice = Math.min(lowBound, pos.entryPrice, pos.currentPrice);
                  const maxPrice = Math.max(highBound, pos.entryPrice, pos.currentPrice);
                  const range = Math.max(0.01, maxPrice - minPrice);
                  const entryPct = ((pos.entryPrice - minPrice) / range) * 100;
                  const currentPct = ((pos.currentPrice - minPrice) / range) * 100;

                  return (
                    <Fragment key={pos.id}>
                      <tr
                        onClick={() =>
                          setExpandedId(isExpanded ? null : pos.id)
                        }
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Coins
                              className="h-4 w-4 text-[#FFD700] shrink-0"
                              aria-hidden="true"
                            />
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {pos.symbol}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                {pos.id}
                              </div>
                            </div>
                          </div>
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
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatLots(pos.volumeLots)}
                        </td>
                        <td
                          className={cn(
                            'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                            isWin
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          )}
                        >
                          <div>{formatCurrency(pos.netPnl, true)}</div>
                          <div className="text-[10px] font-normal opacity-80">
                            {formatPercent(pos.pnlPercent)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {pos.stopLoss ? formatPrice(pos.stopLoss) : '—'} /{' '}
                          {pos.takeProfit ? formatPrice(pos.takeProfit) : '—'}
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditor(pos)}
                              aria-label={`Edit SL/TP for ${pos.id}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#2a2a2a] px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-[#FFD700]/60 hover:text-[#D97706] dark:hover:text-[#FFD700]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              SL/TP
                            </button>
                            <button
                              type="button"
                              onClick={() => closePosition(pos.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#2a2a2a] px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              Close
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Entry/Exit Price Marker Strip */}
                      {isExpanded && (
                        <tr className="bg-slate-50 dark:bg-[#121212]">
                          <td colSpan={8} className="px-6 py-4">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-slate-700 dark:text-slate-200">
                                  Position Marker Range ({pos.id})
                                </span>
                                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  Entry ${formatPrice(pos.entryPrice)} → Current $
                                  {formatPrice(pos.currentPrice)}
                                </span>
                              </div>

                              <div className="relative h-6 flex items-center">
                                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#2a2a2a]" />
                                <div
                                  className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-[#FFD700] border-2 border-[#090B0E]"
                                  style={{ left: `${entryPct}%` }}
                                  title={`Entry: $${formatPrice(pos.entryPrice)}`}
                                />
                                <div
                                  className={cn(
                                    'absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white dark:border-[#090B0E]',
                                    isWin ? 'bg-emerald-500' : 'bg-red-500'
                                  )}
                                  style={{ left: `${currentPct}%` }}
                                  title={`Current: $${formatPrice(pos.currentPrice)}`}
                                />
                              </div>

                              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                <span>
                                  SL: {pos.stopLoss ? `$${formatPrice(pos.stopLoss)}` : 'Unset'}
                                </span>
                                <span>
                                  Gold Dot: Entry · {isWin ? 'Green' : 'Red'} Dot: Current Mark
                                </span>
                                <span>
                                  TP: {pos.takeProfit ? `$${formatPrice(pos.takeProfit)}` : 'Unset'}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#141414] text-xs">
                  <td
                    colSpan={5}
                    className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Total Open Net P&amp;L
                  </td>
                  <td
                    className={cn(
                      'py-3 px-3 text-right font-mono font-bold tabular-nums',
                      totalPnl >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {formatCurrency(totalPnl, true)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Edit SL / TP Modal */}
      <Dialog.Root
        open={editingPos !== null}
        onOpenChange={(open) => {
          if (!open) setEditingPos(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-6 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Modify Protection Levels · {editingPos?.id}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Entry ${editingPos ? formatPrice(editingPos.entryPrice) : '—'} ·{' '}
              {editingPos?.side} {editingPos ? formatLots(editingPos.volumeLots) : ''}{' '}
              lots
            </Dialog.Description>

            <div className="mt-4 space-y-4">
              <Input
                label="Stop Loss (USD)"
                type="number"
                step="0.01"
                placeholder="Leave blank to remove"
                value={editSl}
                onChange={(e) => setEditSl(e.target.value)}
              />
              <Input
                label="Take Profit (USD)"
                type="number"
                step="0.01"
                placeholder="Leave blank to remove"
                value={editTp}
                onChange={(e) => setEditTp(e.target.value)}
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditingPos(null)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveLevels}>
                Update Levels
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
});
