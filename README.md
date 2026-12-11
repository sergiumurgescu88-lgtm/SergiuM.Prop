‭# PropPayouts Dashboard

**PropPayouts Dashboard** este o platformă instituțională de trading și management pentru Spot Gold (XAUUSD), construită pentru a îndeplini cerințele stricte ale firmelor de tip prop-trading (ex: FTMO). Sistemul integrează feed-uri de preț în timp real prin cTrader Open API, analiză AI bazată pe Smart Money Concepts (SMC), simulare avansată de risc (Monte Carlo), motor de copy-trading cu reguli de protecție a drawdown-ului și un ecosistem complet de monetizare (abonamente, cursuri, indicatori, live streaming și merch).

---

## Funcționalități Principale (pe Module)

### 1. Dashboard
- **Feed cTrader Live**: Prețuri bid/ask, spread, balance, equity și marjă în timp real (ex: cont Pepperstone Demo/Live).
- **Quick Trade**: Execuție rapidă cu shortcut-uri (B/S), calcul dinamic al riscului (SL/TP în pips sau preț), valoare per pip și limitare a lotajului.
- **Prezentare Cont**: Tracking al zilelor de trading, P&L zilnic și general, progres target profit (10%) și limită drawdown (5% zilnic / 10% maxim).
- **Curba de Equity pe 30 de Zile**: Grafic cu target FTMO și regiune de drawdown.
- **Semnale AI Recente**: Setup-uri XAUUSD cu niveluri de intrare, SL, TP1/TP2 și scor de încredere (Confidence %).

### 2. Trading (Execution & Structure Lab)
- **Volume Profile & Value Area (70%)**: Suprapunere orizontală volum-la-preț cu Point of Control (POC) și limitele Value Area (VAH/VAL).
- **Market Depth Chart**: Lichiditate cumulativă bid/ask pentru plasarea ordinelor limită direct din grafic.
- **Live Order Flow**: Bandă de tranzacții (Time & Sales) cu agresor tape, filtrare pe loturi și calcul notional.
- **DOM Heatmap & Depth Ladder**: Vizualizarea adâncimii pieței și a pool-urilor de lichiditate (>72% concentrație).
- **Open Positions Ledger**: Tabel instituțional filtrabil și sortabil pentru expunere și execuție bulk.

### 3. Signals
- **AI Signals Matrix**: Setup-uri multi-target cu atribuirea ratei de succes (Hit Rate TP1/TP2) și R:R mediu.
- **XAUUSD Macro Catalyst Schedule**: Calendar economic pentru randamente USD, inflație și evenimente bancare centrale, cu clasificarea impactului (High/Medium/Low) și bias-ul pentru aur.

### 4. Copy Trading
- **Verified Master Traders**: Profile detaliate (Win Rate, Max DD, Total P&L) pentru strategii instituționale de XAUUSD.
- **Connected Copy Traders**: Managementul followerilor, AUM copiat, setări de risc per trade și status (Active/Paused).
- **Automated Copy Trading Rules**: Auto-execuție pentru setup-uri >75% încredere, cu guardrails FTMO (Daily Loss Cap 5%, Max Drawdown 10%).
- **High-Water Mark & AUM Fee Simulator**: Calcul al settlement-ului lunar Stripe pe modele Performance (20% HWM), Subscription sau Hybrid (AUM Base + 12% HWM).

### 5. Analytics
- **Account Equity Curve & Drawdown**: Grafice TradingView Lightweight Charts (scală lineară/logaritmică) cu benchmark FTMO.
- **Underwater Drawdown Analysis**: Adâncime peak-to-trough, cea mai lungă perioadă sub apă și Recovery Factor.
- **Trade Performance by Hour**: Atribuirea performanței pe sesiuni (bar chart și polar radar view).
- **Daily P&L Calendar Heatmap**: Intensitatea sesiunilor pe zile, cu cele mai bune/proaste zile și medie zilnică.
- **Trade Return Distribution**: Histogramă a randamentelor (-5% la +5%) cu skewness și kurtosis.
- **Cross-Asset Correlation Matrix**: Matrice de corelație Pearson (XAUUSD vs EURUSD, BTCUSD, XAGUSD, DXY) și scatter plot cu regresie liniară OLS.
- **Monte Carlo Risk Engine**: 1.000 de simulări pentru probabilitatea de atingere a targetului și risc de breach al drawdown-ului.
- **Trade History & Execution Journal**: Istoric filtrabil al tranzacțiilor închise cu P&L realizat, Profit Factor și Max Intraday Drawdown.

### 6. AI Analysis
- **AI Market Analysis & SMC Pattern Scanner**: Detectare automată BOS, CHoCH, FVG, Order Blocks și Liquidity Pools cu scor de probabilitate.
- **Key Support & Resistance Levels**: Zone puternice de suport/rezistență și pivot de echilibru.
- **FTMO Trade Suggestion Engine**: Generare de setup-uri dimensionate (max 1% risc, min 1:2 R:R) cu filtrare macro.

### 7. Risk Lab
- **Quantitative Risk & Monte Carlo Simulator (1.000 Trades)**: Validare risc exact în dolari, rată breakeven, probabilitate de profit/pierdere și distribuția drawdown-ului maxim (P95).
- **Trade Payoff & Expectancy Profile**: Vizualizare grafică a pierderii maxime (1R), valorii așteptate și profitului target (1.92R).

### 8. Backtester
- **Backtest Simulator, Grid Search & Walk-Forward Lab**: Testarea strategiilor (ex: SMC BOS Continuation) cu parametri optimizabili (EMA, SL/TP pips, capital, risc).
- **Metrici**: Total Return, Final Equity, Win Rate, Profit Factor, Max Drawdown, Sharpe Ratio.
- **Trade List**: Jurnal detaliat al fiecărei tranzacții simulate (ID, Side, Entry/Exit, Lots, R, P&L).

### 9. AI Insights
- **AI Daily Insights & Personalized Coaching**: Briefing zilnic (ex: "Bullion Holds Higher-Low Structure Ahead of US CPI"), niveluri cheie și recomandări personalizate de execuție.
- **News Impact Analyzer**: Analiza reacției pieței la date macro (ex: Core CPI, FOMC) cu sugestii de ajustare a dimensiunii poziției (Reduce Size 50%).

### 10. Live Stream
- **24/7 YouTube Broadcast Studio**: Control API v3, ingest RTMP, status broadcast, sănătatea stream-ului și program de remindere.
- **OBS Stream Overlay (1920x1080)**: Sursă browser transparentă sincronizată pe `/ws/livestream` cu widget-uri configurabile (XAUUSD Chart, Session P&L, Active Positions, Live Chat, Alerts, Polls, Q&A, Leaderboard).
- **Unified Multi-Platform Live Chat Feed**: Relay pentru YouTube, Twitch, Facebook & TikTok cu comenzi automate (!symbol, !pnl, !rules, !ask, !giveaway) și moderare AI OpenRouter.

### 11. Trading Chat
- **Trading Assistant**: Interfață de chat dedicată pentru întrebări despre niveluri XAUUSD, risc sau setup-uri, cu istoric exportabil și context de piață în timp real.

### 12. Plans & Billing
- **Membership Plans & Desk Monetization Hub**: Niveluri Free, Pro ($49/lună) și Elite ($149/lună) cu facturare lunară/anuală (-20%).
- **Feature Comparison**: Tabel detaliat al permisiunilor (Active Positions, Market Data Feed, AI Signals, Copy Trading, API Access, White-Label).
- **Billing Portal & Affiliate (20%)**: Gestionarea facturilor și a programului de afiliere.

### 13. Courses
- **Institutional Trading Courses & Academy**: Platformă LMS (Self-Hosted, Teachable, Thinkific Ready) cu module video HD, ghiduri PDF și sesiuni Live Q&A.
  - *XAUUSD Mastery* ($299)
  - *Smart Money Concepts* ($199)
  - *Risk Management* ($99)

### 14. Indicators & Merch Store
- **Premium Indicators**: Licențe perpetue cu update-uri lifetime pentru TradingView Pine Script v5 și MT4/MT5 EAs (SMC Liquidity-Imbalance Scalper, Supply & Demand Zones, Wyckoff VSA).
- **Merch Store**: Integrare Printful/Printify POD pentru Hoodies, T-Shirts, Trading Journals, Mugs și Stickers (Colecția "96% Funding Rate").

### 15. Settings
- **cTrader Open API Live Feed**: Configurare Client ID, Client Secret, Access/Refresh Token, Account ID și mediu (Demo/Live).
- **Execution & Feed Preferences**: Setări volum implicit, risc maxim, endpoint-uri WebSocket/REST și temă vizuală (Obsidian Dark cu accente Bullion Gold).

---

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

