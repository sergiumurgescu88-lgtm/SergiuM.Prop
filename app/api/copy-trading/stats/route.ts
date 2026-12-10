import { NextRequest, NextResponse } from 'next/server';
import { getCopyTradingStats } from '@/lib/copyTrading';
import { resolveNextBillingSubject } from '@/lib/nextBillingContext';

export async function GET(request: NextRequest) {
  const subject = resolveNextBillingSubject(request);
  return NextResponse.json(getCopyTradingStats(subject.userId));
}
