'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { NavRoute } from '@/types/trading';

interface FooterProps {
  onNavigate: (route: NavRoute) => void;
}

type LegalTopic = 'risk' | 'terms' | 'privacy' | null;

const LEGAL_COPY: Record<Exclude<LegalTopic, null>, { title: string; body: string }> = {
  risk: {
    title: 'Spot Gold & Leveraged Trading Risk Disclosure',
    body: 'Trading Spot Gold (XAUUSD) and leveraged commodities carries substantial risk of loss and is not suitable for every investor. Price volatility around macroeconomic releases such as FOMC decisions, CPI prints, and Non-Farm Payrolls can widen spreads and affect stop execution. Past performance does not guarantee future returns.',
  },
  terms: {
    title: 'Terms of Service & No Financial Advice Disclaimer',
    body: 'AurumDesk provides real-time market visualization, execution telemetry, and educational analytics solely for informational purposes. Nothing on this platform—including AI chart summaries, trade ideas, or copy-trading metrics—constitutes financial, investment, tax, or legal advice. You remain solely responsible for all trading decisions and orders executed on connected broker accounts.',
  },
  privacy: {
    title: 'Privacy Policy, GDPR Rights & Data Security',
    body: 'Authentication sessions are protected via short-lived HttpOnly JWT cookies, CSRF verification, and bcrypt hashing (cost 12). Broker API credentials are encrypted using AES-256-GCM. Third-party processors include cTrader Open API, Stripe billing, and optional OAuth providers (Google/GitHub). Under GDPR Articles 17 and 20, you can export your full JSON archive or permanently erase your account at any time under Settings → Security & Compliance.',
  },
};

export function Footer({ onNavigate }: FooterProps) {
  const [legalTopic, setLegalTopic] = useState<LegalTopic>(null);

  return (
    <footer className="border-t border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#0C0F14] px-4 sm:px-6 py-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            © 2026 AurumDesk Markets Ltd.
          </span>
          <span aria-hidden="true">·</span>
          <span>Spot Gold (XAUUSD) Trading Terminal</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <button
            type="button"
            onClick={() => onNavigate('docs')}
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Documentation
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Macro Schedule
          </button>
          <button
            type="button"
            onClick={() => setLegalTopic('risk')}
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Risk Disclosure
          </button>
          <button
            type="button"
            onClick={() => setLegalTopic('terms')}
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => setLegalTopic('privacy')}
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('aurumdesk:open-cookie-consent'))
            }
            className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            Cookie Preferences
          </button>
        </div>
      </div>

      <Dialog.Root
        open={legalTopic !== null}
        onOpenChange={(open) => {
          if (!open) setLegalTopic(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-6 shadow-2xl focus:outline-none">
            <div className="flex items-start justify-between gap-4">
              <Dialog.Title className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {legalTopic ? LEGAL_COPY[legalTopic].title : ''}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close modal"
                  className="rounded-md p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {legalTopic ? LEGAL_COPY[legalTopic].body : ''}
            </Dialog.Description>
            <div className="mt-5 flex justify-end">
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-lg bg-[#FFD700] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#F5B800] transition-colors"
                >
                  Acknowledge
                </button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </footer>
  );
}
