import { setSubscriptionStatusByCustomer } from '@/lib/stripe';

export type DunningStatus =
  | 'healthy'
  | 'retrying'
  | 'grace_period'
  | 'suspended'
  | 'recovered';

export interface DunningEvent {
  id: string;
  type: 'payment_failed' | 'retry_scheduled' | 'email_sent' | 'push_sent' | 'recovered' | 'suspended';
  message: string;
  timestamp: string;
}

export interface DunningRecord {
  userId: string;
  customerId: string;
  email: string;
  status: DunningStatus;
  attemptCount: number;
  maxAttempts: number;
  graceDaysTotal: number;
  graceStartedAt?: string;
  graceEndsAt?: string;
  nextRetryAt?: string;
  amountDue: number;
  events: DunningEvent[];
}

const RETRY_SCHEDULE_DAYS = [1, 3, 7] as const;

const globalDunningStore = globalThis as typeof globalThis & {
  __aurumDunning?: Map<string, DunningRecord>;
};

const dunningByUser = (globalDunningStore.__aurumDunning ??= new Map());

export function getDunningRecord(
  userId: string,
  customerId: string,
  email: string
): DunningRecord {
  const existing = dunningByUser.get(userId);
  if (existing) return existing;

  const clean: DunningRecord = {
    userId,
    customerId,
    email,
    status: 'healthy',
    attemptCount: 0,
    maxAttempts: 3,
    graceDaysTotal: 7,
    amountDue: 0,
    events: [],
  };
  dunningByUser.set(userId, clean);
  return clean;
}

export function triggerPaymentFailure(input: {
  userId: string;
  customerId: string;
  email: string;
  amountDue: number;
}): DunningRecord {
  const now = new Date();
  const graceEnds = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const nextRetry = new Date(
    now.getTime() + RETRY_SCHEDULE_DAYS[0] * 24 * 60 * 60 * 1000
  );

  const record: DunningRecord = {
    userId: input.userId,
    customerId: input.customerId,
    email: input.email,
    status: 'grace_period',
    attemptCount: 1,
    maxAttempts: 3,
    graceDaysTotal: 7,
    graceStartedAt: now.toISOString(),
    graceEndsAt: graceEnds.toISOString(),
    nextRetryAt: nextRetry.toISOString(),
    amountDue: input.amountDue,
    events: [
      {
        id: `dun-${Date.now()}-1`,
        type: 'payment_failed',
        message: `Charge of $${input.amountDue.toFixed(2)} failed. Attempt 1/3 recorded.`,
        timestamp: now.toISOString(),
      },
      {
        id: `dun-${Date.now()}-2`,
        type: 'retry_scheduled',
        message: `Retry 2/3 scheduled over 7-day grace window (expires ${graceEnds.toISOString().slice(0, 10)}).`,
        timestamp: now.toISOString(),
      },
      {
        id: `dun-${Date.now()}-3`,
        type: 'email_sent',
        message: `Payment recovery notice dispatched to ${input.email} & push alert queued.`,
        timestamp: now.toISOString(),
      },
    ],
  };

  dunningByUser.set(input.userId, record);
  setSubscriptionStatusByCustomer(input.customerId, 'past_due');
  return record;
}

export function retryDunningPayment(input: {
  userId: string;
  succeed?: boolean;
}): DunningRecord | null {
  const existing = dunningByUser.get(input.userId);
  if (!existing) return null;

  const now = new Date();
  if (input.succeed) {
    const recovered: DunningRecord = {
      ...existing,
      status: 'recovered',
      amountDue: 0,
      nextRetryAt: undefined,
      events: [
        {
          id: `dun-${Date.now()}-ok`,
          type: 'recovered',
          message: 'Payment succeeded on retry. Subscription restored to active.',
          timestamp: now.toISOString(),
        },
        ...existing.events,
      ],
    };
    dunningByUser.set(input.userId, recovered);
    setSubscriptionStatusByCustomer(existing.customerId, 'active');
    return recovered;
  }

  const nextAttempt = existing.attemptCount + 1;
  if (nextAttempt > existing.maxAttempts) {
    const suspended: DunningRecord = {
      ...existing,
      status: 'suspended',
      attemptCount: existing.maxAttempts,
      nextRetryAt: undefined,
      events: [
        {
          id: `dun-${Date.now()}-susp`,
          type: 'suspended',
          message: 'All 3 payment retries exhausted after 7-day grace period. Account suspended.',
          timestamp: now.toISOString(),
        },
        ...existing.events,
      ],
    };
    dunningByUser.set(input.userId, suspended);
    setSubscriptionStatusByCustomer(existing.customerId, 'suspended');
    return suspended;
  }

  const retryOffsetDays =
    RETRY_SCHEDULE_DAYS[Math.min(nextAttempt - 1, RETRY_SCHEDULE_DAYS.length - 1)];
  const nextRetry = new Date(
    now.getTime() + retryOffsetDays * 24 * 60 * 60 * 1000
  );

  const updated: DunningRecord = {
    ...existing,
    status: 'retrying',
    attemptCount: nextAttempt,
    nextRetryAt: nextRetry.toISOString(),
    events: [
      {
        id: `dun-${Date.now()}-retry`,
        type: 'email_sent',
        message: `Retry attempt ${nextAttempt}/3 failed. Dunning reminder sent to ${existing.email}.`,
        timestamp: now.toISOString(),
      },
      ...existing.events,
    ],
  };
  dunningByUser.set(input.userId, updated);
  return updated;
}
