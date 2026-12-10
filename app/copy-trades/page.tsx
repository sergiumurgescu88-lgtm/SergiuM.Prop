'use client';

import { useRouter } from 'next/navigation';
import { MyCopyTradesView } from '@/components/copy-trading/MyCopyTradesView';

export default function MyCopyTradesPage() {
  const router = useRouter();

  return (
    <MyCopyTradesView
      onOpenTraderProfile={(id) => router.push(`/traders/${id}`)}
      onBrowseTraders={() => router.push('/copy-trading')}
    />
  );
}
