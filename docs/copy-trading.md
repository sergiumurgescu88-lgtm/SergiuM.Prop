# Copy Trading Guide

Mirror vetted XAUUSD portfolio managers automatically with granular lot scaling, equity drawdown stops, and transparent performance tracking.

## How to Find Traders

Open **Copy Trading** from the sidebar to browse the verified leaderboard. Evaluate signal providers across four primary institutional criteria rather than chasing short-term return spikes:

- **Maximum Drawdown**: Favor traders holding historical equity drawdowns under `8%`.
- **Profit Factor & Sharpe Ratio**: Consistent edge exhibits Profit Factor `>= 1.6` across at least 90 trading days.
- **Monthly Equity Consistency**: Inspect the smooth slope of the equity curve and average trade holding duration.
- **Verified Desk Status**: Look for funded/audited track records with live cTrader or institutional desk execution.

## Setting Up Copy Trading

Connect to a strategy in four steps:

1. Open a trader's profile and click **Start Copying**.
2. Choose an allocation mode:
   - **Proportional Equity**: Scales lot sizes automatically based on `Your Allocated Balance / Master Balance`.
   - **Risk Multiplier (`0.25x` – `2.0x`)**: Adjust aggressiveness relative to the leader's position risk.
   - **Fixed Lot Size**: Copies every trade at a constant lot size (for example, `0.10` lots) regardless of leader volume.
3. Enable **Reverse / Mirror SL & TP** so all protective stops replicate instantaneously.
4. Confirm allocation terms and activate replication.

## Managing Risk

Protect your account against sudden losing streaks or correlation spikes:

- **Daily Loss Pause**: Automatically halts copying if mirrored positions lose more than `3%`–`5%` in a single UTC session.
- **Max Open Copied Lots**: Cap simultaneous exposure (for example, max `1.50` total XAUUSD lots across all copied leaders).
- **Equity Stop-Out Floor**: Disconnects and flattens mirrored trades automatically if your allocated copy-subaccount equity drops below your defined floor.

## Monitoring Performance

Track active leaders from **My Copy Trades**:

- View live open mirrored positions, entry slippage in milliseconds, and net profit after high-water-mark performance fees.
- Pause, scale down your multiplier, or close mirrored positions anytime without waiting for the lead trader to exit.
- Leaders applying to offer strategies can track follower AUM and monthly payouts inside **Trader Desk**.
