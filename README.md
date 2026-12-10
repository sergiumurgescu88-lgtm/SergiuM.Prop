# AurumDesk XAUUSD — Institutional Spot Gold Trading Dashboard

A production-ready Next.js 14+ & TypeScript trading dashboard engineered for **XAUUSD (Spot Gold)** with a dark-first institutional aesthetic, bullion gold accents (`#FFD700` / `#FFA500`), TradingView Lightweight Charts, real-time WebSocket stream handling, Zustand state management, TanStack Query data caching, and accessible Radix UI primitives.

## Project Structure

```text
├── app/                    # Next.js 14+ App Router pages & root layout
│   ├── layout.tsx          # Root layout with Inter + JetBrains Mono & QueryProvider
│   ├── globals.css         # App Router global stylesheet entry
│   ├── page.tsx            # Overview & Live Terminal route
│   ├── positions/page.tsx  # Open positions, pending orders & history
│   ├── analytics/page.tsx  # Equity curve & performance attribution
│   ├── calendar/page.tsx   # Macro USD/Gold economic calendar
│   └── settings/page.tsx   # Risk limits, feed endpoints & preferences
├── components/
│   ├── layout/             # Responsive Sidebar, TopBar, Footer, DashboardLayout
│   ├── dashboard/          # GoldPriceChart, OrderTicket, PositionsTable, MarketDepth, Analytics
│   └── providers/          # React Query & Theme providers
├── hooks/                  # Custom hooks (useTradingStore, useMarketStream, useChartData)
├── lib/                    # API client (Axios), WebSocket client (Socket.IO), formatters, seed engine
├── types/                  # Strict TypeScript interfaces for XAUUSD instruments & execution
├── styles/                 # Tailwind CSS theme tokens & custom dark/gold styling
├── src/                    # Vite SPA preview entry for instant local sandbox rendering
├── next.config.js          # Next.js production configuration
├── tailwind.config.js      # Custom obsidian/gold/profit/loss theme configuration
├── tsconfig.json           # Strict TypeScript configuration
└── .env.local.example      # Environment variable template
```

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   ```bash
   cp .env.local.example .env.local
   ```

   Update `NEXT_PUBLIC_MARKET_API_URL` and `NEXT_PUBLIC_WS_FEED_URL` when connecting to a live liquidity provider or Socket.IO relay.

3. **Run development server**

   - **Live Sandbox Preview (Vite)**:
     ```bash
     npm run dev
     ```
   - **Next.js App Router**:
     ```bash
     npx next dev -p 3000
     ```

4. **Type-check and production build**

   ```bash
   npm run lint
   npm run build
   ```

## Tech Stack

- **Framework**: Next.js 14+ App Router, React 19, TypeScript (`strict: true`)
- **Styling & Theme**: Tailwind CSS v4, custom Obsidian Dark & Bullion Gold palette, `Inter` + `JetBrains Mono`
- **Charting**: `lightweight-charts` (TradingView) & `recharts`
- **State & Data**: `zustand`, `@tanstack/react-query`, `axios`, `socket.io-client`
- **UI & Motion**: `@radix-ui/react-*`, `lucide-react`, `framer-motion`, `date-fns`
