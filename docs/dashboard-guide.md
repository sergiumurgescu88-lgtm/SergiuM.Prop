# Dashboard Guide

Your AurumDesk workspace keeps live market quotes, equity telemetry, charting, and execution synchronized on a single low-latency screen.

## Workspace Navigation

Use the collapsible left sidebar (240px expanded, 64px compact) to switch instantly between workspace modules without dropping live WebSocket quotes:

| Module | Primary Purpose | Keyboard & Preload Behavior |
| --- | --- | --- |
| **Dashboard** | Spot Gold overview, Quick Trade, PnL gauge | Instant preload on hover |
| **Trading** | Full depth heatmap, DOM ladder, SMC chart | Heavy chart chunk lazy-loaded |
| **Signals** | AI directional bias & macro calendar | Live confidence filtering |
| **Copy Trading** | Verified trader directory & risk multipliers | Real-time equity allocation |
| **AI Analysis** | Multi-timeframe technical confluence | On-demand LLM narrative |
| **Backtester** | Strategy replay with equity & Sharpe output | Runs client-side simulations |
| **Live Stream** | Studio broadcast, chat commands & live copy | Synchronized low-latency feed |

## Live Price & Ticker Tape

The top bar symbol switcher and continuous ticker tape monitor `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, and `XAGUSD`. WebSocket frames buffer and batch UI updates at 100ms intervals so high-volatility CPI or FOMC releases remain smooth without frame drops.

## Account Overview & PnL Gauge

Monitor real-time equity health in tabular monospace precision:

- **Balance**: Settled closed-trade capital in account currency (`USD` or `EUR` converted automatically from connected broker accounts).
- **Equity**: `Balance + Unrealized P&L` updated on every spot tick.
- **Free Margin**: Available collateral (`Equity - Margin Used`). Keep Margin Level well above `200%`.
- **PnL Gauge**: Visual daily progress meter against your `$5,000` (5%) daily drawdown ceiling and profit target.

## Active Positions Table

Manage open trades inline:

- Sort by unrealized net P&L, lot volume, or entry time.
- Edit **Stop Loss** or **Take Profit** directly on open tickets.
- Close individual positions or switch to **Swipe Cards** mode in the **Trading** terminal on tablet/mobile screens.
