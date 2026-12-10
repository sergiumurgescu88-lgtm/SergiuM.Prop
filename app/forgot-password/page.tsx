'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ForgotPasswordView } from '@/components/auth/ForgotPasswordView';

function ForgotPasswordContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initialToken = params.get('token') ?? '';

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-10 px-4">
      <ForgotPasswordView
        initialResetToken={initialToken}
        onNavigateLogin={() => router.push('/login')}
      />
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
