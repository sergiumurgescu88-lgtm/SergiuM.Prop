import crypto from 'node:crypto';
import { getStripeClient } from '@/lib/stripe';

export type CommissionModelType = 'performance' | 'subscription' | 'hybrid';

export interface AumFeeTier {
  id: string;
  label: string;
  minAumUsd: number;
  maxAumUsd: number | null;
  monthlyFeeUsd: number;
}

export const AUM_FEE_TIERS: AumFeeTier[] = [
  {
    id: 'starter-aum',
    label: 'Starter ($0 – $25k AUM)',
    minAumUsd: 0,
    maxAumUsd: 25_000,
    monthlyFeeUsd: 29,
  },
  {
    id: 'prop-aum',
    label: 'Prop Funded ($25k – $100k AUM)',
    minAumUsd: 25_001,
    maxAumUsd: 100_000,
    monthlyFeeUsd: 79,
  },
  {
    id: 'desk-aum',
    label: 'Institutional ($100k – $500k AUM)',
    minAumUsd: 100_001,
    maxAumUsd: 500_000,
    monthlyFeeUsd: 149,
  },
  {
    id: 'whale-aum',
    label: 'Prime Multi-Account ($500k+ AUM)',
    minAumUsd: 500_001,
    maxAumUsd: null,
    monthlyFeeUsd: 299,
  },
];

export interface HighWaterMarkAccount {
  id: string;
  followerName: string;
  model: CommissionModelType;
  allocatedAumUsd: number;
  currentEquityUsd: number;
  highWaterMarkUsd: number;
  performanceFeePct: number;
  lastSettledAt: string;
}

export interface CommissionSettlementRecord {
  id: string;
  accountId: string;
  followerName: string;
  model: CommissionModelType;
  periodLabel: string;
  allocatedAumUsd: number;
  endingEquityUsd: number;
  previousHwmUsd: number;
  newHwmUsd: number;
  profitAboveHwmUsd: number;
  baseFeeUsd: number;
  performanceFeeUsd: number;
  totalFeeUsd: number;
  stripeReference: string;
  status: 'settled' | 'pending';
  settledAt: string;
}

export interface CommissionDashboardState {
  accounts: HighWaterMarkAccount[];
  settlements: CommissionSettlementRecord[];
  tiers: AumFeeTier[];
  totalRevenueSettledUsd: number;
}

const g = globalThis as typeof globalThis & {
  __aurumCommissionByUser?: Map<string, CommissionDashboardState>;
};

const commissionStore = (g.__aurumCommissionByUser ??= new Map());

export function getAumFeeTier(aumUsd: number): AumFeeTier {
  const safeAum = Math.max(0, aumUsd);
  for (const tier of AUM_FEE_TIERS) {
    if (
      safeAum >= tier.minAumUsd &&
      (tier.maxAumUsd === null || safeAum <= tier.maxAumUsd)
    ) {
      return tier;
    }
  }
  return AUM_FEE_TIERS[AUM_FEE_TIERS.length - 1];
}

export function calculateCopyTradingFee(input: {
  model: CommissionModelType;
  allocatedAumUsd: number;
  currentEquityUsd: number;
  highWaterMarkUsd: number;
  performanceRatePct?: number;
}) {
  const tier = getAumFeeTier(input.allocatedAumUsd);
  const profitAboveHwmUsd = Math.max(
    0,
    Number((input.currentEquityUsd - input.highWaterMarkUsd).toFixed(2))
  );

  const perfRate =
    input.performanceRatePct ??
    (input.model === 'performance' ? 20 : input.model === 'hybrid' ? 12 : 0);

  const baseFeeUsd =
    input.model === 'subscription' || input.model === 'hybrid'
      ? tier.monthlyFeeUsd
      : 0;

  const performanceFeeUsd =
    input.model === 'performance' || input.model === 'hybrid'
      ? Number(((profitAboveHwmUsd * perfRate) / 100).toFixed(2))
      : 0;

  const totalFeeUsd = Number((baseFeeUsd + performanceFeeUsd).toFixed(2));
  const newHwmUsd = Math.max(input.highWaterMarkUsd, input.currentEquityUsd);

  return {
    tier,
    profitAboveHwmUsd,
    performanceRatePct: perfRate,
    baseFeeUsd,
    performanceFeeUsd,
    totalFeeUsd,
    newHwmUsd,
  };
}

function getOrSeedState(userId: string): CommissionDashboardState {
  const existing = commissionStore.get(userId);
  if (existing) return existing;

  const accounts: HighWaterMarkAccount[] = [
    {
      id: 'hwm-101',
      followerName: 'Alexandru D. · $200k FTMO',
      model: 'performance',
      allocatedAumUsd: 200_000,
      currentEquityUsd: 218_450,
      highWaterMarkUsd: 208_000,
      performanceFeePct: 20,
      lastSettledAt: '2026-11-30',
    },
    {
      id: 'hwm-102',
      followerName: 'Nordic Bullion Desk',
      model: 'hybrid',
      allocatedAumUsd: 350_000,
      currentEquityUsd: 374_200,
      highWaterMarkUsd: 360_000,
      performanceFeePct: 12,
      lastSettledAt: '2026-11-30',
    },
    {
      id: 'hwm-103',
      followerName: 'Liam Carter · Prop Pool',
      model: 'subscription',
      allocatedAumUsd: 75_000,
      currentEquityUsd: 78_900,
      highWaterMarkUsd: 79_500,
      performanceFeePct: 0,
      lastSettledAt: '2026-11-30',
    },
  ];

  const settlements: CommissionSettlementRecord[] = [
    {
      id: 'set-901',
      accountId: 'hwm-101',
      followerName: 'Alexandru D. · $200k FTMO',
      model: 'performance',
      periodLabel: '2026-11',
      allocatedAumUsd: 200_000,
      endingEquityUsd: 208_000,
      previousHwmUsd: 200_000,
      newHwmUsd: 208_000,
      profitAboveHwmUsd: 8_000,
      baseFeeUsd: 0,
      performanceFeeUsd: 1_600,
      totalFeeUsd: 1_600,
      stripeReference: 'pi_3Q9aX2AurumHwm901',
      status: 'settled',
      settledAt: '2026-11-30T23:55:00.000Z',
    },
    {
      id: 'set-902',
      accountId: 'hwm-102',
      followerName: 'Nordic Bullion Desk',
      model: 'hybrid',
      periodLabel: '2026-11',
      allocatedAumUsd: 350_000,
      endingEquityUsd: 360_000,
      previousHwmUsd: 350_000,
      newHwmUsd: 360_000,
      profitAboveHwmUsd: 10_000,
      baseFeeUsd: 149,
      performanceFeeUsd: 1_200,
      totalFeeUsd: 1_349,
      stripeReference: 'pi_3Q9aX2AurumHyb902',
      status: 'settled',
      settledAt: '2026-11-30T23:55:00.000Z',
    },
  ];

  const seeded: CommissionDashboardState = {
    accounts,
    settlements,
    tiers: AUM_FEE_TIERS,
    totalRevenueSettledUsd: settlements.reduce((s, r) => s + r.totalFeeUsd, 0),
  };

  commissionStore.set(userId, seeded);
  return seeded;
}

export function getCommissionDashboard(userId: string): CommissionDashboardState {
  return getOrSeedState(userId);
}

export async function settleMonthlyCommission(input: {
  userId: string;
  accountId: string;
  model?: CommissionModelType;
  endingEquityUsd?: number;
}): Promise<{
  settlement: CommissionSettlementRecord;
  dashboard: CommissionDashboardState;
}> {
  const state = getOrSeedState(input.userId);
  const acc = state.accounts.find((a) => a.id === input.accountId);
  if (!acc) {
    throw new Error('Copy trading commission account not found.');
  }

  const effectiveModel = input.model ?? acc.model;
  const effectiveEquity = input.endingEquityUsd ?? acc.currentEquityUsd;
  const calc = calculateCopyTradingFee({
    model: effectiveModel,
    allocatedAumUsd: acc.allocatedAumUsd,
    currentEquityUsd: effectiveEquity,
    highWaterMarkUsd: acc.highWaterMarkUsd,
    performanceRatePct:
      effectiveModel === 'performance' ? 20 : effectiveModel === 'hybrid' ? 12 : 0,
  });

  let stripeRef = `pi_sim_${crypto.randomBytes(6).toString('hex')}`;
  const stripe = getStripeClient();
  if (stripe && calc.totalFeeUsd > 0) {
    try {
      const pi = await stripe.paymentIntents.create({
        amount: Math.round(calc.totalFeeUsd * 100),
        currency: 'usd',
        description: `Sergiu Murgescu Copy Trading (${effectiveModel}) Monthly Settlement`,
        metadata: {
          accountId: acc.id,
          model: effectiveModel,
        },
      });
      stripeRef = pi.id;
    } catch {
      // Fallback safely when running with non-live test keys
    }
  }

  const nowIso = new Date().toISOString();
  const record: CommissionSettlementRecord = {
    id: `set-${Date.now()}`,
    accountId: acc.id,
    followerName: acc.followerName,
    model: effectiveModel,
    periodLabel: nowIso.slice(0, 7),
    allocatedAumUsd: acc.allocatedAumUsd,
    endingEquityUsd: effectiveEquity,
    previousHwmUsd: acc.highWaterMarkUsd,
    newHwmUsd: calc.newHwmUsd,
    profitAboveHwmUsd: calc.profitAboveHwmUsd,
    baseFeeUsd: calc.baseFeeUsd,
    performanceFeeUsd: calc.performanceFeeUsd,
    totalFeeUsd: calc.totalFeeUsd,
    stripeReference: stripeRef,
    status: 'settled',
    settledAt: nowIso,
  };

  acc.model = effectiveModel;
  acc.currentEquityUsd = effectiveEquity;
  acc.highWaterMarkUsd = calc.newHwmUsd;
  acc.lastSettledAt = nowIso.slice(0, 10);

  state.settlements.unshift(record);
  state.totalRevenueSettledUsd = Number(
    state.settlements.reduce((s, r) => s + r.totalFeeUsd, 0).toFixed(2)
  );

  return { settlement: record, dashboard: state };
}
