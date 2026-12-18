#!/bin/bash
# Script notificări Telegram - FTMO Status + Semnale Hermes
# Utilizare: ./notify-telegram.sh [ftmo|signal|test]

CONFIG="/root/SergiuM.Prop/scripts/telegram.config"
source "$CONFIG"

if [ -z "$TELEGRAM_CHAT_ID" ]; then
    echo "❌ Chat ID necompletat în $CONFIG"
    echo "Trimite /start botului @AMXSoftBot pe Telegram, apoi rulează:"
    echo "  cd /root/SergiuM.Prop && ./scripts/get-chat-id.sh"
    exit 1
fi

TOKEN="$TELEGRAM_BOT_TOKEN"
CHAT="$TELEGRAM_CHAT_ID"
URL="https://api.telegram.org/bot${TOKEN}/sendMessage"

send_msg() {
    local text="$1"
    curl -s -X POST "$URL" \
        -d chat_id="$CHAT" \
        -d text="$text" \
        -d parse_mode="Markdown" \
        -d disable_web_page_preview=true > /dev/null
}

case "${1:-test}" in
    ftmo)
        # Fetch FTMO status
        FTMO=$(curl -s http://127.0.0.1:3004/api/ftmo/status)
        VWAP=$(curl -s http://127.0.0.1:3004/api/market/vwap)
        SESSION=$(curl -s http://127.0.0.1:3004/api/market/session)
        
        BALANCE=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['balance'])" 2>/dev/null)
        PROFIT=$(echo "$FTMO" | python3 -c "import sys,json; d=json.load(sys.stdin)['ftmo']; print(f\"{d['profitProgress']} ({d['profitPercent']}%)\")" 2>/dev/null)
        DAYS=$(echo "$FTMO" | python3 -c "import sys,json; d=json.load(sys.stdin)['ftmo']; print(f\"{d['tradingDays']}/{d['minTradingDays']}\")" 2>/dev/null)
        WR=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['winRate'])" 2>/dev/null)
        TRADES=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo']['totalTrades'])" 2>/dev/null)
        DAILY_PNL=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo'].get('dailyPnL','N/A'))" 2>/dev/null)
        DAILY_LOSS=$(echo "$FTMO" | python3 -c "import sys,json; d=json.load(sys.stdin)['ftmo']; print(f\"{d['dailyLossUsed']}/{d['dailyLossLimit']}\")" 2>/dev/null)
        PF=$(echo "$FTMO" | python3 -c "import sys,json; print(json.load(sys.stdin)['ftmo'].get('profitFactor','N/A'))" 2>/dev/null)
        
        VWAP_BIAS=$(echo "$VWAP" | python3 -c "import sys,json; print(json.load(sys.stdin)['bias'])" 2>/dev/null)
        EMA_CROSS=$(echo "$SESSION" | python3 -c "import sys,json; print(json.load(sys.stdin)['emaCross'])" 2>/dev/null)
        NEAR_SUP=$(echo "$SESSION" | python3 -c "import sys,json; print('⚠️ DA' if json.load(sys.stdin)['nearSupport'] else '✅ NU')" 2>/dev/null)
        
        MSG="📊 *FTMO Status Update*
━━━━━━━━━━━━━━━━━━━
💰 Balance: *\$${BALANCE}*
🎯 Profit: *\$${PROFIT}*
📅 Days: *${DAYS}*
📈 Win Rate: *${WR}%*
🔄 Trades: *${TRADES}*
💵 Daily P&L: *\$${DAILY_PNL}*
⚠️ Daily Loss: *\$${DAILY_LOSS}*
📊 Profit Factor: *${PF}*

🔍 *Market Analysis*
━━━━━━━━━━━━━━━━━━━
🌊 VWAP Bias: *${VWAP_BIAS}*
📉 EMA 9/21: *${EMA_CROSS}*
🧱 Near Support: *${NEAR_SUP}*

⏰ $(date '+%d/%m/%Y %H:%M UTC')
🤖 AMXSoft Bot"
        send_msg "$MSG"
        echo "✅ FTMO status trimis pe Telegram"
        ;;
    
    signal)
        # Apelează Hermes pentru audit
        MSG="🔔 *Hermes Audit Request*
━━━━━━━━━━━━━━━━━━━
⏳ Analiză în curs...
Voi primi verdictul în câteva minute.

$(date '+%d/%m/%Y %H:%M UTC')"
        send_msg "$MSG"
        
        # Rulează Hermes audit (în background)
        cd /root/SergiuM.Prop
        hermes chat -q "Fă audit XAUUSD. Citește /api/ftmo/status, /api/market/vwap, /api/market/session, AGENTS.md, trade-journal.md. Dă verdict BUY/SELL/NU INTRA cu scor 5/5, lot FTMO-safe, SL, TP. Trimite rezultatul scurt." 2>&1 | tail -20 > /tmp/hermes_audit.txt
        
        AUDIT=$(cat /tmp/hermes_audit.txt)
        send_msg "🎯 *Hermes Verdict*
━━━━━━━━━━━━━━━━━━━
${AUDIT}"
        echo "✅ Audit Hermes trimis pe Telegram"
        ;;
    
    test)
        MSG="🚀 *Test Bot AMXSoft*
━━━━━━━━━━━━━━━━━━━
✅ Botul e conectat!

📡 Endpoint-uri active:
• /api/ftmo/status
• /api/market/vwap  
• /api/market/session

🤖 Comenzi disponibile:
• /ftmo - Status FTMO complet
• /signal - Audit Hermes XAUUSD
• /test - Test conexiune

$(date '+%d/%m/%Y %H:%M UTC')"
        send_msg "$MSG"
        echo "✅ Test trimis pe Telegram"
        ;;
esac
