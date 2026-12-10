'use client';

import { create } from 'zustand';
import type { User } from '@/types';

export interface AppStoreState {
  currentSymbol: string;
  selectedTimeframe: string;
  theme: 'dark' | 'light';
  user: User | null;
  isConnected: boolean;

  setSymbol: (symbol: string) => void;
  setTimeframe: (timeframe: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setUser: (user: User | null) => void;
  setConnectionStatus: (status: boolean) => void;
}

export const useAppStore = create<AppStoreState>((set) => ({
  currentSymbol: 'XAUUSD',
  selectedTimeframe: '15m',
  theme: 'dark',
  user: null,
  isConnected: false,

  setSymbol: (symbol) => set({ currentSymbol: symbol }),

  setTimeframe: (timeframe) => set({ selectedTimeframe: timeframe }),

  setTheme: (theme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
    set({ theme });
  },

  setUser: (user) => set({ user }),

  setConnectionStatus: (status) => set({ isConnected: status }),
}));
