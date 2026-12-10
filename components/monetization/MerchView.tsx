'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Package,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  StripeProductCheckoutModal,
  type ProductCheckoutTarget,
} from '@/components/monetization/StripeProductCheckoutModal';
import type {
  MerchProduct,
  MonetizationOrderRecord,
} from '@/lib/monetizationCatalog';
import { cn } from '@/lib/utils';

interface CatalogResponse {
  merch: MerchProduct[];
  orders: MonetizationOrderRecord[];
  integrations?: {
    printfulConfigured?: boolean;
    printifyConfigured?: boolean;
  };
}

export function MerchView() {
  const [merch, setMerch] = useState<MerchProduct[]>([]);
  const [orders, setOrders] = useState<MonetizationOrderRecord[]>([]);
  const [integrations, setIntegrations] = useState<
    CatalogResponse['integrations']
  >();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSize, setSelectedSize] = useState<Record<string, string>>({});
  const [selectedColor, setSelectedColor] = useState<Record<string, string>>({});
  const [checkoutTarget, setCheckoutTarget] =
    useState<ProductCheckoutTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/monetization/catalog');
      if (res.ok) {
        const json = (await res.json()) as CatalogResponse;
        setMerch(json.merch);
        setOrders(json.orders);
        setIntegrations(json.integrations);
      }
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const categories = [
    'All',
    'Hoodies',
    'T-Shirts',
    'Trading Journals',
    'Mugs',
    'Stickers',
  ];

  const filtered =
    selectedCategory === 'All'
      ? merch
      : merch.filter((m) => m.category === selectedCategory);

  const merchOrders = orders.filter((o) => o.category === 'merch');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2430] pb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#B45309] dark:text-[#FFD700]">
            Sergiu Murgescu: The Prop Firm Nightmare | 96% Funding Rate
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Official Trading Merch &amp; Limited Drops
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Print-on-demand apparel, desk mugs, stickers, and numbered trading journals fulfilled via Printful &amp; Printify.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
          <span className="rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-1.5">
            Printful {integrations?.printfulConfigured ? 'Connected' : 'Ready'}
          </span>
          <span className="rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-1.5">
            Printify {integrations?.printifyConfigured ? 'Connected' : 'Ready'}
          </span>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
              selectedCategory === cat
                ? 'border-[#FFD700] bg-[#FFD700] text-[#090B0E] font-semibold'
                : 'border-slate-200 dark:border-[#242934] text-slate-600 dark:text-slate-300 hover:border-[#FFD700]/50'
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const size = selectedSize[item.id] ?? item.sizes[0] ?? 'Standard';
          const color = selectedColor[item.id] ?? item.colors[0] ?? 'Black';
          const soldOut =
            item.limitedEdition &&
            typeof item.remainingStock === 'number' &&
            item.remainingStock <= 0;

          return (
            <Card
              key={item.id}
              title={item.name}
              subtitle={`${item.category} · ${item.podProvider.toUpperCase()} POD`}
              action={
                <span className="font-mono text-lg font-bold tabular-nums text-[#D4AF37]">
                  ${item.priceUsd}
                </span>
              }
            >
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-[#242934] bg-[#0C1016] px-4 py-5 text-center">
                  <div className="w-full space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-[#FFD700]">
                      96% Funding Rate Collection
                    </div>
                    <div className="text-sm font-bold text-white">
                      {item.category}
                    </div>
                    <div className="text-[11px] text-slate-400">{color}</div>
                  </div>
                </div>

                <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>

                {item.limitedEdition && (
                  <div className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-600 dark:text-amber-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Flame className="h-3.5 w-3.5" />
                      Limited Edition Drop
                    </span>
                    <span className="tabular-nums">
                      {item.remainingStock ?? 0} / {item.totalEditionSize ?? 100}{' '}
                      left
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Size / Spec
                    </label>
                    <select
                      value={size}
                      onChange={(e) =>
                        setSelectedSize((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs"
                    >
                      {item.sizes.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Finish
                    </label>
                    <select
                      value={color}
                      onChange={(e) =>
                        setSelectedColor((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-[#242934] bg-white dark:bg-[#131822] px-2.5 py-1.5 text-xs"
                    >
                      {item.colors.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  disabled={soldOut}
                  className="w-full"
                  leftIcon={<ShoppingBag className="h-3.5 w-3.5" />}
                  onClick={() =>
                    setCheckoutTarget({
                      category: 'merch',
                      itemId: item.id,
                      itemName: item.name,
                      priceUsd: item.priceUsd,
                      subtitle: `${size} · ${color} · Fulfilled via ${item.podProvider}`,
                      variantLabel: `${size} / ${color}`,
                    })
                  }
                >
                  {soldOut ? 'Drop Sold Out' : `Order Now · $${item.priceUsd}`}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {merchOrders.length > 0 && (
        <Card
          title="Your Print-on-Demand Orders"
          subtitle="Live Printful / Printify fulfillment tracking"
        >
          <div className="space-y-2 text-xs">
            {merchOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242934] px-3 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-[#D4AF37]" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {ord.itemName}{' '}
                      {ord.variantLabel ? `(${ord.variantLabel})` : ''}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      POD ID: {ord.podFulfillmentId} ·{' '}
                      {ord.podProvider?.toUpperCase()}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-emerald-500">
                  <Sparkles className="h-3 w-3" />
                  Paid ${ord.amountUsd.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <StripeProductCheckoutModal
        target={checkoutTarget}
        onClose={() => setCheckoutTarget(null)}
        onPurchased={(result) => {
          const cat = result.catalog as CatalogResponse;
          if (cat?.merch) setMerch(cat.merch);
          if (cat?.orders) setOrders(cat.orders);
          setNotice(
            `POD Order ${result.order.podFulfillmentId} dispatched via ${result.order.podProvider?.toUpperCase()} for ${result.order.itemName}.`
          );
        }}
      />
    </div>
  );
}
