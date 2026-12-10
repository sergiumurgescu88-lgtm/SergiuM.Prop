'use client';

type VitalRating = 'good' | 'needs-improvement' | 'poor';

interface TelemetryEvent {
  kind: 'vital' | 'error';
  name: string;
  value?: number;
  rating?: VitalRating;
  route?: string;
  message?: string;
}

let initialized = false;
const queue: TelemetryEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function rateVital(name: string, value: number): VitalRating {
  if (name === 'LCP') return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
  if (name === 'FID') return value <= 100 ? 'good' : value <= 300 ? 'needs-improvement' : 'poor';
  if (name === 'INP') return value <= 200 ? 'good' : value <= 500 ? 'needs-improvement' : 'poor';
  if (name === 'CLS') return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
  if (name === 'FCP') return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
  if (name === 'TTFB') return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
  return 'good';
}

function flushTelemetry(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0 || typeof window === 'undefined') return;

  const events = queue.splice(0, 25);
  const payload = JSON.stringify({ events });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/telemetry/vitals', blob)) {
        return;
      }
    }
    void fetch('/api/telemetry/vitals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Telemetry must never disrupt trading execution
  }
}

function enqueue(event: TelemetryEvent): void {
  queue.push(event);
  if (queue.length >= 8) {
    flushTelemetry();
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(flushTelemetry, 4000);
  }
}

/**
 * Tracks Core Web Vitals (LCP, FID, INP, CLS, FCP, TTFB) via native
 * PerformanceObserver and captures unhandled frontend errors without adding
 * third-party bundle overhead.
 */
export function initPerformanceMonitor(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  let latestLcp = 0;
  let clsTotal = 0;
  let maxInp = 0;

  if (typeof PerformanceObserver !== 'undefined') {
    const safeObserve = (
      type: string,
      cb: (entries: PerformanceEntryList) => void,
      options?: Record<string, unknown>
    ) => {
      try {
        const observer = new PerformanceObserver((list) => cb(list.getEntries()));
        observer.observe({ type, buffered: true, ...options } as PerformanceObserverInit);
      } catch {
        // Entry type unsupported by current browser
      }
    };

    safeObserve('largest-contentful-paint', (entries) => {
      const last = entries[entries.length - 1];
      if (last) latestLcp = Number(last.startTime.toFixed(1));
    });

    safeObserve('layout-shift', (entries) => {
      for (const entry of entries) {
        const shift = entry as PerformanceEntry & {
          value?: number;
          hadRecentInput?: boolean;
        };
        if (!shift.hadRecentInput && typeof shift.value === 'number') {
          clsTotal += shift.value;
        }
      }
    });

    safeObserve('first-input', (entries) => {
      const first = entries[0] as
        | (PerformanceEntry & { processingStart?: number })
        | undefined;
      if (first && typeof first.processingStart === 'number') {
        const fid = Number((first.processingStart - first.startTime).toFixed(1));
        enqueue({
          kind: 'vital',
          name: 'FID',
          value: fid,
          rating: rateVital('FID', fid),
          route: window.location.pathname,
        });
      }
    });

    safeObserve(
      'event',
      (entries) => {
        for (const entry of entries) {
          if (entry.duration > maxInp) {
            maxInp = Number(entry.duration.toFixed(1));
          }
        }
      },
      { durationThreshold: 40 }
    );

    safeObserve('paint', (entries) => {
      for (const entry of entries) {
        if (entry.name === 'first-contentful-paint') {
          const fcp = Number(entry.startTime.toFixed(1));
          enqueue({
            kind: 'vital',
            name: 'FCP',
            value: fcp,
            rating: rateVital('FCP', fcp),
            route: window.location.pathname,
          });
        }
      }
    });

    safeObserve('navigation', (entries) => {
      const nav = entries[0] as PerformanceNavigationTiming | undefined;
      if (nav && nav.responseStart > 0) {
        const ttfb = Number(nav.responseStart.toFixed(1));
        enqueue({
          kind: 'vital',
          name: 'TTFB',
          value: ttfb,
          rating: rateVital('TTFB', ttfb),
          route: window.location.pathname,
        });
      }
    });
  }

  let vitalsReported = false;
  const finalizeAndFlush = () => {
    if (!vitalsReported) {
      vitalsReported = true;
      if (latestLcp > 0) {
        enqueue({
          kind: 'vital',
          name: 'LCP',
          value: latestLcp,
          rating: rateVital('LCP', latestLcp),
          route: window.location.pathname,
        });
      }
      const clsRounded = Number(clsTotal.toFixed(4));
      enqueue({
        kind: 'vital',
        name: 'CLS',
        value: clsRounded,
        rating: rateVital('CLS', clsRounded),
        route: window.location.pathname,
      });
      if (maxInp > 0) {
        enqueue({
          kind: 'vital',
          name: 'INP',
          value: maxInp,
          rating: rateVital('INP', maxInp),
          route: window.location.pathname,
        });
      }
    }
    flushTelemetry();
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      finalizeAndFlush();
    }
  });
  window.addEventListener('pagehide', finalizeAndFlush);

  window.addEventListener('error', (event) => {
    enqueue({
      kind: 'error',
      name: 'window.error',
      route: window.location.pathname,
      message: (event.message || 'Runtime error').slice(0, 380),
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason =
      event.reason instanceof Error
        ? event.reason.message
        : String(event.reason ?? 'Unhandled rejection');
    enqueue({
      kind: 'error',
      name: 'unhandledrejection',
      route: window.location.pathname,
      message: reason.slice(0, 380),
    });
  });
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore registration failures in restricted preview iframes
    });
  });
}
