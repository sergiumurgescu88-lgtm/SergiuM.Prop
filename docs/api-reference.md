# API Reference

Integrate external trading scripts, automated monitoring probes, and analytics pipelines with the AurumDesk **REST API v1** and **WebSocket** stream.

## Base URL & Authentication

All v1 endpoints share the `/api/v1` prefix over HTTPS in production:

- **Cookie Sessions**: Browser sessions authenticate automatically via `HttpOnly`, `SameSite=Lax` JWT access cookies (`15 min` expiry) and refresh cookies (`7 days`).
- **CSRF Protection**: State-changing (`POST`, `PUT`, `PATCH`, `DELETE`) requests from browser origins validate `Origin`/`Referer` headers and CSRF tokens.
- **Rate Limits**: `100 requests / min` per IP on general API routes, `10 requests / 15 min` per IP on auth endpoints, and `1,000 requests / hour` per authenticated user.

```bash
# Check API & security engine health
curl -sS https://your-domain.com/api/v1/security/status
```

## Market Data Endpoints

### `GET /api/v1/market/quote`
Returns the latest `XAUUSD` Bid, Ask, Mid, Spread, and 24-hour high/low metrics sourced from cTrader Open API or the synchronized spot feed.

```bash
curl -sS "https://your-domain.com/api/v1/market/quote?symbol=XAUUSD"
```

```json
{
  "symbol": "XAUUSD",
  "bid": 3704.88,
  "ask": 3705.12,
  "mid": 3705.00,
  "spread": 0.24,
  "change24h": 21.8,
  "changePercent24h": 0.59,
  "high24h": 3716.40,
  "low24h": 3684.20,
  "timestamp": 1796943180000
}
```

### `GET /api/v1/candles`
Fetches OHLCV historical candles for charting and client backtesting.

| Query Param | Type | Allowed Values | Default |
| --- | --- | --- | --- |
| `symbol` | string | `XAUUSD` | `XAUUSD` |
| `timeframe` | string | `1m`, `5m`, `15m`, `1H`, `4H`, `1D`, `1W` | `15m` |
| `count` | number | `20` – `500` | `160` |

## Authentication & Security Endpoints

| Method & Path | Purpose | Auth Required |
| --- | --- | --- |
| `POST /api/v1/auth/register` | Register trader account (bcrypt cost 12) | Public |
| `POST /api/v1/auth/login` | Authenticate + optional 2FA challenge | Public |
| `POST /api/v1/auth/refresh` | Rotate short-lived JWT access cookie | Refresh Cookie |
| `POST /api/v1/auth/2fa/setup` | Generate RFC 6238 TOTP secret | Bearer / Cookie |
| `POST /api/v1/auth/2fa/enable` | Verify 6-digit code & activate mandatory 2FA | Bearer / Cookie |
| `PUT /api/v1/security/ip-whitelist` | Update allowed trading IPv4/CIDR rules | Bearer / Cookie |
| `GET /api/v1/gdpr/export` | Export full JSON archive (GDPR Art. 20) | Bearer / Cookie |
| `DELETE /api/v1/gdpr/account` | Permanent right-to-erasure purge (GDPR Art. 17) | Bearer / Cookie |

```typescript
// TypeScript example: Execute protected trade order with Zod-validated payload
const response = await fetch('/api/v1/trades', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    symbol: 'XAUUSD',
    side: 'BUY',
    type: 'MARKET',
    volumeLots: 0.20,
    stopLoss: 3697.50,
    takeProfit: 3720.00,
    totpCode: '482910',
  }),
});
if (!response.ok) {
  throw new Error(await response.text());
}
const execution = await response.json();
```

## WebSocket Live Stream (`/ws`)

Connect to `wss://your-domain.com/ws` for real-time Spot Gold ticks and batched quote frames:

```json
{
  "type": "quote",
  "data": {
    "symbol": "XAUUSD",
    "bid": 3704.92,
    "ask": 3705.16,
    "mid": 3705.04,
    "timestamp": 1796943185250
  }
}
```
