# Frequently Asked Questions

Answers to common questions about Spot Gold pricing, broker connectivity, FTMO risk discipline, and troubleshooting.

## Common Questions

### Why is Spot Gold priced around $3,705 instead of older demo levels?
AurumDesk anchors live market feeds directly to current institutional XAUUSD pricing via the connected **cTrader Open API** stream (with Spot Gold calibrated to live `$3,705.00` range benchmarks when running standalone offline simulation).

### Can I trade with a demo account before risking real funds?
Yes. Every new workspace starts with a full paper/demo execution desk synced to `CTRADER_ENV="demo"`. You can test Market/Limit orders, backtest signals, and configure Copy Trading risk multipliers without financial risk.

### Why did an order ask for a 2FA verification code?
Security hardening requires fresh **2FA confirmation** on any authenticated order whose notional value exceeds `$1,000` (e.g., `0.01` lot of XAUUSD at `$3,705` has `$3,705` notional value). Enable TOTP once under **Settings -> Security & Compliance** and enter your 6-digit authenticator code during checkout/execution.

### Are AI Signals or Live Stream callouts financial advice?
No. All AI Signals, Chat analysis, and live stream setups are educational and analytical market perspectives only. Always verify Stop Loss levels and position sizing against your personal risk tolerance.

## Troubleshooting

### Live prices stopped updating (`Disconnected` badge)
1. Check your network connection and verify port `3000` / WebSocket `/ws` proxy upgrade is allowed on your firewall or Nginx config.
2. Open **Settings -> Broker & API Integration** and verify your cTrader Access Token has not expired (or enter a valid Refresh Token so the backend renews it automatically).
3. Refresh the workspace; batched 100ms WebSocket reconnection resumes automatically within `1.5` seconds.

### Account locked after failed login attempts
For brute-force defense, accounts automatically lock for `15 minutes` after **5 consecutive failed password or 2FA attempts**. Wait for the cooldown timer shown on the login banner or contact an administrator to reset lockout state.

### "IP Address Not Whitelisted" error when placing trades
If you configured a **Trading IP Whitelist** in Settings and your ISP rotated your dynamic IPv4 address, update your allowed IP or CIDR range under **Settings -> Security & Compliance** before submitting orders.

## Contact Support

Need help with broker API keys, billing invoices, or trader verification?

- **Trading Desk & Technical Support**: `imurgescu.sergiu@gmail.com` (Mon–Fri, `07:00–20:00 UTC`)
- **Security & Account Recovery**: Include your registered trader handle and timestamp (never share passwords, private API secrets, or 2FA recovery keys).
- **Platform Status & Incidents**: Inspect `/api/v1/security/status` or check operational health logs via `scripts/monitoring.sh`.
