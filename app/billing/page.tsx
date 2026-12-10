'use client';

import { useRouter } from 'next/navigation';
import { BillingPortalView } from '@/components/billing/BillingPortalView';

export default function BillingPage() {
  const router = useRouter();

  return (
    <BillingPortalView
      onGoToCheckout={(plan, cycle) =>
        router.push(`/checkout?plan=${plan}&cycle=${cycle}`)
      }
      onGoToPricing={() => router.push('/pricing')}
    />
  );
}
