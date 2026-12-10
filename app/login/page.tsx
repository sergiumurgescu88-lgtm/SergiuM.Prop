'use client';

import { useRouter } from 'next/navigation';
import { LoginView } from '@/components/auth/LoginView';

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-10 px-4">
      <LoginView
        onSuccess={() => router.push('/')}
        onNavigateRegister={() => router.push('/register')}
        onNavigateForgot={() => router.push('/forgot-password')}
      />
    </div>
  );
}
