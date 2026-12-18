# FTMO 10k Trading System - Knowledge Base

## 💰 STATUS CONT FTMO (LIVE)
- Balance: $10,261.44
- Equity: $10,272.93
- Profit Target Phase 1: $1,000
- Progres curent: $33.71 (3.4%)
- Trading Days: 3 / 4 (minim necesar)
- Daily Loss Limit: $500 (folosit: $73.09)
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


---

## 🏗️ 6. ARHITECTURA PROIECTULUI

### Statistici:
- **265 fișiere** TypeScript/TSX
- **64,607 linii de cod**
- **239 MB** (fără node_modules)
- **31 pagini** funcționale
- **124 componente** reutilizabile
- **50 fișiere lib** logică backend
- **46 endpoint-uri API** API

### Structura directoarelor:
- app/ (31 pagini Next.js + 50 API routes)
- components/ (124 componente: layout, dashboard, widgets, charts, chat, realtime, livestream, visualizations, ui, forms, tables, modals)
- lib/ (50 fișiere lib: aiChat 42KB, ctrader 32KB, copyTrading 44KB, livestreamStore 39KB, backtestEngine 25KB, strategyExecutor 12KB, indicators 9KB, websocket 20KB, patternRecognition 16KB)
- contexts/ (AuthContext)
- AGENTS.md (acest fișier)
- SOUL.md (personalitatea Hermes)

### Fișiere cheie modificate azi:
- lib/aiChat.ts (42 KB) — Trading Assistant, FTMO-aligned, haiku-5.5
- lib/aiAnalysisService.ts (22 KB) — AI analysis, EMA9/21
- lib/aiProvider.ts (6 KB) — fallback haiku-5.5
- lib/tradeSuggestions.ts (8 KB) — FTMO lot cap 0.05
- lib/strategyExecutor.ts (12 KB) — EMA 9/21 + SMC BOS
- components/widgets/FtmoProgress.tsx — panou FTMO
- components/widgets/QuickTrade.tsx — lot cap 0.05

### Endpoint-uri API principale:
- /api/ftmo/status — date FTMO
- /api/ctrader/account — cont cTrader
- /api/signals — semnale AI
- /api/chat/send, /api/chat/history — Trading Chat
- /api/ai/trade-suggestions, /api/ai/market-analysis — AI
- /api/copy-trading/* — Copy Trading
- /api/livestream/* — Livestream (13 endpoint-uri)
- /api/billing/*, /api/webhooks/stripe — Billing
- /api/auth/* — Auth (login, register, refresh)

### Procese PM2 pe server:
- sergiugold-server (port 3004) — MAIN
- amx-backend, amx-prediction
- aditrade-server, dodotrade, sergiubtc-server
- sergiumind-dashboard, sergiumind-server
- societybot-backend, societybot-prediction
- studio20-frontend, qlib-service

### Infrastructură:
- Server: srv1595784 (Ubuntu 24.04), IP: 187.77.64.99
- Proiect: /root/SergiuM.Prop
- Frontend: /var/www/sergiugold.online
- Git: github.com/sergiumurgescu88-lgtm/SergiuM.Prop
- Node: v20.20.2, Python: 3.12.3
- PM2 + Nginx reverse proxy

---

## 🤖 7. CUM RĂSPUNDE HERMES

### Trading: verifică checklist 5/5, dă BUY/SELL/NU INTRA cu lot+SL+TP
### Cod: referă fișier exact + linie, explică, sugerează fix
### Arhitectură: secțiunea 6 de mai sus
### Ton: concis, emoji-uri (✅❌⚠️🎯🚀), FĂRĂ "poate/cred/sper"

---

## 🔧 8. TROUBLESHOOTING

### Server crash:
pm2 logs sergiugold-server --lines 50
pm2 restart sergiugold-server
# Rollback dacă necesar:
git checkout -- lib/aiChat.ts && npm run build && pm2 restart sergiugold-server

### HTTP 502:
curl http://127.0.0.1:3004/api/ftmo/status
# Dacă merge direct → problemă Nginx

### Hermes nu răspunde:
hermes config get model
hermes chat -q "test"

---

## 📝 9. ISTORIC DECIZII 2026-12-17
- Executor LIVE: EMA 9/21, SL 200, TP 400
- Panou FTMO pe 3 pagini
- QuickTrade FTMO-safe (lot cap 0.05)
- GoCharting GC1! Footprint configurat
- Hermes Agent instalat + OpenRouter + claude-haiku-5.5
- Knowledge Base completă (SOUL.md + AGENTS.md)
- Trading Assistant aliniat la FTMO 10k
- 3 trade-uri azi, 27 total

---

## 🎯 10. OBIECTIVE
- Phase 1 FTMO: target $1,000 (8 trade-uri câștigătoare nete)
- Setup-uri doar 4/5 sau 5/5
- Lot 0.03-0.05, SL 200, TP 400
- Mută SL la BE la +1R ($100)

---

*Hermes citește acest fișier la fiecare sesiune. Ultima actualizare: 2026-12-17*


## ⏰ REGULI DE TIMING (învățate din jurnal)
- **NU VINDE LA SUPORT**: dacă prețul e sub 1% de session low → așteaptă pullback la EMA 9/21
- **NU CUMPĂRA LA REZISTENȚĂ**: dacă prețul e la 1% de session high → așteaptă retragere
- **Max 5 trade-uri/zi** — la peste 5, discipline score scade sub 50%
- **Verifică trade-journal.md** înainte de orice recomandare — învață din istoric


## 📡 11. ENDPOINT-URI PENTRU HERMES (scor 5/5 complet)
- `/api/ftmo/status` — date FTMO live
- `/api/market/vwap` — VWAP + bias
- `/api/market/session` — Session High/Low + EMA 9/21 (pentru regula 1% + cross)
- `/api/signals` — semnale executor
- `AGENTS.md` — checklist + reguli
- `trade-journal.md` — istoric + lecții

**Scor complet posibil acum:** EMA (session) ✅ + VWAP ✅ + Session Low ✅ + Signals ✅ + Jurnal ✅
**Rămâne manual:** Footprint GC1! (doar tu îl vezi pe GoCharting)
