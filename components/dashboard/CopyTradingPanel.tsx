'use client';

import { useState, type FormEvent } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { SlidersHorizontal } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { CopyTradeSettingsModal } from '@/components/modals/CopyTradeSettingsModal';
import { cn } from '@/lib/utils';

export function CopyTradingPanel() {
  const [autoCopy, setAutoCopy] = useState(true);
  const [riskPerTrade, setRiskPerTrade] = useState('1.00');
  const [maxDailyTrades, setMaxDailyTrades] = useState('4');
  const [symbolsInput, setSymbolsInput] = useState('XAUUSD, XAGUSD');
  const [saved, setSaved] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const parsedRisk = Number.parseFloat(riskPerTrade);
  const riskError =
    !Number.isFinite(parsedRisk) || parsedRisk <= 0 || parsedRisk > 5
      ? 'Enter a risk percentage between 0.10% and 5.00% for G4 Markets compliance.'
      : undefined;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (riskError) return;
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card
          className="lg:col-span-2"
          title="Automated Copy Trading Rules"
          subtitle="Mirror verified XAUUSD desk signals with G4 Markets daily drawdown guardrails"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAdvancedOpen(true)}
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
            >
              Advanced Settings
            </Button>
          }
        >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-[#2a2a2a]">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Enable Auto-Execution
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Automatically route qualifying setups above 75% confidence
              </div>
            </div>
            <Switch.Root
              checked={autoCopy}
              onCheckedChange={setAutoCopy}
              aria-label="Toggle automated copy trading"
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors cursor-pointer',
                autoCopy ? 'bg-[#FFD700]' : 'bg-slate-300 dark:bg-[#2a2a2a]'
              )}
            >
              <Switch.Thumb
                className={cn(
                  'block h-5 w-5 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                  autoCopy ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </Switch.Root>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Risk Per Trade (%)"
              type="number"
              step="0.1"
              value={riskPerTrade}
              onChange={(e) => setRiskPerTrade(e.target.value)}
              error={riskError}
              helperText="Recommended G4 risk: 0.50% – 1.50%"
            />
            <Input
              label="Max Daily Copied Trades"
              type="number"
              step="1"
              value={maxDailyTrades}
              onChange={(e) => setMaxDailyTrades(e.target.value)}
              helperText="Resets daily at 00:00 UTC"
            />
          </div>

          <Input
            label="Preferred Instruments"
            type="text"
            value={symbolsInput}
            onChange={(e) => setSymbolsInput(e.target.value)}
            helperText="Comma-separated symbols eligible for auto-mirroring"
          />

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {saved ? 'Copy trading rules updated.' : ''}
            </span>
            <Button type="submit" variant="primary" size="md">
              Save Copy Rules
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="G4 Markets Guardrail Status"
        subtitle="Real-time protection thresholds"
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#2a2a2a]">
            <span className="text-slate-500 dark:text-slate-400">Daily Loss Cap</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              5.00% ($5,000)
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#2a2a2a]">
            <span className="text-slate-500 dark:text-slate-400">Max Drawdown</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              10.00% ($10,000)
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-200 dark:border-[#2a2a2a]">
            <span className="text-slate-500 dark:text-slate-400">Account Leverage</span>
            <span className="font-mono tabular-nums font-semibold text-[#D97706] dark:text-[#FFD700]">
              1:30
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-500 dark:text-slate-400">Active Mode</span>
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              {autoCopy ? 'Auto-Mirror On' : 'Manual Approval'}
            </span>
          </div>
        </div>
      </Card>
    </div>

    <CopyTradeSettingsModal
      open={advancedOpen}
      onOpenChange={setAdvancedOpen}
      onSaved={(vals) => {
        setAutoCopy(vals.autoCopy);
        setRiskPerTrade(vals.riskPerTrade.toFixed(2));
        setMaxDailyTrades(String(vals.maxDailyTrades));
        setSymbolsInput(vals.preferredSymbols.join(', '));
      }}
    />
    </>
  );
}
