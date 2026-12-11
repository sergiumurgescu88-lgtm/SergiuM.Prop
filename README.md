‭# PropPayouts Dashboard 

PropPayouts Dashboard is an institutional-grade trading and management platform for Spot Gold (XAUUSD), engineered to meet the strict requirements of prop-trading firms (e.g., FTMO). The system integrates real-time price feeds via cTrader Open API, AI-driven Smart Money Concepts (SMC) analysis, advanced risk simulation (Monte Carlo), a copy-trading engine with drawdown protection guardrails, and a comprehensive monetization ecosystem (subscriptions, courses, premium indicators, and live streaming).

## Core Features

### 1. Real-Time Trading Terminal & Execution
- **cTrader Live Feed**: Direct connection to Demo/Live accounts (e.g., Pepperstone) for real-time bid/ask prices, spread, balance, equity, and margin.
- **Quick Trade**: Rapid execution with keyboard shortcuts (B/S), dynamic risk calculation (SL/TP in pips or price), pip value, and lot size limiting.
- **Market Depth & Order Flow**: DOM (Depth of Market) visualization, liquidity heatmap, Volume Profile with Point of Control (POC) and Value Area, plus Time & Sales tape.

### 2. AI Analysis & Smart Money Concepts (SMC)
- **SMC Pattern Scanner**: Automated detection of Break of Structure (BOS), Change of Character (CHoCH), Fair Value Gaps (FVG), Order Blocks (OB), and liquidity pools.
- **FTMO Trade Suggestion Engine**: Generates setups sized automatically to maintain a minimum 1:2 R:R and maximum 1% risk per trade, filtered against high-impact macroeconomic events.
- **AI Daily Insights**: Personalized daily briefings, news impact analysis (CPI, FOMC), and exposure adjustment recommendations prior to high volatility.

### 3. Advanced Analytics & Risk Lab
- **Equity Curve & Drawdown**: TradingView Lightweight Charts tracking progress against profit targets (10%) and drawdown limits (5% daily, 10% max).
- **Monte Carlo Simulator**: 1,000-path equity distribution simulations to calculate probability of profit, breakeven win rate, and max drawdown breach risk.
- **Backtester & Walk-Forward Analysis**: Strategy testing (e.g., SMC BOS Continuation) with grid search optimization, calculating Profit Factor, Sharpe Ratio, and Max Drawdown.
- **Performance Metrics**: Return distribution, cross-asset correlation matrix (XAUUSD vs DXY, US10Y, EURUSD, BTCUSD), and daily P&L calendar heatmap.

### 4. Copy Trading & AUM Management
- **Master Trader Profiles**: Real-time mirroring of verified XAUUSD strategies with audited track records (Win Rate, Max DD, Total P&L).
- **Automated Guardrails**: Auto-execution rules compliant with FTMO limits (risk per trade, max daily trades, hard stop at daily loss limit).
- **Commission Simulator**: Monthly settlement calculation based on subscription models, AUM (Assets Under Management), and High-Water Mark (HWM).

### 5. Live Stream & Automation
- **24/7 Broadcast Studio**: YouTube Live Data API v3 integration, RTMP ingest, and transparent browser overlays for OBS (price chart, session P&L, chat, alerts).
- **Chat Bot & AI Moderation**: Automated responses to commands (!symbol, !pnl, !rules) and spam moderation via OpenRouter.

### 6. Monetization Ecosystem
- **Subscriptions**: Free, Pro ($49/mo), and Elite ($149/mo) tiers with progressive access to real-time data, AI signals, and API.
- **Courses & Indicators**: LMS platform for trading courses (XAUUSD Mastery, SMC, Risk Management) and perpetual licenses for TradingView/MT5 indicators.
- **Merch Store**: Print-on-demand integration (Printful/Printify) for branded apparel and desk accessories.

## Project Structure

```text
├── app/                    # Next.js 14+ App Router pages & root layout
│   ├── layout.tsx          # Root layout with QueryProvider and theme configuration
│   ├── page.tsx            # Dashboard Overview & Live Terminal
│   ├── trading/            # Execution Lab, Volume Profile, DOM, Order Flow
│   ├── signals/            # AI Signals Matrix & Macro Catalyst Schedule
│   ├── copy-trading/       # Master Traders, Copiers Management, HWM Simulator
│   ├── analytics/          # Equity Curve, Underwater Drawdown, Correlation Matrix
│   ├── ai-analysis/        # SMC Pattern Scanner & FTMO Trade Suggestion
│   ├── risk-lab/           # Quantitative Risk & Monte Carlo Simulator
│   ├── backtester/         # Grid Search & Walk-Forward Analysis
│   ├── ai-insights/        # Daily Briefing & News Impact Analyzer
│   ├── live-stream/        # YouTube Broadcast Studio & OBS Overlay Config
│   ├── chat/               # Trading Assistant & AI Chat Interface
│   ├── billing/            # Pricing Plans, Affiliate, Invoices
│   ├── courses/            # LMS Video Modules & PDF Guides
│   ├── indicators/         # Premium Pine Script & MT5 EA Listings
│   ├── merch/              # Print-on-demand Storefront
│   └── settings/           # cTrader API Credentials, Risk Limits, Preferences
├── components/
│   ├── charts/             # EquityCurveChart, MarketDepth, CorrelationMatrix
│   ├── dashboard/          # LivePrice, QuickTrade, PositionsTable
│   ├── analysis/           # InsightsDashboard, MarketAnalysisView
│   ├── copy-trading/       # TraderApplication, MyCopyTrades, CommissionModel
│   ├── livestream/         # ObsStreamOverlay, LivePolls, Reactions, QA
│   └── ui/                 # Radix UI primitives, Cards, Buttons, Modals
├── hooks/                  # useTradingStore, useDataTable, useMarketStream
├── lib/
│   ├── ctrader.ts          # cTrader Open API Manager (quotes, candles, account)
│   ├── api.ts              # API client with fallback logic (cTrader -> Binance)
│   ├── aiAnalysis.ts       # OpenRouter integration for SMC synthesis
│   ├── monteCarlo.ts       # Risk simulation engine
│   └── stripe.ts           # Billing and HWM settlement logic
├── types/                  # Strict TypeScript interfaces for trading & account data
├── server.ts               # Express backend for WebSocket routing, webhooks, and API
├── next.config.js          # Next.js production configuration
├── tailwind.config.js      # Obsidian Dark & Bullion Gold theme tokens
└── tsconfig.json           # Strict TypeScript configuration
```

## Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create a `.env` file in the project root:
```env
# cTrader Open API Configuration
CTRADER_CLIENT_ID=your_client_id
CTRADER_CLIENT_SECRET=your_client_secret
CTRADER_ACCESS_TOKEN=your_access_token
CTRADER_REFRESH_TOKEN=your_refresh_token
CTRADER_ACCOUNT_ID=49369476
CTRADER_ENV=demo

# AI & Integrations
OPENROUTER_API_KEY=your_openrouter_key
STRIPE_SECRET_KEY=your_stripe_secret_key
GOCHARTING_WEBHOOK_TOKEN=your_webhook_token

# Server Configuration
PORT=3002
NEXT_PUBLIC_API_URL=http://localhost:3002
```

### 3. Run development server
```bash
npm run dev
```

### 4. Build for production
```bash
npm run lint
npm run build
```

## Tech Stack

- **Framework**: Next.js 14+ (App Router), React, TypeScript (strict mode)
- **Styling**: Tailwind CSS, custom Obsidian Dark & Bullion Gold palette,︆ Inter + JetBrains Mono
- **Charting**: lightweight-charts (TradingView), recharts
- **State & Data**: zustand, @tanstack/react-query, axios
- **Backend & Real-time**: Node.js, Express, WebSocket (tick streaming)
- **Integrations**: cTrader Open API,⁬ OpenRouter AI, Stripe API, YouTube Data API v3,︇ GoCharting Webhooks
- **UI Components**: @radix-ui/react-*, lucide-react, framer-motion



# PropPayouts Dashboard  In limba nativa, clar si usor de inteles :)

PropPayouts Dashboard este o platformă instituțională de trading și management pentru Spot Gold (XAUUSD), construită pentru a îndeplini cerințele stricte ale firmelor de tip prop-trading (ex: FTMO). Sistemul integrează feed-uri de preț în timp real prin cTrader Open API, analiză AI bazată pe Smart Money Concepts (SMC), simulare avansată de risc (Monte Carlo), motor de copy-trading cu reguli de protecție a drawdown-ului și un ecosistem complet de monetizare (abonamente, cursuri, indicatori, live streaming).

## Funcționalități Principale

### 1. Terminal de Trading și Execuție în Timp Real
- **Feed cTrader Live**: Conectare directă la conturi Demo/Live (ex: Pepperstone) pentru prețuri bid/ask, spread, balance, equity și marjă în timp real.
- **Quick Trade**: Execuție rapidă cu shortcut-uri (B/S), calcul dinamic al riscului (SL/TP în pips sau preț), valoare per pip și limitare a lotajului.
- **Market Depth & Order Flow**: Vizualizare DOM (Depth of Market), heatmap de lichiditate, profil de volum (Volume Profile) cu Point of Control (POC) și Value Area, plus bandă de tranzacții (Time & Sales tape).

### 2. Analiză AI și Smart Money Concepts (SMC)
- **Scanner de Tipare SMC**: Detectare automată a Break of Structure (BOS), Change of Character (CHoCH), Fair Value Gaps (FVG), Order Blocks (OB) și zone de lichiditate.
- **Sugestii de Trade FTMO**: Motor care generează setup-uri dimensionate automat pentru a respecta un R:R minim de 1:2 și un risc maxim de 1% per trade, filtrate în funcție de evenimentele macroeconomice.
- **AI Daily Insights**: Briefing zilnic personalizat, analiză de impact a știrilor (CPI, FOMC) și recomandări de ajustare a expunerii înainte de volatilitate ridicată.

### 3. Analitică Avansată și Risk Lab
- **Curba de Equity și Drawdown**: Grafice TradingView Lightweight Charts cu tracking al progresului față de targetul de profit (10%) și limitele de drawdown (5% zilnic, 10% maxim).
- **Simulator Monte Carlo**: 1.000 de simulări de căi de equity pentru a calcula probabilitatea de profit, rata de breakeven și riscul de breach al drawdown-ului maxim.
- **Backtester și Walk-Forward Analysis**: Testare a strategiilor (ex: SMC BOS Continuation) cu optimizare grid search, calculând Profit Factor, Sharpe Ratio și Max Drawdown.
- **Metrici de Performanță**: Distribuția randamentelor, matricea de corelație cross-asset (XAUUSD vs DXY, US10Y, EURUSD, BTCUSD) și heatmap calendaristic al P&L zilnic.

### 4. Copy Trading și Management AUM
- **Profile Master Trader**: Copiere în timp real a strategiilor de XAUUSD cu track record verificat (Win Rate, Max DD, Total P&L).
- **Guardrails Automatizate**: Reguli de auto-execuție conforme FTMO (risc per trade, număr maxim de trade-uri pe zi, oprire la atingerea limitei de pierdere zilnică).
- **Simulator de Comisioane**: Calcul al settlement-ului lunar bazat pe modele de abonament, AUM (Assets Under Management) și High-Water Mark (HWM).

### 5. Live Stream și Automatizare
- **Studio Broadcast 24/7**: Integrare YouTube Live Data API v3, ingest RTMP și overlay-uri browser transparente pentru OBS (grafic preț, P&L sesiune, chat, alerte).
- **Chat Bot și Moderare AI**: Răspunsuri automate la comenzi (!symbol, !pnl, !rules) și moderare a spam-ului prin OpenRouter.

### 6. Ecosistem de Monetizare
- **Abonamente**: Niveluri Free, Pro ($49/lună) și Elite ($149/lună) cu acces progresiv la date reale, semnale AI și API.
- **Cursuri și Indicatori**: Platformă LMS pentru cursuri (XAUUSD Mastery, SMC, Risk Management) și vânzare de licențe perpetue pentru indicatori TradingView/MT5.
- **Merch Store**: Integrare Printful/Printify pentru articole de branding.

## Structura Proiectului

```text
├── app/                    # Next.js 14+ App Router pages & root layout
│   ├── layout.tsx          # Root layout cu QueryProvider și configurare theme
│   ├── page.tsx            # Dashboard Overview & Live Terminal
│   ├── trading/            # Execution Lab, Volume Profile, DOM, Order Flow
│   ├── signals/            # AI Signals Matrix & Macro Catalyst Schedule
│   ├── copy-trading/       # Master Traders, Copiers Management, HWM Simulator
│   ├── analytics/          # Equity Curve, Underwater Drawdown, Correlation Matrix
│   ├── ai-analysis/        # SMC Pattern Scanner & FTMO Trade Suggestion
│   ├── risk-lab/           # Quantitative Risk & Monte Carlo Simulator
│   ├── backtester/         # Grid Search & Walk-Forward Analysis
│   ├── ai-insights/        # Daily Briefing & News Impact Analyzer
│   ├── live-stream/        # YouTube Broadcast Studio & OBS Overlay Config
│   ├── chat/               # Trading Assistant & AI Chat Interface
│   ├── billing/            # Pricing Plans, Affiliate, Invoices
│   ├── courses/            # LMS Video Modules & PDF Guides
│   ├── indicators/         # Premium Pine Script & MT5 EA Listings
│   ├── merch/              # Print-on-demand Storefront
│   └── settings/           # cTrader API Credentials, Risk Limits, Preferences
├── components/
│   ├── charts/             # EquityCurveChart, MarketDepth, CorrelationMatrix
│   ├── dashboard/          # LivePrice, QuickTrade, PositionsTable
│   ├── analysis/           # InsightsDashboard, MarketAnalysisView
│   ├── copy-trading/       # TraderApplication, MyCopyTrades, CommissionModel
│   ├── livestream/         # ObsStreamOverlay, LivePolls, Reactions, QA
│   └── ui/                 # Radix UI primitives, Cards, Buttons, Modals
├── hooks/                  # useTradingStore, useDataTable, useMarketStream
├── lib/
│   ├── ctrader.ts          # cTrader Open API Manager (quotes, candles, account)
│   ├── api.ts              # API client with fallback logic (cTrader -> Binance)
│   ├── aiAnalysis.ts       # OpenRouter integration for SMC synthesis
│   ├── monteCarlo.ts       # Risk simulation engine
│   └── stripe.ts           # Billing and HWM settlement logic
├── types/                  # Strict TypeScript interfaces for trading & account data
├── server.ts               # Express backend for WebSocket routing, webhooks, and API
├── next.config.js          # Next.js production configuration
├── tailwind.config.js      # Obsidian Dark & Bullion Gold theme tokens
└── tsconfig.json           # Strict TypeScript configuration

## Getting Started

### 1. Instalare dependențe
```bash
npm install
```

### 2. Configurare variabile de mediu
Creează un fișier `.env` în root-ul proiectului:
```env
# cTrader Open API Configuration
CTRADER_CLIENT_ID=your_client_id
CTRADER_CLIENT_SECRET=your_client_secret
CTRADER_ACCESS_TOKEN=your_access_token
CTRADER_REFRESH_TOKEN=your_refresh_token
CTRADER_ACCOUNT_ID=49369476
CTRADER_ENV=demo

# AI & Integrations
OPENROUTER_API_KEY=your_openrouter_key
STRIPE_SECRET_KEY=your_stripe_secret_key
GOCHARTING_WEBHOOK_TOKEN=your_webhook_token

# Server Configuration
PORT=3002
NEXT_PUBLIC_API_URL=http://localhost:3002
```

### 3. Rulare în mediu de dezvoltare
```bash
npm run dev
```

### 4. Build pentru producție
```bash
npm run lint
npm run build
```

## Tech Stack

- **Framework**: Next.js 14+ (App Router), React 18/19, TypeScript (strict mode)
- **Styling**: Tailwind CSS, custom Obsidian Dark & Bullion Gold palette,︆ Inter + JetBrains Mono
- **Charting**: lightweight-charts (TradingView), recharts
- **State & Data**: zustand, @tanstack/react-query, axios
- **Backend & Real-time**: Node.js, Express, WebSocket (tick streaming), Socket.IO
- **Integrations**: cTrader Open API,⁬ OpenRouter AI, Stripe API, YouTube Data API v3,︇ GoCharting Webhooks
- **UI Components**: @radix-ui/react-*, lucide-react, framer-motion
```

