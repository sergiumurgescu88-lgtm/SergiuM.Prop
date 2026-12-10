'use client';

import { useParams, useRouter } from 'next/navigation';
import { TraderProfileView } from '@/components/copy-trading/TraderProfileView';

export default function TraderProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const traderId = typeof params?.id === 'string' ? params.id : 'elena-rostova';

  return (
    <TraderProfileView
      traderId={traderId}
      onBack={() => router.push('/copy-trading')}
      onCopyStarted={() => router.push('/copy-trades')}
    />
  );
}
