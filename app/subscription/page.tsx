'use client';

import { useRouter } from 'next/navigation';
import { PricingView } from '@/components/billing/PricingView';

export default function SubscriptionPage() {
  const router = useRouter();

  return (
    <PricingView
      onSelectPlan={(plan, cycle) =>
        router.push(`/checkout?plan=${plan}&cycle=${cycle}`)
      }
      onOpenBillingPortal={() => router.push('/billing')}
      onOpenAffiliate={() => router.push('/affiliate')}
      onOpenCourses={() => router.push('/courses')}
      onOpenMerch={() => router.push('/merch')}
      onOpenIndicators={() => router.push('/indicators')}
    />
  );
}
