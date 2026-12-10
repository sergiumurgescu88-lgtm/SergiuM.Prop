'use client';

import { useRouter } from 'next/navigation';
import { PricingView } from '@/components/billing/PricingView';

export default function PricingPage() {
  const router = useRouter();

  return (
    <PricingView
      onSelectPlan={(plan, cycle) =>
        router.push(`/checkout?plan=${plan}&cycle=${cycle}`)
      }
      onOpenBillingPortal={() => router.push('/billing')}
      onOpenAffiliate={() => router.push('/affiliate')}
    />
  );
}
