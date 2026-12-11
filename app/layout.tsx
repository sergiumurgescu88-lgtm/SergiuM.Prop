import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { AppProviders } from '@/components/providers/AppProviders';
import { NextAppShell } from '@/components/layout/NextAppShell';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PropPayouts Dashboard XAUUSD — Spot Gold Trading Dashboard',
  description:
    'Institutional Spot Gold (XAUUSD) trading terminal with real-time candlestick charting, order execution, portfolio risk metrics, and macro calendar.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-[#090B0E] text-[#F1F5F9] antialiased selection:bg-[#FFD700]/25 selection:text-[#FFD700]">
        <AppProviders>
          <NextAppShell>{children}</NextAppShell>
        </AppProviders>
      </body>
    </html>
  );
}
