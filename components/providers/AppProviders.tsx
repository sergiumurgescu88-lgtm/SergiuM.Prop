'use client';

import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Tooltip from '@radix-ui/react-tooltip';
import { createQueryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/contexts/AuthContext';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  const [client] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Tooltip.Provider delayDuration={200}>{children}</Tooltip.Provider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
