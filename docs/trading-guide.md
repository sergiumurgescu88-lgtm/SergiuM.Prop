# Trading Guide

Learn how spot gold pricing, order execution, P&L calculation, institutional risk limits, and technical indicators work inside AurumDesk.

## How to Place Trades

AurumDesk supports three execution modes tailored to Spot Gold volatility:

- **Market Order**: Executes immediately at current **Ask** (for Buy) or **Bid** (for Sell) liquidity. Ideal for momentum breakouts during London/NY overlaps.
- **Limit Order**: Rests below market (Buy Limit) or above market (Sell Limit) to fill at Discount/Premium order blocks with zero positive slippage.
- **Stop Order**: Triggers once price breaks a liquidity high/low (Buy Stop / Sell Stop).

```json
{
  "symbol": "XAUUSD",
  "side": "BUY",
  "type": "LIMIT",
  "volumeLots": 0.25,
  "limitPrice": 3698.50,
  "stopLoss": 3691.00,
  "takeProfit": 3718.00
}
```

## Understanding P&L

Spot Gold (`XAUUSD`) contracts represent **100 troy ounces per 1.00 standard lot**. A `$1.00` move in Spot Gold equals:

| Lot Size | Contract Size | Value per `$0.10` Tick | Value per `$1.00` Move |
| --- | --- | --- | --- |
| `0.01` | 1 oz | `$0.10` | `$1.00` |
| `0.10` | 10 oz | `$1.00` | `$10.00` |
| `0.50` | 50 oz | `$5.00` | `$50.00` |
| `1.00` | 100 oz | `$10.00` | `$100.00` |

Net P&L always deducts round-trip commission and overnight swap financing (`Net PnL = Gross Price Move + Swap - Commission`).

## Risk Management

Institutional gold desks survive volatility by enforcing strict mathematical loss boundaries before clicking Buy or Sell:

1. **1% Standard Risk Rule**: On a `$100,000` desk account, cap risk at `$1,000` per setup. With a `$7.50` Stop Loss (`75` pips), maximum volume is `1000 / (7.50 * 100) = 1.33 lots`.
2. **FTMO Drawdown Guardrails**: Never exceed **5% Daily Loss** (`$5,000`) or **10% Maximum Overall Drawdown** (`$10,000`).
3. **High-Value Order Protection**: Orders exceeding `$1,000` notional require valid TOTP 2FA verification when trading from live/authenticated accounts.
4. **Macro Release Discipline**: Check the **Macro Calendar** before CPI, NFP, or FOMC announcements when XAUUSD spreads widen rapidly.

## Using Indicators

Combine chart structure overlays with momentum telemetry in the **Trading** workspace:

- **EMA 50 & EMA 200**: Dynamic trend slope and pullback equilibrium.
- **RSI (14)**: Divergence detection near daily liquidity highs/lows (`>70` overbought / `<30` oversold).
- **Volume Profile & Market Structure (SMC)**: Toggle **Break of Structure (BOS)**, **Fair Value Gaps (FVG)**, and Point of Control (POC) volume nodes in the Execution & Structure Lab below the main chart.
