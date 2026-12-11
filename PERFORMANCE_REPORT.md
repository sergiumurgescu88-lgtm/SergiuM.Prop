# PropPayouts Dashboard XAUUSD — Performance Optimization Report & Implementation Plan

## 1. Executive Summary & Measured Before / After Metrics

PropPayouts Dashboard (`Vite 8.4.2 + React 19 + TypeScript + Express + WebSockets`) originally compiled into a single monolithic client bundle (`3.24 MB` JS) alongside `2.5 MB` of unoptimized portrait JPEGs, uncompressed HTTP responses, unthrottled WebSocket tick emissions, and eager loading of all 29 dashboard routes, charts, PDF exporters, and livestream tools.

The following optimizations were implemented and verified with production `vite build` output, live Express HTTP header checks, and TypeScript compilation (`tsc --noEmit`):

| Metric | Before | After | Improvement |
| --- | --- | --- | --- |
| **Initial Entry JS Chunk (`index-*.js`)** | `3,235.73 kB` raw (`794.89 kB` gzip) | `288.93 kB` raw (`65.55 kB` gzip) | **-91.1% raw / -91.8% gzip** |
| **Bundle Architecture** | 1 monolithic JS file | **78 code-split chunks** (vendor, route, chart, modal chunks) | On-demand chunk loading |
| **Avatar Image Assets (`/src/assets/images`)** | `2,538 KB` (4 JPEGs @ `589–642 KB` each) | `18.1 KB` total WebP (`4.1–4.9 KB` each) + `32.7 KB` fallback JPG | **-99.3% WebP / -98.7% JPG** |
| **API Payload Compression (`/api/market/candles`)** | `14,965 B` raw JSON | `3,015 B` Brotli (`br`) / `3,078 B` Gzip | **-79.9% (`br`) / -79.4% (`gzip`)** |
| **WebSocket UI Emission Rate** | Unbuffered per-frame state emits | `100ms` coalescing batch buffer (`BATCH_WINDOW_MS = 100`) | Capped at <=10 UI flushes/sec |
| **Static Asset Browser Cache Policy** | Default / unconfigured | `public, max-age=31536000, immutable` + SW Cache-First | Zero repeat downloads |
| **Market API Cache Policy** | No SWR / SW cache | `public, max-age=15, stale-while-revalidate=60` + SW SWR | Instant repeat reads |
| **Web Vitals & Error Telemetry** | None | Native `PerformanceObserver` (`LCP`, `CLS`, `FID`, `INP`, `FCP`, `TTFB`) -> `/api/telemetry/vitals` | Real-user RUM visibility |

---

## 2. Implemented Optimizations (By Category)

### 2.1 Code Splitting & Bundle Architecture
- **Route-Level & Heavy Component Splitting (`/components/dashboard/DashboardOverview.tsx`)**:
  - Converted heavy charting engines (`TradingViewChart` / `lightweight-charts`, `PerformanceChart` / `recharts`, `EquityCurveChart`, `PerformanceHeatmap`, `DistributionChart`, `CorrelationMatrix`, `DepthChart`, `OrderFlow`, `MonteCarlo`, `MarketStructure`, `VolumeProfile`) to `React.lazy` with fixed-height `<Suspense>` skeletons to prevent Cumulative Layout Shift (CLS).
  - Lazy-loaded all secondary routes (`terminal`, `signals`, `copy-trading`, `trader-profile`, `copy-trades`, `analytics`, `analysis`, `risk-analysis`, `backtest`, `insights`, `livestream`, `chat`, `settings`, `pricing`, `checkout`, `billing`, `affiliate`, `courses`, `merch`, `indicators`, `login`, `register`, `admin`) so visiting the primary overview only loads what is visible.
  - Eliminated barrel import collisions (`@/components/realtime`) in `MainLayout.tsx`, `TopBar.tsx`, and `LivePrice.tsx` so `DepthChart` and `OrderFlow` extract cleanly into independent chunks (`6.58 kB` and `7.79 kB`).
- **On-Demand Modal & Overlay Splitting (`/components/layout/TopBar.tsx`, `MainLayout.tsx`, `RecentSignals.tsx`)**:
  - `PlaceOrderModal` (`16.00 kB`), `AlertModal` (`10.83 kB`), `SignalDetailModal` (`14.19 kB`), and `ChatOverlay` (`5.87 kB`) are dynamically imported only upon interaction/mount.
- **Vendor Chunk Splitting (`/vite.config.ts`)**:
  - Configured `build.rolldownOptions.output.manualChunks` separating long-lived vendor dependencies (`vendor-react` `394.91 kB`, `vendor-tv-charts` `358.03 kB`, `vendor-recharts` `531.04 kB`, `vendor-motion` `159.42 kB`, `vendor-network` `130.31 kB`, `vendor-utils` `151.54 kB`, `vendor-radix` `108.47 kB`, `vendor-icons` `53.56 kB`).

### 2.2 Image & Icon Optimization
- **Compression & WebP Conversion (`/src/assets/images/*`)**:
  - Resized portrait avatars from oversized high-res JPEGs (`589–642 KB`) down to crisp `256x256` stripped JPEGs (`7.6–8.8 KB`) and generated `.webp` siblings (`4.1–4.9 KB` each).
- **Responsive Lazy `<picture>` Component (`/components/ui/OptimizedImage.tsx`)**:
  - Automatic `<source type="image/webp">` negotiation, `loading="lazy"` (`priority` -> `eager` + `fetchPriority="high"` for visible top-bar/sidebar avatars), `decoding="async"`, explicit intrinsic `width`/`height` for zero CLS, and `onError` initial fallback.
- **Vector Brand Asset (`/public/icon.svg`, `/index.html`)**:
  - Added an `874 B` SVG PropPayouts Dashboard mark linked in `index.html`.

### 2.3 Data Fetching, WebSocket Batching & Memoization
- **100ms WebSocket Tick Batching (`/lib/websocket.ts`)**:
  - Added a `100ms` coalescing buffer (`BATCH_WINDOW_MS = 100`) for `xauusd:tick`, `ticker:update`, and `candle:update` events. Rapid bursts from cTrader Open API coalesce into at most one downstream batch flush per `100ms`, updating `this.currentQuote` synchronously while keeping `rawUpdates`, `flushedBatches`, and `coalescedUpdates` counters via `getBatchStats()`.
- **React Query Optimization (`/lib/queryClient.ts`, `/lib/routePrefetch.ts`)**:
  - Tuned defaults (`staleTime: 120_000`, `gcTime: 600_000`, `refetchOnWindowFocus: false`, `refetchOnReconnect: 'always'`).
  - Added `prefetchRoute(route)` and `prefetchRouteData(route)` triggered on Sidebar `onMouseEnter` / `onFocus` and TopBar modal trigger hover (`prefetchModals()`).
  - Added `useInfiniteTradeDataset` (`useInfiniteQuery` cursor pagination helper) for large trade datasets.
- **Component Memoization**:
  - Wrapped high-frequency dashboard surfaces (`Sidebar`, `TopBar`, `LivePrice`, `AccountOverview`, `ActivePositions`, `RecentSignals`, `QuickTrade`, `PerformanceChart`, `PnLGauge`, `TickerTape`) in `React.memo`, stabilized handlers with `useCallback`, and memoized derived lists/SVG sparkline paths with `useMemo`.

### 2.4 HTTP Compression, Caching & Service Worker
- **Brotli & Gzip Middleware (`/lib/compressionMiddleware.ts`, `/server.ts`)**:
  - Built native `node:zlib` HTTP compression middleware supporting `br` (quality 4) and `gzip` (level 6) for HTML, JS chunks, CSS, JSON, and SVG payloads >= `1024 B`, setting `Content-Encoding` and `Vary: Accept-Encoding`.
- **Resource Cache-Control Policy (`/server.ts`)**:
  - Immutable assets (`/assets/*`, `/src/assets/images/*`, `/icon.svg`): `public, max-age=31536000, immutable`
  - Public market endpoints (`/api/market/candles`, `/api/copy-trading/traders`): `public, max-age=15, stale-while-revalidate=60`
  - Sensitive/private routes (`/api/auth/*`, `/api/ctrader/*`, `/api/billing/*`, `/api/admin/*`): `no-store, private`
- **Service Worker Offline & Asset Cache (`/public/sw.js`)**:
  - Implements offline shell fallback, cache-first strategy for immutable chunks/WebP/fonts, `stale-while-revalidate` for public market candles/traders, and explicit bypass for mutations, dev HMR, and authenticated/cTrader routes.

### 2.5 Core Web Vitals & Error Monitoring
- **Zero-Bundle-Overhead Client Monitor (`/lib/performanceMonitor.ts`, `/src/main.tsx`)**:
  - Captures `LCP`, `CLS`, `FID`, `INP`, `FCP`, and `TTFB` via native `PerformanceObserver` plus `window.error` and `unhandledrejection` handlers.
  - Flushes batched telemetry via `navigator.sendBeacon` to Zod-validated `POST /api/telemetry/vitals` (and summarizes aggregates at `GET /api/telemetry/vitals`).

---

## 3. Infrastructure & Architecture Implementation Plan (Next Phases)

The active server runtime is a **Vite SPA + Express backend** (`server.ts`). Capabilities such as multi-tier SSR/SSG/ISR, external PostgreSQL indexing/pooling, Redis session caching, and external SaaS observability should be rolled out across three phased infrastructure milestones:

### Phase A — Multi-Surface Rendering & CDN Edge Caching (1–2 Weeks)
1. **Static/Marketing Edge Split (SSR / SSG / ISR)**:
   - Serve public acquisition pages (`/pricing`, `/about`, `/blog/*`, `/traders/[id]`) via Next.js App Router (`output: 'standalone'`) or pre-rendered static edge HTML while keeping `/terminal` and `/overview` strictly CSR behind authenticated sessions.
   - Apply **SSG** (`generateStaticParams`) to `/blog` and educational course descriptions; apply **ISR (`revalidate = 300`)** to public verified master trader profile pages (`/traders/[id]`); apply **SSR** to dynamic pricing/referral landing pages requiring SEO & OpenGraph metadata.
2. **CDN & Edge Static Delivery**:
   - Place Cloudflare / Cloud CDN in front of Express `/assets/*` and `/src/assets/images/*` so immutable hashed chunks and `.webp` files terminate at edge PoPs with Brotli Level 11 pre-compression.

### Phase B — Database & Distributed Cache Optimization (2–3 Weeks)
1. **PostgreSQL Connection Pooling & Indexing (when graduating from in-memory stores)**:
   - Deploy PgBouncer or Drizzle + `pg` pool (`max: 20`, `idleTimeoutMillis: 30_000`) to eliminate per-request TCP handshakes.
   - Add composite indexes on hot query paths:
     - `trades (user_id, closed_at DESC)` — eliminates full table scans in paginated trade history.
     - `signals (symbol, status, created_at DESC)` — speeds active XAUUSD signal queries.
     - `copy_relationships (follower_user_id, status)` and `candles (symbol, timeframe, open_time DESC)`.
   - Replace N+1 per-trader/per-position queries with `JOIN` / dataloader batching and enforce keyset cursor pagination (`WHERE closed_at < $cursor LIMIT 25`).
2. **Redis Shared Session & Quote Cache**:
   - Store OAuth/JWT refresh revocation sets, rate-limit counters, and last-known `ctraderManager` quotes + candle slices (`TTL: 5s–60s`) in Redis so horizontal Express instances share live cTrader state without duplicate Open API socket logins.

### Phase C — Production Observability & Automated Budgets (Ongoing)
1. **APM, Error Tracking & Session Replay**:
   - Forward `/api/telemetry/vitals` batches or attach `@sentry/react` + `@sentry/node` (source-map uploaded in CI, sampled `tracesSampleRate: 0.15`) and LogRocket session replay gated behind user consent on error boundaries.
2. **CI Performance Budgets**:
   - Run Lighthouse CI (`lighthouse-ci`) and `vite-bundle-visualizer` on PRs with hard assertions:
     - Entry JS (`index-*.js`) <= `90 kB` gzip
     - `LCP <= 1.8s`, `INP <= 150ms`, `CLS <= 0.05`
