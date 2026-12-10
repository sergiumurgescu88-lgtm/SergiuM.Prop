'use client';

import { useRouter } from 'next/navigation';
import { RegisterView } from '@/components/auth/RegisterView';

export default function RegisterPage() {
  const router = useRouter();

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-10 px-4">
      <RegisterView
        onSuccess={() => router.push('/')}
        onNavigateLogin={() => router.push('/login')}
      />
    </div>
  );
}
