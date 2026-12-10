import { NextRequest, NextResponse } from 'next/server';
import {
  getTraderDashboardData,
  updateTraderDashboardSettings,
} from '@/lib/copyTrading';
import { traderDashboardUpdateSchema } from '@/lib/copyTradingValidation';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const traderId =
    request.nextUrl.searchParams.get('traderId') ?? 'elena-rostova';
  return NextResponse.json(getTraderDashboardData(traderId));
}

export async function PATCH(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = traderDashboardUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid trader desk update payload.' },
      { status: 400 }
    );
  }

  const traderId =
    request.nextUrl.searchParams.get('traderId') ?? 'elena-rostova';
  return NextResponse.json(
    updateTraderDashboardSettings({
      traderId,
      ...parsed.data,
    })
  );
}
