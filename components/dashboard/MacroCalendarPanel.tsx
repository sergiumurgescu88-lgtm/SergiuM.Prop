'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useMacroEvents } from '@/hooks/useChartData';
import { useTradingStore } from '@/hooks/useTradingStore';
import { cn } from '@/lib/utils';

type ImpactFilter = 'All' | 'High' | 'Medium' | 'Low';

export function MacroCalendarPanel() {
  const [impactFilter, setImpactFilter] = useState<ImpactFilter>('All');
  const { data: events = [], isLoading } = useMacroEvents();
  const setActiveRoute = useTradingStore((s) => s.setActiveRoute);

  const filtered = events.filter(
    (ev) => impactFilter === 'All' || ev.impact === impactFilter
  );

  return (
    <section className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2430]">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            XAUUSD Macro Catalyst Schedule
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            USD yields, inflation releases, and central bank bullion events
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setActiveRoute('insights')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFD700]/50 bg-[#FFD700]/10 px-2.5 py-1.5 text-xs font-medium text-[#B45309] dark:text-[#FFD700] hover:bg-[#FFD700]/20 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI News Impact</span>
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#0B0E12] p-1 border border-slate-200 dark:border-[#1E2430]">
            {(['All', 'High', 'Medium', 'Low'] as ImpactFilter[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setImpactFilter(lvl)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                  impactFilter === lvl
                    ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading macro calendar…
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2430] text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-3">CCY</th>
                <th className="py-2.5 px-3">Event</th>
                <th className="py-2.5 px-3">Impact</th>
                <th className="py-2.5 px-3 text-right">Forecast</th>
                <th className="py-2.5 px-3 text-right">Previous</th>
                <th className="py-2.5 px-4 text-right">Gold Bias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1A202B] text-xs">
              {filtered.map((ev) => (
                <tr
                  key={ev.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#141820] transition-colors"
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {ev.time}
                  </td>
                  <td className="py-3 px-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                    {ev.currency}
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                    {ev.title}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={cn(
                        'font-medium',
                        ev.impact === 'High'
                          ? 'text-red-600 dark:text-red-400'
                          : ev.impact === 'Medium'
                          ? 'text-amber-600 dark:text-[#FFA500]'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {ev.impact}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {ev.forecast}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {ev.previous}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={cn(
                        'font-medium',
                        ev.goldBias === 'Bullish'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ev.goldBias === 'Bearish'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {ev.goldBias}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
