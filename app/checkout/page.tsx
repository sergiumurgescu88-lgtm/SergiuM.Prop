'use client';

import { useRouter } from 'next/navigation';
import { CheckoutView } from '@/components/billing/CheckoutView';

export default function CheckoutPage() {
  const router = useRouter();

  return (
    <CheckoutView
      onBackToPricing={() => router.push('/pricing')}
      onOpenBillingPortal={() => router.push('/billing')}
    />
  );
}
