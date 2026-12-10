# Getting Started

Welcome to **AurumDesk XAUUSD**, an institutional Spot Gold trading, copy-trading, and AI signal intelligence terminal. Follow this guide to configure your account, connect live market telemetry, execute your first order, and enable real-time price alerts.

## Account Creation

Create your trader workspace in under two minutes with mandatory security protections built in from day one.

1. Open **Sign In** from the top-right account menu or click **Create Account**.
2. Enter your full name, trader handle, work email, and a strong passphrase (at least 8 characters with uppercase, lowercase, digits, and symbols).
3. Verify your email address using the one-time 6-digit verification code.
4. Enable **Two-Factor Authentication (TOTP)** immediately under **Settings -> Security & Compliance**. Traders with active execution privileges are required to keep 2FA enabled before placing live orders above `$1,000` notional value.

```typescript
// Example: Programmatic health & session check against AurumDesk REST API v1
const res = await fetch('/api/v1/security/status', {
  credentials: 'include',
});
const status = await res.json();
console.log(status);
```

## Dashboard Overview

The main **Dashboard** organizes Spot Gold execution into four synchronized panels so you never lose sight of margin or price structure:

- **Live Spot Gold Header**: Real-time `XAUUSD` Bid/Ask spread streaming via WebSocket (anchored to institutional cTrader Open API quotes around `$3,705.00`).
- **Interactive Candlestick Chart**: Multi-timeframe (`1m`, `5m`, `15m`, `1H`, `4H`, `1D`, `1W`) chart with EMA, Volume Profile, and Smart Money Concept (SMC) order blocks.
- **Account Telemetry Card**: Displays Balance, Equity, Unrealized P&L, Margin Level, and FTMO daily/overall drawdown utilization.
- **Quick Trade Ticket & Active Positions**: One-click order entry alongside live lot size, Stop Loss, and Take Profit management.

## First Trade

Execute your first paper or connected cTrader demo trade directly from the **Quick Trade** panel or the dedicated **Trading** view:

1. Confirm your active instrument is **XAUUSD** in the top symbol switcher.
2. Choose **MARKET**, **LIMIT**, or **STOP** order type.
3. Set position volume in standard lots (`0.01` micro lot = 1 troy ounce; `1.00` standard lot = 100 troy ounces).
4. Enter protective **Stop Loss** and **Take Profit** levels—verify your Risk/Reward ratio is at least `1:2`.
5. Click **BUY** or **SELL** and confirm the 2FA step if order notional value exceeds `$1,000`.

## Setting Up Alerts

Never miss a key London or New York liquidity sweep:

- Click the **Alert Bell (+)** icon in the top navigation bar.
- Select **Price Crosses Above**, **Price Crosses Below**, or **Spread Spike** condition.
- Toggle sound notifications, in-app toast banners, or webhook delivery to Slack/Discord.
- Review active triggers anytime inside **Settings -> Alert Preferences**.
