#!/bin/bash
# Obține Chat ID din ultimele mesaje trimise botului

CONFIG="/root/SergiuM.Prop/scripts/telegram.config"
source "$CONFIG"

echo "🔍 Căutăm Chat ID din mesajele recente..."
RESPONSE=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates")

# Extrage chat ID
CHAT_ID=$(echo "$RESPONSE" | python3 -c "
import sys, json
data = json.load(sys.stdin)
if data.get('result'):
    for msg in reversed(data['result']):
        chat = msg.get('message', {}).get('chat', {}) or msg.get('channel_post', {}).get('chat', {})
        if chat:
            print(chat['id'])
            break
else:
    print('')
" 2>/dev/null)

if [ -n "$CHAT_ID" ]; then
    # Actualizăm config-ul
    sed -i "s/TELEGRAM_CHAT_ID=\"\"/TELEGRAM_CHAT_ID=\"${CHAT_ID}\"/" "$CONFIG"
    echo "✅ Chat ID găsit: ${CHAT_ID}"
    echo "✅ Salvat în $CONFIG"
    
    # Testăm trimiterea
    echo ""
    echo "🧪 Testăm trimiterea unui mesaj..."
    curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
        -d chat_id="$CHAT_ID" \
        -d text="✅ Bot configurat! Chat ID: ${CHAT_ID}" > /dev/null
    echo "✅ Verifică Telegram!"
else
    echo "❌ Nu am găsit Chat ID."
    echo ""
    echo "📱 Pași:"
    echo "1. Deschide Telegram → caută @AMXSoftBot"
    echo "2. Trimite /start sau orice mesaj"
    echo "3. Rulează din nou: ./scripts/get-chat-id.sh"
fi
