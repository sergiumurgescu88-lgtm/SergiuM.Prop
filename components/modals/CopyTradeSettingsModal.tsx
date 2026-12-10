'use client';

import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  FormCheckbox,
  FormInput,
  FormSlider,
  FormSwitch,
} from '@/components/forms';
import { useAccountSummary } from '@/hooks/useAccountSummary';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatCurrency, formatLots, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

const copyTradeSchema = z.object({
  autoCopy: z.boolean(),
  riskPerTrade: z
    .number({ error: 'Enter a risk percentage' })
    .min(0.1, 'Minimum risk is 0.1%')
    .max(2.0, 'Maximum FTMO copy risk is 2.0%'),
  maxDailyTrades: z
    .number({ error: 'Enter max daily trades' })
    .int('Must be a whole number')
    .min(1, 'Minimum 1 trade per day')
    .max(20, 'Maximum 20 trades per day'),
  preferredSymbols: z
    .array(z.string())
    .min(1, 'Select at least one symbol to mirror'),
  maxPositionSize: z
    .number({ error: 'Enter max lot size' })
    .min(0.01, 'Minimum lot size is 0.01')
    .max(25, 'Maximum lot size is 25.00'),
  pauseDuringNews: z.boolean(),
  reverseSignals: z.boolean(),
});

export type CopyTradeSettingsValues = z.infer<typeof copyTradeSchema>;

const STORAGE_KEY = 'aurumdesk_copy_trade_settings';

const DEFAULT_SETTINGS: CopyTradeSettingsValues = {
  autoCopy: true,
  riskPerTrade: 1.0,
  maxDailyTrades: 4,
  preferredSymbols: ['XAUUSD', 'XAGUSD'],
  maxPositionSize: 2.5,
  pauseDuringNews: true,
  reverseSignals: false,
};

export interface CopyTradeSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (values: CopyTradeSettingsValues) => void;
}

export function CopyTradeSettingsModal({
  open,
  onOpenChange,
  onSaved,
}: CopyTradeSettingsModalProps) {
  const [savedConfirm, setSavedConfirm] = useState(false);
  const account = useAccountSummary();
  const quote = useTradingStore((s) => s.quote);

  const { control, handleSubmit, reset } = useForm<CopyTradeSettingsValues>({
    resolver: zodResolver(copyTradeSchema),
    defaultValues: DEFAULT_SETTINGS,
    mode: 'onChange',
  });

  useEffect(() => {
    if (!open) {
      setSavedConfirm(false);
      return;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CopyTradeSettingsValues>;
        reset({ ...DEFAULT_SETTINGS, ...parsed });
      }
    } catch {
      // Ignore malformed stored settings
    }
  }, [open, reset]);

  const values = useWatch({ control });
  const riskPerTrade = values.riskPerTrade ?? 1.0;
  const maxPositionSize = values.maxPositionSize ?? 2.5;
  const reverseSignals = values.reverseSignals ?? false;
  const autoCopy = values.autoCopy ?? true;

  // Live example calculation on a sample XAUUSD BUY signal with $15.00 (150 pip) SL
  const sampleStopDistanceUsd = 15.0;
  const riskUsd = Number(((account.balance * riskPerTrade) / 100).toFixed(2));
  const rawLots = riskUsd / (sampleStopDistanceUsd * 100);
  const cappedLots = Math.max(0.01, Math.min(maxPositionSize, Number(rawLots.toFixed(2))));
  const previewSide = reverseSignals ? 'SELL' : 'BUY';

  const onSubmit = (formValues: CopyTradeSettingsValues) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(formValues));
    } catch {
      // Ignore storage error
    }

    useTradingStore.setState((state) => ({
      notifications: [
        {
          id: `copy-cfg-${Date.now()}`,
          title: 'Copy Trading Rules Updated',
          detail: `${formValues.autoCopy ? 'Auto-copy enabled' : 'Manual approval'} · ${formValues.riskPerTrade.toFixed(1)}% risk · Max ${formValues.maxDailyTrades}/day`,
          category: 'execution',
          timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
          read: false,
        },
        ...state.notifications,
      ],
    }));

    setSavedConfirm(true);
    onSaved?.(formValues);
    setTimeout(() => {
      setSavedConfirm(false);
      onOpenChange(false);
    }, 900);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Copy Trading Risk & Execution Settings"
      description="Configure automated signal mirroring, FTMO sizing caps, and news filters"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-xs">
            {savedConfirm && (
              <span className="inline-flex items-center gap-1.5 text-emerald-500 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Copy rules saved
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSubmit(onSubmit)()}
            >
              Save Copy Settings
            </Button>
          </div>
        </div>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(onSubmit)();
        }}
        className="space-y-5"
      >
        <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-4">
          <FormSwitch
            name="autoCopy"
            control={control}
            label="Enable Auto-Copy Execution"
            helperText="Mirror qualifying signals automatically without manual confirmation"
          />
        </div>

        <FormSlider
          name="riskPerTrade"
          control={control}
          label="Risk Per Copied Trade"
          min={0.1}
          max={2.0}
          step={0.1}
          unit="%"
          helperText={`Risk budget per position: ${formatCurrency(riskUsd)} on ${formatCurrency(account.balance)} balance`}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            name="maxDailyTrades"
            control={control}
            label="Max Daily Copied Trades"
            type="number"
            min={1}
            max={20}
            step="1"
            helperText="Daily limit resets at 00:00 UTC"
          />
          <FormInput
            name="maxPositionSize"
            control={control}
            label="Max Position Size (Lots)"
            type="number"
            min={0.01}
            max={25}
            step="0.01"
            helperText="Hard lot cap per copied entry"
          />
        </div>

        <FormCheckbox
          name="preferredSymbols"
          control={control}
          label="Preferred Instruments"
          options={[
            { label: 'XAUUSD (Gold)', value: 'XAUUSD' },
            { label: 'XAGUSD (Silver)', value: 'XAGUSD' },
            { label: 'EURUSD (Euro)', value: 'EURUSD' },
            { label: 'GBPUSD (Cable)', value: 'GBPUSD' },
          ]}
          helperText="Only signals matching selected pairs will be copied"
        />

        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#2a2a2a]">
          <FormSwitch
            name="pauseDuringNews"
            control={control}
            label="Pause During High-Impact News"
            helperText="Suspend auto-execution 15 minutes before/after CPI, FOMC, and NFP releases"
          />
          <FormSwitch
            name="reverseSignals"
            control={control}
            label="Reverse Signal Direction"
            helperText="Invert incoming BUY/SELL setups for contrarian desk testing"
          />
        </div>

        {/* Live Example Trade Preview */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Example Trade Preview (Sample BUY Signal · $15.00 SL)
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {autoCopy ? 'Auto-Route' : 'Manual Queue'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums pt-1">
            <div>
              <div className="font-sans text-[10px] text-slate-500">Executed Side</div>
              <div
                className={cn(
                  'font-semibold mt-0.5',
                  previewSide === 'BUY' ? 'text-emerald-500' : 'text-red-500'
                )}
              >
                {previewSide} XAUUSD
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">Computed Size</div>
              <div className="font-semibold mt-0.5 text-[#D97706] dark:text-[#FFD700]">
                {formatLots(cappedLots)} lots
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">Dollar Risk</div>
              <div className="font-semibold mt-0.5 text-slate-900 dark:text-slate-100">
                {formatCurrency(cappedLots * sampleStopDistanceUsd * 100)}
              </div>
            </div>
            <div>
              <div className="font-sans text-[10px] text-slate-500">Est. Fill</div>
              <div className="font-semibold mt-0.5 text-slate-900 dark:text-slate-100">
                ${formatPrice(previewSide === 'BUY' ? quote.ask : quote.bid)}
              </div>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
