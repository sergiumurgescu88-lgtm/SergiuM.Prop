'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchHistoricalCandles, fetchMacroCalendar } from '@/lib/api';
import type { Timeframe } from '@/types/trading';

export function useChartData(timeframe: Timeframe) {
  return useQuery({
    queryKey: ['xauusd', 'candles', timeframe],
    queryFn: () => fetchHistoricalCandles(timeframe),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useMacroEvents() {
  return useQuery({
    queryKey: ['xauusd', 'macro-events'],
    queryFn: () => fetchMacroCalendar(),
    staleTime: 300_000,
    refetchOnWindowFocus: false,
  });
}
