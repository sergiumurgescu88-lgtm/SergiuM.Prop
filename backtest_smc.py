#!/usr/bin/env python3
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime

# ─── CONFIGURARE STRATEGIE (SMC BOS + EMA) ───
SYMBOL = 'GC=F'          # Gold Futures CME (date instituționale reale)
TIMEFRAME = '1h'         # 1h pentru test de 1 an (15m e limitat la 60 zile în API gratuit)
START_DATE = '2025-11-01'
END_DATE = '2026-12-17'
CAPITAL = 10000
RISK_PCT = 0.01          # 1% risc per trade ($100)

# Parametrii validați de tine
FAST_EMA = 9
SLOW_EMA = 21
SL_PIPS = 200            # 200 pips = $2.00 mișcare preț Gold
TP_PIPS = 400            # 400 pips = $4.00 mișcare preț Gold
SL_DIST = SL_PIPS * 0.10 # $20.00 (Gold: 1 pip = 0.10)
TP_DIST = TP_PIPS * 0.10 # $40.00

print(f"\n🚀 Institutional Backtest Engine")
print(f"📊 {SYMBOL} | {TIMEFRAME} | {START_DATE} → {END_DATE}")
print(f"🎯 EMA {FAST_EMA}/{SLOW_EMA} + BOS | SL: ${SL_DIST} | TP: ${TP_DIST}\n")

# 1. Descărcăm datele reale
df = yf.download(SYMBOL, start=START_DATE, end=END_DATE, interval=TIMEFRAME, progress=False)
if df.empty:
    print("❌ Nu s-au găsit date. Verifică simbolul sau perioada.")
    exit(1)

df.columns = [c[0] if isinstance(c, tuple) else c for c in df.columns]
df.reset_index(inplace=True)
if 'Date' in df.columns:
    df['Datetime'] = pd.to_datetime(df['Date'])
elif 'Datetime' in df.columns:
    df['Datetime'] = pd.to_datetime(df['Datetime'])

print(f"✅ Date încărcate: {len(df)} lumânări ({df['Datetime'].min().date()} → {df['Datetime'].max().date()})")

# 2. Calculăm indicatorii
df['EMA_Fast'] = df['Close'].ewm(span=FAST_EMA, adjust=False).mean()
df['EMA_Slow'] = df['Close'].ewm(span=SLOW_EMA, adjust=False).mean()

# BOS: Break of Structure (ultimele 20 de lumânări)
df['Rolling_High'] = df['High'].shift(1).rolling(window=20).max()
df['Rolling_Low'] = df['Low'].shift(1).rolling(window=20).min()

# 3. Simulare Trade-uri
trades = []
balance = CAPITAL
equity_curve = [balance]
position = None

for i in range(50, len(df)):
    row = df.iloc[i]
    prev = df.iloc[i-1]
    
    # Verificăm dacă avem poziție deschisă
    if position:
        # Verificăm SL sau TP
        if position['side'] == 'BUY':
            if row['Low'] <= position['sl']:
                pnl = -position['risk']
                position['exit'] = row['Datetime']
                position['result'] = 'SL'
                trades.append(position); position = None
            elif row['High'] >= position['tp']:
                pnl = position['risk'] * 2 # R:R 1:2
                position['exit'] = row['Datetime']
                position['result'] = 'TP'
                trades.append(position); position = None
        else: # SELL
            if row['High'] >= position['sl']:
                pnl = -position['risk']
                position['exit'] = row['Datetime']
                position['result'] = 'SL'
                trades.append(position); position = None
            elif row['Low'] <= position['tp']:
                pnl = position['risk'] * 2
                position['exit'] = row['Datetime']
                position['result'] = 'TP'
                trades.append(position); position = None
        
        if position is None:
            balance += pnl
        equity_curve.append(balance)
        continue

    # 4. Logică de intrare (EMA Crossover SAU BOS - mai permisiv)
    ema_cross_buy = (prev['EMA_Fast'] <= prev['EMA_Slow']) and (row['EMA_Fast'] > row['EMA_Slow'])
    ema_cross_sell = (prev['EMA_Fast'] >= prev['EMA_Slow']) and (row['EMA_Fast'] < row['EMA_Slow'])
    
    bos_buy = row['Close'] > row['Rolling_High']
    bos_sell = row['Close'] < row['Rolling_Low']
    
    # Trend bias: EMA Fast > EMA Slow = bullish
    trend_bullish = row['EMA_Fast'] > row['EMA_Slow']
    trend_bearish = row['EMA_Fast'] < row['EMA_Slow']

    risk_amount = balance * RISK_PCT
    qty = risk_amount / SL_DIST

    # Intrare BUY: EMA crossover SAU (BOS + trend bullish)
    if ema_cross_buy or (bos_buy and trend_bullish):
        position = {
            'side': 'BUY', 'entry': row['Close'], 'entry_time': row['Datetime'],
            'sl': row['Close'] - SL_DIST, 'tp': row['Close'] + TP_DIST,
            'risk': risk_amount, 'qty': qty
        }
    # Intrare SELL: EMA crossover SAU (BOS + trend bearish)
    elif ema_cross_sell or (bos_sell and trend_bearish):
        position = {
            'side': 'SELL', 'entry': row['Close'], 'entry_time': row['Datetime'],
            'sl': row['Close'] + SL_DIST, 'tp': row['Close'] - TP_DIST,
            'risk': risk_amount, 'qty': qty
        }

# 5. Calcul Statistici
trades_df = pd.DataFrame(trades)
if trades_df.empty:
    print("\n⚠️ Nu s-au generat trade-uri cu acești parametri.")
    exit(0)

wins = trades_df[trades_df['result'] == 'TP']
losses = trades_df[trades_df['result'] == 'SL']
total_pnl = balance - CAPITAL
win_rate = (len(wins) / len(trades_df)) * 100
gross_profit = wins['risk'].sum() * 2 if not wins.empty else 0
gross_loss = losses['risk'].sum() if not losses.empty else 1
profit_factor = gross_profit / gross_loss
max_dd = min(equity_curve) - max(equity_curve[:equity_curve.index(min(equity_curve))])
max_dd_pct = (max_dd / CAPITAL) * 100

# 6. Output Raport
print("\n" + "="*50)
print("📈 REZULTATE BACKTEST (Institutional Grade)")
print("="*50)
print(f"💰 Total Return:      {((total_pnl/CAPITAL)*100):+.2f}% (${total_pnl:+,.2f})")
print(f"🎯 Final Equity:      ${balance:,.2f}")
print(f"🏆 Win Rate:          {win_rate:.1f}% ({len(wins)}W / {len(losses)}L)")
print(f"⚖️  Profit Factor:    {profit_factor:.2f}")
print(f"📉 Max Drawdown:      ${max_dd:,.2f} ({max_dd_pct:.2f}%)")
print(f"🔢 Total Trades:      {len(trades_df)}")
print(f"📊 Expectancy:        ${total_pnl/len(trades_df):+,.2f} per trade")
print("="*50)
