#!/bin/bash
# Verifică praguri critice FTMO și trimite alertă DOAR dacă e nevoie
CONFIG="/root/SergiuM.Prop/scripts/telegram.config"
source "$CONFIG"
STATE_FILE="/root/SergiuM.Prop/scripts/.last_alert_state"
touch "$STATE_FILE"

FTMO=$(curl -s http://127.0.0.1:3004/api/ftmo/status 2>/dev/null)
if [ -z "$FTMO" ]; then exit 0; fi

# Extragem valorile
DAILY_LOSS=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['dailyLossUsed'])" 2>/dev/null)
DAILY_LIMIT=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['dailyLossLimit'])" 2>/dev/null)
TODAY_TRADES=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo'].get('todayTrades',0))" 2>/dev/null)
PROFIT_PCT=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['profitPercent'])" 2>/dev/null)
MAX_DD=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo'].get('maxDrawdownUsed',0))" 2>/dev/null)

# Calculăm procente
LOSS_PCT=$(python3 -c "print(round($DAILY_LOSS/$DAILY_LIMIT*100,1))" 2>/dev/null)

ALERT=""

# 🚨 Daily Loss > 80%
if (( $(python3 -c "print(1 if $LOSS_PCT >= 80 else 0)") )); then
    ALERT="${ALERT}🚨 *DAILY LOSS CRITIC:* \$${DAILY_LOSS}/\$${DAILY_LIMIT} (${LOSS_PCT}%)\n⛔ *OPREȘTE TRADINGUL PENTRU AZI!*\n\n"
fi

# ⚠️ Overtrading (peste 5 trade-uri azi)
if (( $(python3 -c "print(1 if $TODAY_TRADES > 5 else 0)") )); then
    ALERT="${ALERT}⚠️ *OVERTRADING:* ${TODAY_TRADES} trade-uri azi (limită: 5)\n📉 Lecție din 17/12: 23 trades = discipline 29%\n\n"
fi

# 🎯 Aproape de target (>80%)
if (( $(python3 -c "print(1 if $PROFIT_PCT >= 80 else 0)") )); then
    ALERT="${ALERT}🎯 *TARGET APROAPE:* ${PROFIT_PCT}% din \$1000\n🏆 Mai ai puțin la FTMO Phase 1!\n\n"
fi

# 📉 Max DD > 60%
DD_PCT=$(python3 -c "print(round($MAX_DD/1000*100,1))" 2>/dev/null)
if (( $(python3 -c "print(1 if $DD_PCT >= 60 else 0)") )); then
    ALERT="${ALERT}📉 *MAX DRAWDOWN:* \$${MAX_DD}/\$1000 (${DD_PCT}%)\n⚠️ Redu riscul!\n\n"
fi

# Trimite doar dacă există alertă
if [ -n "$ALERT" ]; then
    MSG="🚨 *ALERTĂ FTMO*\n━━━━━━━━━━━━━━━━━━━\n${ALERT}⏰ $(date '+%d/%m %H:%M UTC')"
    curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
        -d chat_id="$TELEGRAM_CHAT_ID" \
        -d text="$MSG" \
        -d parse_mode="Markdown" > /dev/null
    echo "$(date): ALERTĂ TRIMISĂ" >> /var/log/telegram-alerts.log
fi
