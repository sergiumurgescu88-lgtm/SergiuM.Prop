# AI Signals Guide

AurumDesk combines quantitative price action, multi-timeframe technical indicators, and macroeconomic event bias into structured XAUUSD trade signals.

## Understanding Signals

Every generated setup inside the **Signals** hub and **AI Analysis** console includes clear execution coordinates:

- **Directional Bias**: `BUY` (bullish expansion) or `SELL` (bearish distribution), tagged by primary session (`Asia`, `London`, or `New York`).
- **Entry Zone**: Optimal limit or market trigger price anchored to liquidity sweeps or Fair Value Gaps.
- **Stop Loss (Invalidation)**: Exact structural level where the thesis breaks.
- **Take Profit Targets (TP1 / TP2)**: Staged exits targeting `1:2` and `1:3+` Risk-to-Reward multiples.

## Confidence Scores

Confidence percentages (`0%` – `100%`) aggregate five weighted quantitative inputs—never arbitrary guesses:

| Confidence Band | Interpretation | Suggested Desk Action |
| --- | --- | --- |
| `85% – 100%` | High multi-timeframe confluence (HTF trend + SMC sweep + RSI/MACD alignment) | Standard `1.0%` risk allocation |
| `70% – 84%` | Moderate confluence with partial session resistance | Reduced `0.5%` risk or wait for pullback |
| `< 70%` | Conflicting timeframes or pre-FOMC chop | Observe only; avoid forced entries |

## Backtesting Signals

Validate signal rules against historical Spot Gold candles before risking capital:

1. Navigate to **Backtester** from the left sidebar.
2. Select your strategy preset (`SMC Liquidity Sweep`, `EMA Crossover Momentum`, or `London Breakout`), timeframe (`15m`, `1H`, `4H`), and stop/target parameters.
3. Click **Run Backtest** to inspect historical Net Profit, Win Rate, Max Drawdown, Profit Factor, and Monte Carlo variance curves in **Risk Lab**.

## Setting Alerts

Configure instant notifications when high-confidence signals publish:

- Enable **High-Confidence Signal Alerts (`>= 80%`)** under **Settings -> Alert Preferences**.
- Pair audio chimes with browser notifications so you catch London Open (`07:00 UTC`) and NY Open (`13:30 UTC`) triggers in real time.
- Use **Trading Chat** to ask the desk assistant for live signal context (`Analyze XAUUSD 15m setup and suggest a 1% risk trade`).
