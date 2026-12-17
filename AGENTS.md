# FTMO 10k Trading System - Knowledge Base

## 💰 STATUS CONT FTMO (LIVE)
- Balance: $10,033.71
- Equity: $10,033.71
- Profit Target Phase 1: $1,000
- Progres curent: $33.71 (3.4%)
- Trading Days: 1 / 4 (minim necesar)
- Daily Loss Limit: $500
- Max Loss Total: $1,000
- Lot Size: 0.05 (1% risc = $100/trade)

## 📊 STRATEGIA VALIDATĂ (Backtest 96 trade-uri, PF 3.24)
- Timeframe: M15
- Strategy: SMC BOS Continuation
- Fast EMA: 9
- Slow EMA: 21
- Stop Loss: 200 pips ($20 pe Gold)
- Take Profit: 400 pips ($40 pe Gold)
- R:R: 1:2
- Win Rate: 62.5%
- Profit Factor: 3.24
- Max Drawdown: -5.08%

## 🖥️ WORKFLOW 4 ECRANE
- ECRAN 1: sergiugold.online (Dashboard + FTMO Panel + Executor)
- ECRAN 2: GoCharting XAUUSD 15m (EMA 9/21 + VWAP + CRT Pattern)
- ECRAN 3: GoCharting GC1! (Footprint + Delta + CVD)
- ECRAN 4: cTrader + FTMO App (execuție)

## ✅ CHECKLIST CONFIRMARE (Scor 0-5)
### Setup BUY:
- [ ] EMA 9 peste EMA 21 (+1)
- [ ] CRT H1 Bullish Solid (+1)
- [ ] CRT M15 Bullish Solid (+1)
- [ ] Preț peste VWAP (+1)
- [ ] Footprint GC1! Delta pozitiv + numere verzi mari (+1)

### Scor acțiune:
- 5/5: BUY 0.05 lot (agresiv)
- 4/5: BUY 0.03 lot (standard)
- 3/5: BUY 0.02 lot (conservator)
- ≤2/5: NU INTRI

## 🛡️ MANAGEMENT TRADE
- La +1R (+$100 profit): Mută SL la Breakeven
- La TP1 (+200 pips = +$200): Închide 50% poziție
- La TP2 (+400 pips = +$400): Închide restul
- NU mări lotul până nu treci Phase 1
- Max 2-3 trade-uri/zi

## ⚠️ REGULI FTMO
- Daily Loss $500 = 5 trade-uri pierzătoare la lot 0.05
- Max Loss $1,000 = challenge terminat
- Minim 4 zile de trading
- Fără trading 30 min înainte/după știri High Impact (CPI, FOMC, NFP)
- Weekend: NU ținem poziții deschise

## 🔧 INFRASTRUCTURĂ
- Server: srv1595784 (Ubuntu 24.04)
- Proiect: /root/SergiuM.Prop
- Server: Node.js pe port 3004 (PM2: sergiugold-server)
- Frontend: /var/www/sergiugold.online
- Endpoint-uri: /api/ctrader/status, /api/ftmo/status, /api/signals


## 👁️ CUM CITEȘTI FOOTPRINT (GC1! 15m) — Simplu

### Regula #1: DELTA (stânga-sus pe chart)
- Vezi "Buy Vol" și "Sell Vol"
- **Sell Vol > Buy Vol** → Delta NEGATIV → 🔴 Bearish (bun pentru SELL)
- **Buy Vol > Sell Vol** → Delta POZITIV → 🟢 Bullish (bun pentru BUY)
- Diferența mare (>30%) = semnal puternic

### Regula #2: LUMÂNAREA CURENTĂ
- Numere ROȘII mari în lumânare = vânzători agresivi
- Numere VERZI mari în lumânare = cumpărători agresivi
- Dacă roșu > verde în ultima lumânare → presiune de vânzare

### Regula #3: PREȚ vs VWAP
- Preț SUB VWAP → bias BEARISH (caută SELL)
- Preț PESTE VWAP → bias BULLISH (caută BUY)

### Regula #4: SCORE FOOTPRINT (0-3)
- Delta în direcția trade-ului: +1
- Ultima lumânare confirmă: +1
- Preț față de VWAP confirmă: +1
- **3/3 Footprint + 2/2 EMA+CRT = 5/5 → intră cu 0.05**
- **2/3 Footprint + 2/2 EMA+CRT = 4/5 → 0.03**
- **≤1/3 Footprint = NU INTRA (indiferent de EMA/CRT)**

### Exemplu real:
- Buy Vol: 256, Sell Vol: 410 → Delta negativ ✅ pentru SELL
- Ultima lumânare: 138 roșu vs 115 verde → vânzători domină ✅
- Preț 3,691.8 SUB VWAP 3,693.2 → bearish ✅
- **Scor: 3/3 → SELL 0.05 lot confirmat**
