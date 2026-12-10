'use client';

import { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Download, MessageSquare, Pause, Play, Trash2, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useDataTable, type ExportColumn } from '@/hooks/useDataTable';
import { formatCurrency, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface CopyTraderRow {
  id: string;
  name: string;
  email: string;
  initials: string;
  accountSize: number;
  riskPercent: number;
  maxTradesPerDay: number;
  totalPnl: number;
  performancePercent: number;
  activeSince: string;
  status: 'Active' | 'Paused';
}

const INITIAL_COPIERS: CopyTraderRow[] = [
  {
    id: 'CPY-01',
    name: 'Elena Rostova',
    email: 'elena.r@aurumcapital.io',
    initials: 'ER',
    accountSize: 100_000,
    riskPercent: 1.0,
    maxTradesPerDay: 4,
    totalPnl: 6_420.5,
    performancePercent: 6.42,
    activeSince: '2026-09-14',
    status: 'Active',
  },
  {
    id: 'CPY-02',
    name: 'Devon Brooks',
    email: 'd.brooks@propdesk.co',
    initials: 'DB',
    accountSize: 50_000,
    riskPercent: 1.25,
    maxTradesPerDay: 5,
    totalPnl: 2_890.0,
    performancePercent: 5.78,
    activeSince: '2026-10-03',
    status: 'Active',
  },
  {
    id: 'CPY-03',
    name: 'Kenji Takahashi',
    email: 'kenji@tokyo-fx.jp',
    initials: 'KT',
    accountSize: 200_000,
    riskPercent: 0.75,
    maxTradesPerDay: 3,
    totalPnl: 9_140.25,
    performancePercent: 4.57,
    activeSince: '2026-08-22',
    status: 'Active',
  },
  {
    id: 'CPY-04',
    name: 'Sofia Lindqvist',
    email: 'sofia@nordicbullion.se',
    initials: 'SL',
    accountSize: 25_000,
    riskPercent: 1.5,
    maxTradesPerDay: 3,
    totalPnl: -310.4,
    performancePercent: -1.24,
    activeSince: '2026-11-18',
    status: 'Paused',
  },
];

export function CopyTradersTable() {
  const [copiers, setCopiers] = useState<CopyTraderRow[]>(INITIAL_COPIERS);
  const [messagingCopier, setMessagingCopier] = useState<CopyTraderRow | null>(
    null
  );
  const [messageText, setMessageText] = useState('');
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const table = useDataTable<CopyTraderRow>({
    data: copiers,
    initialSortKey: 'totalPnl',
    initialSortDirection: 'desc',
    searchPredicate: (row, q) =>
      row.name.toLowerCase().includes(q) ||
      row.email.toLowerCase().includes(q) ||
      row.id.toLowerCase().includes(q),
  });

  const aggregate = useMemo(() => {
    const totalCopiers = copiers.length;
    const totalAum = copiers.reduce((s, c) => s + c.accountSize, 0);
    const avgPerformance =
      totalCopiers > 0
        ? copiers.reduce((s, c) => s + c.performancePercent, 0) / totalCopiers
        : 0;
    return { totalCopiers, totalAum, avgPerformance };
  }, [copiers]);

  const exportColumns: ExportColumn<CopyTraderRow>[] = [
    { header: 'Copier ID', accessor: (r) => r.id },
    { header: 'Name', accessor: (r) => r.name },
    { header: 'Email', accessor: (r) => r.email },
    { header: 'Account Size ($)', accessor: (r) => r.accountSize },
    { header: 'Risk %', accessor: (r) => r.riskPercent },
    { header: 'Max Daily Trades', accessor: (r) => r.maxTradesPerDay },
    { header: 'Total P&L ($)', accessor: (r) => r.totalPnl.toFixed(2) },
    { header: 'Active Since', accessor: (r) => r.activeSince },
    { header: 'Status', accessor: (r) => r.status },
  ];

  const toggleStatus = (id: string) => {
    setCopiers((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: c.status === 'Active' ? 'Paused' : 'Active' }
          : c
      )
    );
  };

  const removeCopier = (id: string) => {
    setCopiers((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSendMessage = () => {
    if (!messagingCopier || !messageText.trim()) return;
    setSentNotice(`Direct note sent to ${messagingCopier.name}.`);
    setMessageText('');
    setMessagingCopier(null);
    setTimeout(() => setSentNotice(null), 2500);
  };

  return (
    <>
      <Card
        noPadding
        title="Connected Copy Traders"
        subtitle="Manage followers mirroring your XAUUSD desk executions"
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => table.export('csv', 'copy-traders', exportColumns)}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export CSV
          </Button>
        }
      >
        {/* Aggregate Stats Header */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-6 py-4 border-b border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#141414] text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Total Copiers
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {aggregate.totalCopiers}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Total Copied AUM
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
              {formatCurrency(aggregate.totalAum)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Average Performance
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatPercent(aggregate.avgPerformance)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b border-slate-200 dark:border-[#2a2a2a]">
          <div className="w-60">
            <Input
              aria-label="Search copy traders"
              placeholder="Search name or email..."
              value={table.searchQuery}
              onChange={(e) => table.setSearchQuery(e.target.value)}
              className="py-1.5 text-xs"
            />
          </div>
          {sentNotice && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {sentNotice}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          {table.paginatedRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No copy traders found.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#2a2a2a] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6">User</th>
                  <th className="py-2.5 px-3 text-right">Account Size</th>
                  <th className="py-2.5 px-3">Copy Settings</th>
                  <th className="py-2.5 px-3 text-right">Total P&amp;L</th>
                  <th className="py-2.5 px-3 text-right">Active Since</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#242424] text-xs">
                {table.paginatedRows.map((copier) => (
                  <tr
                    key={copier.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFD700]/15 font-mono text-xs font-semibold text-[#D97706] dark:text-[#FFD700]">
                          {copier.initials}
                        </span>
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {copier.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {copier.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(copier.accountSize)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {copier.riskPercent}% risk · {copier.maxTradesPerDay}/day
                    </td>
                    <td
                      className={cn(
                        'py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap',
                        copier.totalPnl >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      )}
                    >
                      {formatCurrency(copier.totalPnl, true)} (
                      {formatPercent(copier.performancePercent)})
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {copier.activeSince}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={cn(
                          'font-medium',
                          copier.status === 'Active'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-500'
                        )}
                      >
                        {copier.status}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleStatus(copier.id)}
                          aria-label={
                            copier.status === 'Active'
                              ? `Pause ${copier.name}`
                              : `Resume ${copier.name}`
                          }
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                        >
                          {copier.status === 'Active' ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMessagingCopier(copier)}
                          aria-label={`Message ${copier.name}`}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCopier(copier.id)}
                          aria-label={`Remove ${copier.name}`}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Message Copier Dialog */}
      <Dialog.Root
        open={messagingCopier !== null}
        onOpenChange={(open) => {
          if (!open) setMessagingCopier(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#1a1a1a] p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200 dark:border-[#2a2a2a]">
              <div>
                <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Message {messagingCopier?.name}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 dark:text-slate-400">
                  {messagingCopier?.email}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close dialog"
                  className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="mt-4">
              <Input
                label="Desk Update"
                placeholder="Share a risk sizing note or session update..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMessagingCopier(null)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSendMessage}>
                Send Message
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
