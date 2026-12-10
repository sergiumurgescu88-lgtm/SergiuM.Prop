'use client';

import { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { saveGdprConsent } from '@/lib/api';

const CONSENT_STORAGE_KEY = 'aurumdesk_cookie_consent_v1';

interface StoredConsent {
  essential: true;
  analytics: boolean;
  preferences: boolean;
  savedAt: string;
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [preferences, setPreferences] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!raw) {
        setVisible(true);
      } else {
        const parsed = JSON.parse(raw) as Partial<StoredConsent>;
        if (typeof parsed.analytics === 'boolean') setAnalytics(parsed.analytics);
        if (typeof parsed.preferences === 'boolean') setPreferences(parsed.preferences);
      }
    } catch {
      setVisible(true);
    }

    const handleOpen = () => {
      setShowCustomize(true);
      setVisible(true);
    };
    window.addEventListener('aurumdesk:open-cookie-consent', handleOpen);
    return () => {
      window.removeEventListener('aurumdesk:open-cookie-consent', handleOpen);
    };
  }, []);

  const persistConsent = async (nextAnalytics: boolean, nextPreferences: boolean) => {
    const payload: StoredConsent = {
      essential: true,
      analytics: nextAnalytics,
      preferences: nextPreferences,
      savedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
    setAnalytics(nextAnalytics);
    setPreferences(nextPreferences);
    setVisible(false);
    await saveGdprConsent({
      analytics: nextAnalytics,
      preferences: nextPreferences,
    });
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie Consent Preferences"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 rounded-xl border border-slate-200 dark:border-[#242B38] bg-white/95 dark:bg-[#101318]/95 backdrop-blur-md p-4 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cookie className="h-4 w-4 text-[#FFD700] shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Privacy &amp; GDPR Cookie Consent
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void persistConsent(false, true)}
          aria-label="Dismiss with essential cookies"
          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
        AurumDesk uses strictly necessary HttpOnly session cookies for authentication security and CSRF protection, plus optional performance analytics.
      </p>

      {showCustomize && (
        <div className="mt-3 space-y-2 rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] p-2.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Essential Security Cookies
            </span>
            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
              Always Active
            </span>
          </div>
          <label className="flex items-center justify-between text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Workspace Theme &amp; Layout Preferences</span>
            <input
              type="checkbox"
              checked={preferences}
              onChange={(e) => setPreferences(e.target.checked)}
              className="accent-[#FFD700]"
            />
          </label>
          <label className="flex items-center justify-between text-slate-700 dark:text-slate-300 cursor-pointer">
            <span>Web Vitals Performance Telemetry</span>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="accent-[#FFD700]"
            />
          </label>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setShowCustomize((v) => !v)}
          className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-slate-400"
        >
          {showCustomize ? 'Hide Options' : 'Customize'}
        </button>
        {showCustomize ? (
          <button
            type="button"
            onClick={() => void persistConsent(analytics, preferences)}
            className="rounded-lg bg-[#FFD700] px-3 py-1.5 text-[11px] font-semibold text-[#090B0E] hover:bg-[#F5B800]"
          >
            Save Preferences
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void persistConsent(false, false)}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => void persistConsent(true, true)}
              className="rounded-lg bg-[#FFD700] px-3 py-1.5 text-[11px] font-semibold text-[#090B0E] hover:bg-[#F5B800]"
            >
              Accept All
            </button>
          </>
        )}
      </div>
    </div>
  );
}
