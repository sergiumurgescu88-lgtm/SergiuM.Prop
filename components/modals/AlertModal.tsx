'use client';

import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bell, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  FormCheckbox,
  FormDatePicker,
  FormInput,
  FormSelect,
} from '@/components/forms';
import { useTradingStore } from '@/hooks/useTradingStore';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

const alertSchema = z.object({
  symbol: z.string().min(1, 'Select a symbol'),
  condition: z.enum(['Above', 'Below', 'Crosses']),
  targetPrice: z
    .number({ error: 'Enter a valid target price' })
    .positive('Price must be positive'),
  channels: z
    .array(z.string())
    .min(1, 'Select at least one notification channel'),
  expiration: z.enum(['1h', '24h', '7d', '30d', 'Custom']),
  customExpiryDate: z.string().optional(),
});

type AlertFormValues = z.infer<typeof alertSchema>;

export interface PriceAlertItem {
  id: string;
  symbol: string;
  condition: 'Above' | 'Below' | 'Crosses';
  targetPrice: number;
  channels: string[];
  expiration: '1h' | '24h' | '7d' | '30d' | 'Custom';
  customExpiryDate?: string;
  status: 'Active' | 'Triggered' | 'Expired';
  createdAt: string;
}

const INITIAL_ALERTS: PriceAlertItem[] = [
  {
    id: 'ALT-108',
    symbol: 'XAUUSD',
    condition: 'Above',
    targetPrice: 3720.0,
    channels: ['Push', 'Telegram'],
    expiration: '7d',
    status: 'Active',
    createdAt: '2026-12-10 09:40 UTC',
  },
  {
    id: 'ALT-105',
    symbol: 'XAUUSD',
    condition: 'Below',
    targetPrice: 3685.0,
    channels: ['Email', 'Push'],
    expiration: '24h',
    status: 'Active',
    createdAt: '2026-12-10 06:15 UTC',
  },
  {
    id: 'ALT-099',
    symbol: 'XAUUSD',
    condition: 'Crosses',
    targetPrice: 3700.5,
    channels: ['Push'],
    expiration: '24h',
    status: 'Triggered',
    createdAt: '2026-12-09 18:20 UTC',
  },
  {
    id: 'ALT-091',
    symbol: 'XAGUSD',
    condition: 'Above',
    targetPrice: 32.15,
    channels: ['Email'],
    expiration: '1h',
    status: 'Expired',
    createdAt: '2026-12-08 12:00 UTC',
  },
];

export interface AlertModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSymbol?: string;
  initialPrice?: number;
}

export function AlertModal({
  open,
  onOpenChange,
  initialSymbol,
  initialPrice,
}: AlertModalProps) {
  const quote = useTradingStore((s) => s.quote);
  const [alerts, setAlerts] = useState<PriceAlertItem[]>(INITIAL_ALERTS);
  const [editingId, setEditingId] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<AlertFormValues>({
    resolver: zodResolver(alertSchema),
    defaultValues: {
      symbol: initialSymbol ?? 'XAUUSD',
      condition: 'Above',
      targetPrice: initialPrice ?? Number((quote.mid + 10).toFixed(2)),
      channels: ['Push', 'Email'],
      expiration: '24h',
      customExpiryDate: '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    if (open && !editingId) {
      reset({
        symbol: initialSymbol ?? 'XAUUSD',
        condition: 'Above',
        targetPrice: initialPrice ?? Number((quote.mid + 10).toFixed(2)),
        channels: ['Push', 'Email'],
        expiration: '24h',
        customExpiryDate: '',
      });
    }
  }, [open, editingId, initialSymbol, initialPrice, quote.mid, reset]);

  const expirationValue = useWatch({ control, name: 'expiration' });

  const onSubmit = (values: AlertFormValues) => {
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    if (editingId) {
      setAlerts((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                symbol: values.symbol,
                condition: values.condition,
                targetPrice: values.targetPrice,
                channels: values.channels,
                expiration: values.expiration,
                customExpiryDate: values.customExpiryDate,
                status: 'Active',
              }
            : item
        )
      );
      setEditingId(null);
    } else {
      const created: PriceAlertItem = {
        id: `ALT-${Math.floor(110 + Math.random() * 880)}`,
        symbol: values.symbol,
        condition: values.condition,
        targetPrice: values.targetPrice,
        channels: values.channels,
        expiration: values.expiration,
        customExpiryDate: values.customExpiryDate,
        status: 'Active',
        createdAt: stamp,
      };
      setAlerts((prev) => [created, ...prev]);

      useTradingStore.setState((state) => ({
        notifications: [
          {
            id: `notif-alert-${Date.now()}`,
            title: `Price Alert Armed (${values.symbol})`,
            detail: `Notify via ${values.channels.join(', ')} when ${values.condition.toLowerCase()} $${formatPrice(values.targetPrice)}`,
            category: 'price-alert',
            timestamp: new Date().toISOString().slice(11, 16) + ' UTC',
            read: false,
          },
          ...state.notifications,
        ],
      }));
    }

    reset({
      symbol: 'XAUUSD',
      condition: 'Above',
      targetPrice: Number((quote.mid + 10).toFixed(2)),
      channels: ['Push', 'Email'],
      expiration: '24h',
      customExpiryDate: '',
    });
  };

  const handleEdit = (item: PriceAlertItem) => {
    setEditingId(item.id);
    reset({
      symbol: item.symbol,
      condition: item.condition,
      targetPrice: item.targetPrice,
      channels: item.channels,
      expiration: item.expiration,
      customExpiryDate: item.customExpiryDate ?? '',
    });
  };

  const handleDelete = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) setEditingId(null);
        onOpenChange(next);
      }}
      size="lg"
      title="Price Alerts & Delivery Channels"
      description={`Spot XAUUSD Mid: $${formatPrice(quote.mid)} · Create, modify, or manage threshold triggers`}
      footer={
        <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Create / Edit Alert Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(onSubmit)();
          }}
          className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#121212] p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5 text-[#FFD700]" />
              {editingId ? `Editing Alert ${editingId}` : 'Create New Price Alert'}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormSelect
              name="symbol"
              control={control}
              label="Symbol"
              searchable={false}
              options={[
                { label: 'XAUUSD', value: 'XAUUSD' },
                { label: 'XAGUSD', value: 'XAGUSD' },
                { label: 'EURUSD', value: 'EURUSD' },
                { label: 'GBPUSD', value: 'GBPUSD' },
              ]}
            />
            <FormSelect
              name="condition"
              control={control}
              label="Condition"
              searchable={false}
              options={[
                { label: 'Above', value: 'Above' },
                { label: 'Below', value: 'Below' },
                { label: 'Crosses', value: 'Crosses' },
              ]}
            />
            <FormInput
              name="targetPrice"
              control={control}
              label="Trigger Price ($)"
              type="number"
              step="0.01"
            />
          </div>

          <FormCheckbox
            name="channels"
            control={control}
            label="Notification Channels"
            options={[
              { label: 'Email', value: 'Email' },
              { label: 'Push', value: 'Push' },
              { label: 'Telegram', value: 'Telegram' },
              { label: 'SMS', value: 'SMS' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <FormSelect
              name="expiration"
              control={control}
              label="Expiration"
              searchable={false}
              options={[
                { label: '1 Hour', value: '1h' },
                { label: '24 Hours', value: '24h' },
                { label: '7 Days', value: '7d' },
                { label: '30 Days', value: '30d' },
                { label: 'Custom Date', value: 'Custom' },
              ]}
            />

            {expirationValue === 'Custom' ? (
              <FormDatePicker
                name="customExpiryDate"
                control={control}
                label="Custom Expiry Date"
              />
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="md"
                leftIcon={<Plus className="h-4 w-4" />}
              >
                {editingId ? 'Save Alert Changes' : 'Create Price Alert'}
              </Button>
            )}
          </div>

          {expirationValue === 'Custom' && (
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
              >
                {editingId ? 'Save Alert Changes' : 'Create Price Alert'}
              </Button>
            </div>
          )}
        </form>

        {/* Active / Triggered / Expired Alerts List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Configured Alerts ({alerts.length})
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {alerts.filter((a) => a.status === 'Active').length} Active
            </span>
          </div>

          {alerts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] py-8 text-center text-xs text-slate-500">
              No price alerts configured. Create an alert above.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#242424] rounded-xl border border-slate-200 dark:border-[#2a2a2a] overflow-hidden">
              {alerts.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#141414] px-4 py-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="font-sans font-semibold text-slate-900 dark:text-slate-100">
                        {item.symbol}
                      </span>
                      <span className="text-slate-500">{item.condition}</span>
                      <span className="font-semibold text-[#D97706] dark:text-[#FFD700]">
                        ${formatPrice(item.targetPrice)}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={cn(
                          'font-sans font-medium',
                          item.status === 'Active'
                            ? 'text-emerald-500'
                            : item.status === 'Triggered'
                            ? 'text-[#D97706] dark:text-[#FFD700]'
                            : 'text-slate-400'
                        )}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.channels.join(', ')} · Exp:{' '}
                      {item.expiration === 'Custom' && item.customExpiryDate
                        ? item.customExpiryDate
                        : item.expiration}{' '}
                      · {item.createdAt}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      aria-label={`Edit alert ${item.id}`}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-[#FFD700]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete alert ${item.id}`}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-[#2a2a2a] text-slate-500 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
