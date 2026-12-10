'use client';

import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  FormInput,
  FormRadio,
  FormSlider,
  FormSwitch,
} from '@/components/forms';
import { useTradingStore } from '@/hooks/useTradingStore';
import { calculatePositionPnl, formatCurrency, formatLots, formatPrice } from '@/lib/format';
import type { Position } from '@/types/trading';

const editPosSchema = z.object({
  mode: z.enum(['price', 'pips']),
  stopLossInput: z.number().min(0),
  takeProfitInput: z.number().min(0),
  trailingEnabled: z.boolean(),
  trailingUnit: z.enum(['pips', 'percent']),
  trailingDistance: z.number().min(0),
  partialClosePercent: z.number().min(0).max(100),
});

type EditPosValues = z.infer<typeof editPosSchema>;

export interface EditPositionModalProps {
  position: Position | null;
  onOpenChange: (open: boolean) => void;
}

export function EditPositionModal({
  position,
  onOpenChange,
}: EditPositionModalProps) {
  const updatePositionLevels = useTradingStore((s) => s.updatePositionLevels);
  const closePosition = useTradingStore((s) => s.closePosition);

  const { control, handleSubmit, reset } = useForm<EditPosValues>({
    resolver: zodResolver(editPosSchema),
    defaultValues: {
      mode: 'price',
      stopLossInput: position?.stopLoss ?? 0,
      takeProfitInput: position?.takeProfit ?? 0,
      trailingEnabled: false,
      trailingUnit: 'pips',
      trailingDistance: 50,
      partialClosePercent: 0,
    },
  });

  useEffect(() => {
    if (position) {
      reset({
        mode: 'price',
        stopLossInput: position.stopLoss ?? 0,
        takeProfitInput: position.takeProfit ?? 0,
        trailingEnabled: false,
        trailingUnit: 'pips',
        trailingDistance: 50,
        partialClosePercent: 0,
      });
    }
  }, [position, reset]);

  const values = useWatch({ control });
  if (!position) return null;

  const mode = values.mode ?? 'price';
  const slRaw = values.stopLossInput ?? 0;
  const tpRaw = values.takeProfitInput ?? 0;
  const closePct = values.partialClosePercent ?? 0;

  const newSl =
    slRaw <= 0
      ? undefined
      : mode === 'price'
      ? slRaw
      : Number(
          (
            position.currentPrice +
            (position.side === 'BUY' ? -slRaw * 0.1 : slRaw * 0.1)
          ).toFixed(2)
        );

  const newTp =
    tpRaw <= 0
      ? undefined
      : mode === 'price'
      ? tpRaw
      : Number(
          (
            position.currentPrice +
            (position.side === 'BUY' ? tpRaw * 0.1 : -tpRaw * 0.1)
          ).toFixed(2)
        );

  const riskDist = newSl ? Math.abs(position.entryPrice - newSl) : 0;
  const rewardDist = newTp ? Math.abs(newTp - position.entryPrice) : 0;
  const rrRatio = riskDist > 0 ? rewardDist / riskDist : 0;

  const remainingLots = Number(
    (position.volumeLots * (1 - closePct / 100)).toFixed(2)
  );
  const livePnl = calculatePositionPnl(
    position.side,
    position.entryPrice,
    position.currentPrice,
    position.volumeLots
  );
  const partialRealizedPreview = Number(((livePnl * closePct) / 100).toFixed(2));

  const minBar = Math.min(newSl ?? position.entryPrice - 15, position.currentPrice, position.entryPrice);
  const maxBar = Math.max(newTp ?? position.entryPrice + 15, position.currentPrice, position.entryPrice);
  const spanBar = Math.max(1, maxBar - minBar);
  const posPct = (val: number) => ((val - minBar) / spanBar) * 100;

  const onSubmit = (formValues: EditPosValues) => {
    if (formValues.partialClosePercent >= 100) {
      closePosition(position.id);
      onOpenChange(false);
      return;
    }

    updatePositionLevels(position.id, newSl, newTp);
    if (formValues.partialClosePercent > 0 && remainingLots > 0) {
      useTradingStore.setState((state) => ({
        positions: state.positions.map((p) =>
          p.id === position.id ? { ...p, volumeLots: remainingLots } : p
        ),
        accountBaseBalance: Number(
          (state.accountBaseBalance + partialRealizedPreview).toFixed(2)
        ),
      }));
    }
    onOpenChange(false);
  };

  return (
    <Modal
      open={Boolean(position)}
      onOpenChange={onOpenChange}
      size="lg"
      title={`Edit Position · ${position.id}`}
      description={`${position.symbol} ${position.side} ${formatLots(position.volumeLots)} lots @ $${formatPrice(position.entryPrice)}`}
      footer={
        <>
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
            Apply Position Changes
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(onSubmit)();
        }}
        className="space-y-5"
      >
        {/* Current SL / TP Summary */}
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-3 text-xs font-mono tabular-nums">
          <div>
            <div className="font-sans text-[11px] text-slate-500">Current Price</div>
            <div className="mt-0.5 font-semibold">${formatPrice(position.currentPrice)}</div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Current SL</div>
            <div className="mt-0.5 text-red-500">
              {position.stopLoss ? `$${formatPrice(position.stopLoss)}` : 'Unset'}
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Current TP</div>
            <div className="mt-0.5 text-emerald-500">
              {position.takeProfit ? `$${formatPrice(position.takeProfit)}` : 'Unset'}
            </div>
          </div>
        </div>

        <FormRadio
          name="mode"
          control={control}
          label="Level Input Format"
          options={[
            { label: 'Exact Price ($)', value: 'price' },
            { label: 'Distance (Pips)', value: 'pips' },
          ]}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormInput
            name="stopLossInput"
            control={control}
            label={`New Stop Loss (${mode})`}
            type="number"
            step={mode === 'pips' ? '1' : '0.01'}
          />
          <FormInput
            name="takeProfitInput"
            control={control}
            label={`New Take Profit (${mode})`}
            type="number"
            step={mode === 'pips' ? '1' : '0.01'}
          />
        </div>

        {/* Visual Marker Bar + Recalculated R:R */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-3.5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Recalculated Risk : Reward</span>
            <span className="font-mono font-semibold tabular-nums text-[#D97706] dark:text-[#FFD700]">
              1 : {rrRatio.toFixed(2)}
            </span>
          </div>
          <div className="relative h-5 flex items-center">
            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#2a2a2a]" />
            {newSl && (
              <div
                className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-red-500"
                style={{ left: `${posPct(newSl)}%` }}
              />
            )}
            <div
              className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-[#FFD700]"
              style={{ left: `${posPct(position.currentPrice)}%` }}
            />
            {newTp && (
              <div
                className="absolute h-3 w-3 -translate-x-1/2 rounded-full bg-emerald-500"
                style={{ left: `${posPct(newTp)}%` }}
              />
            )}
          </div>
        </div>

        {/* Trailing Stop Controls */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#2a2a2a]">
          <FormSwitch
            name="trailingEnabled"
            control={control}
            label="Enable Trailing Stop"
            helperText="Automatically advance stop loss as price moves favorably"
          />
          {values.trailingEnabled && (
            <div className="grid grid-cols-2 gap-3">
              <FormRadio
                name="trailingUnit"
                control={control}
                label="Trail Unit"
                options={[
                  { label: 'Pips', value: 'pips' },
                  { label: '%', value: 'percent' },
                ]}
              />
              <FormInput
                name="trailingDistance"
                control={control}
                label="Trailing Distance"
                type="number"
                step="0.5"
              />
            </div>
          )}
        </div>

        {/* Partial Close Slider */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#2a2a2a]">
          <FormSlider
            name="partialClosePercent"
            control={control}
            label="Partial Close Position"
            min={0}
            max={100}
            step={10}
            unit="%"
            helperText={
              closePct > 0
                ? `Closing ${closePct}% realizes ${formatCurrency(partialRealizedPreview, true)} · Remaining: ${formatLots(remainingLots)} lots`
                : 'Keep 0% to maintain full position size'
            }
          />
        </div>
      </form>
    </Modal>
  );
}
