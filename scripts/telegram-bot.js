const TELEGRAM_TOKEN = '8781537836:AAFy1sR-mWHmBADx7GOzSb1zNpm0TS8kdaM';
const API_BASE = 'http://127.0.0.1:3004';
const TRADING_URL = `${API_BASE}/api/ai/trading-chat`;
const FTMO_URL = `${API_BASE}/api/ftmo/status`;

let lastUpdateId = 0;
let processingUpdate = false;

// Meniul principal cu butoane inline
const MAIN_MENU = {
  reply_markup: {
    inline_keyboard: [
      [
        { text: '📊 Status FTMO', callback_data: 'ftmo' },
        { text: '🎯 Audit XAUUSD', callback_data: 'audit' },
      ],
      [
        { text: '📈 Trend Analysis', callback_data: 'trend' },
        { text: '💡 Suggest Trade', callback_data: 'suggest' },
      ],
      [
        { text: '⚠️ Alerte Critice', callback_data: 'alerts' },
        { text: '❓ Help', callback_data: 'help' },
      ],
    ],
  },
};

// Mesaj de start
const WELCOME_MSG = `🤖 *AMXSoft Trading Bot*

Bine ai venit! Sunt motorul AI al dashboard-ului tău FTMO.

*Alege o opțiune:*`;

// Mesaj Help
const HELP_MSG = `📖 *Comenzi disponibile:*

/start — Meniu principal
/ftmo — Status cont FTMO live
/audit — Audit complet XAUUSD (Hermes)
/trend — Analiză trend
/suggest — Sugestie trade
/alerts — Alerte critice active

*Poți scrie și liber:*
Ex: "Ce scor are setup-ul?"
"Ar trebui să intru long?"

⏱️ Răspunsurile Hermes durează ~30-60s.
📊 Datele sunt LIVE din dashboard-ul tău.`;

// Funcție pentru trimitere mesaj
async function sendMessage(chatId, text, options = {}) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
  const body = {
    chat_id: chatId,
    text: text,
    parse_mode: 'Markdown',
    ...options,
  };
  
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch (err) {
    console.error('Send message error:', err.message);
    return null;
  }
}

// Funcție pentru editare mesaj (la callback)
async function editMessage(chatId, messageId, text, options = {}) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/editMessageText`;
  const body = {
    chat_id: chatId,
    message_id: messageId,
    text: text,
    parse_mode: 'Markdown',
    ...options,
  };
  
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch (err) {
    console.error('Edit message error:', err.message);
    return null;
  }
}

// Funcție pentru answer callback query (să dispară "loading")
async function answerCallbackQuery(callbackQueryId, text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/answerCallbackQuery`;
  const body = {
    callback_query_id: callbackQueryId,
    text: text || 'Processing...',
    show_alert: false,
  };
  
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    console.error('Answer callback error:', err.message);
  }
}

// Handler pentru FTMO status
async function handleFtmo(chatId, msgId) {
  await editMessage(chatId, msgId, '⏳ Se încarcă status FTMO...', {
    reply_markup: { inline_keyboard: [[{ text: '🔄 Refresh', callback_data: 'ftmo' }]] },
  });
  
  try {
    const res = await fetch(FTMO_URL);
    const data = await res.json();
    const f = data.ftmo;
    
    const msg = `📊 *FTMO Status Live*
━━━━━━━━━━━━━━━━━━━
💰 Balance: *$${f.balance}*
🎯 Profit: *$${f.profitProgress}* (${f.profitPercent}%)
📅 Days: *${f.tradingDays}/${f.minTradingDays}*
📈 Win Rate: *${f.winRate}%*
🔄 Trades: *${f.totalTrades}*
💵 Daily P&L: *$${f.dailyPnL || 'N/A'}*
⚠️ Daily Loss: *$${f.dailyLossUsed}/$${f.dailyLossLimit}*
📊 Profit Factor: *${f.profitFactor || 'N/A'}*

⏰ ${new Date().toLocaleString('ro-RO')}`;
    
    await editMessage(chatId, msgId, msg, MAIN_MENU);
  } catch (err) {
    await editMessage(chatId, msgId, '❌ Eroare la fetch FTMO.', MAIN_MENU);
  }
}

// Handler pentru Audit/Trend/Suggest (Hermes)
async function handleHermesQuery(chatId, msgId, query, label) {
  await editMessage(chatId, msgId, `⏳ ${label}...\n\nHermes analizează datele live (FTMO + VWAP + Session + AGENTS.md + trade-journal).\\n\\n⏱️ Durează ~30-60s.`, {
    reply_markup: { inline_keyboard: [[{ text: '⏳ Se procesează...', callback_data: 'wait' }]] },
  });
  
  try {
    const res = await fetch(TRADING_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: query }),
    });
    const data = await res.json();
    
    const response = data.aiMessage?.content || data.markdown || 'Fără răspuns.';
    
    // Telegram are limită de 4096 chars per mesaj
    const chunks = [];
    let remaining = response;
    while (remaining.length > 0) {
      chunks.push(remaining.slice(0, 3900));
      remaining = remaining.slice(3900);
    }
    
    // Edităm primul mesaj cu primul chunk
    await editMessage(chatId, msgId, `🎯 *${label}*\n━━━━━━━━━━━━━━━━━━━\n\n${chunks[0]}`, MAIN_MENU);
    
    // Trimitem restul chunk-urilor ca mesaje noi
    for (let i = 1; i < chunks.length; i++) {
      await sendMessage(chatId, chunks[i]);
    }
  } catch (err) {
    await editMessage(chatId, msgId, `❌ Eroare Hermes: ${err.message}`, MAIN_MENU);
  }
}

// Handler pentru mesaje text
async function handleTextMessage(chatId, text) {
  // Trimitem "typing" indicator
  await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendChatAction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, action: 'typing' }),
  });
  
  const loadingMsg = await sendMessage(chatId, `⏳ Hermes analizează: "${text}"\n\n⏱️ Durează ~30-60s...`);
  const loadingMsgId = loadingMsg?.result?.message_id;
  
  try {
    const res = await fetch(TRADING_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    const data = await res.json();
    
    const response = data.aiMessage?.content || data.markdown || 'Fără răspuns.';
    
    // Ștergem mesajul de loading
    if (loadingMsgId) {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/deleteMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, message_id: loadingMsgId }),
      });
    }
    
    // Trimitem răspunsul în chunk-uri
    const chunks = [];
    let remaining = response;
    while (remaining.length > 0) {
      chunks.push(remaining.slice(0, 3900));
      remaining = remaining.slice(3900);
    }
    
    for (const chunk of chunks) {
      await sendMessage(chatId, chunk);
    }
  } catch (err) {
    if (loadingMsgId) {
      await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/deleteMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, message_id: loadingMsgId }),
      });
    }
    await sendMessage(chatId, `❌ Eroare: ${err.message}`);
  }
}

// Polling loop
async function poll() {
  if (processingUpdate) return; // Evităm duplicate
  processingUpdate = true;
  
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=30`;
  
  try {
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.ok && data.result) {
      for (const update of data.result) {
        lastUpdateId = update.update_id;
        
        // Mesaj text
        if (update.message?.text) {
          const chatId = update.message.chat.id;
          const text = update.message.text.trim();
          
          console.log(`[MSG] ${chatId}: ${text}`);
          
          if (text === '/start' || text === '/menu') {
            await sendMessage(chatId, WELCOME_MSG, MAIN_MENU);
          } else if (text === '/ftmo') {
            const msg = await sendMessage(chatId, '⏳ Se încarcă...', {
              reply_markup: { inline_keyboard: [[{ text: '⏳', callback_data: 'wait' }]] },
            });
            if (msg?.result?.message_id) {
              await handleFtmo(chatId, msg.result.message_id);
            }
          } else if (text === '/audit') {
            const msg = await sendMessage(chatId, '⏳', {
              reply_markup: { inline_keyboard: [[{ text: '⏳', callback_data: 'wait' }]] },
            });
            if (msg?.result?.message_id) {
              await handleHermesQuery(chatId, msg.result.message_id, 
                'Fă audit complet XAUUSD. Citește AGENTS.md, trade-journal.md, /api/ftmo/status, /api/market/vwap, /api/market/session. Dă verdict BUY/SELL/NU INTRA cu scor 5/5.', 
                'Audit XAUUSD');
            }
          } else if (text === '/trend') {
            const msg = await sendMessage(chatId, '⏳', {
              reply_markup: { inline_keyboard: [[{ text: '⏳', callback_data: 'wait' }]] },
            });
            if (msg?.result?.message_id) {
              await handleHermesQuery(chatId, msg.result.message_id, 
                "What's the trend?", 'Trend Analysis');
            }
          } else if (text === '/suggest') {
            const msg = await sendMessage(chatId, '⏳', {
              reply_markup: { inline_keyboard: [[{ text: '⏳', callback_data: 'wait' }]] },
            });
            if (msg?.result?.message_id) {
              await handleHermesQuery(chatId, msg.result.message_id, 
                'Suggest a trade', 'Sugestie Trade');
            }
          } else if (text === '/alerts') {
            const msg = `⚠️ *Sistem Alerte Active*
━━━━━━━━━━━━━━━━━━━
✅ Daily Loss > 80% → 🚨 STOP
✅ Overtrading (>5 trades/zi)
✅ Profit Target > 80%
✅ Max Drawdown > 60%

📡 Verificare automată: la fiecare 5 min (8-18 UTC, L-V)
📊 Status FTMO: la 9, 11, 13, 15, 17 UTC

⏰ ${new Date().toLocaleString('ro-RO')}`;
            await sendMessage(chatId, msg, MAIN_MENU);
          } else if (text === '/help') {
            await sendMessage(chatId, HELP_MSG, MAIN_MENU);
          } else {
            // Mesaj liber → Hermes
            await handleTextMessage(chatId, text);
          }
        }
        
        // Callback query (buton inline apăsat)
        if (update.callback_query) {
          const cb = update.callback_query;
          const chatId = cb.message.chat.id;
          const msgId = cb.message.message_id;
          const data = cb.data;
          
          console.log(`[CB] ${chatId}: ${data}`);
          
          await answerCallbackQuery(cb.id, 'Se procesează...');
          
          if (data === 'ftmo') {
            await handleFtmo(chatId, msgId);
          } else if (data === 'audit') {
            await handleHermesQuery(chatId, msgId,
              'Fă audit complet XAUUSD. Citește AGENTS.md, trade-journal.md, /api/ftmo/status, /api/market/vwap, /api/market/session. Dă verdict BUY/SELL/NU INTRA cu scor 5/5.',
              'Audit XAUUSD');
          } else if (data === 'trend') {
            await handleHermesQuery(chatId, msgId, "What's the trend?", 'Trend Analysis');
          } else if (data === 'suggest') {
            await handleHermesQuery(chatId, msgId, 'Suggest a trade', 'Sugestie Trade');
          } else if (data === 'alerts') {
            const msg = `⚠️ *Sistem Alerte Active*
━━━━━━━━━━━━━━━━━━━
✅ Daily Loss > 80% → 🚨 STOP
✅ Overtrading (>5 trades/zi)
✅ Profit Target > 80%
✅ Max Drawdown > 60%

📡 Verificare: la fiecare 5 min (8-18 UTC, L-V)
📊 Status FTMO: la 9, 11, 13, 15, 17 UTC`;
            await editMessage(chatId, msgId, msg, MAIN_MENU);
          } else if (data === 'help') {
            await editMessage(chatId, msgId, HELP_MSG, MAIN_MENU);
          }
          // 'wait' = ignorăm (buton de loading)
        }
      }
    }
  } catch (err) {
    console.error('Poll error:', err.message);
  } finally {
    processingUpdate = false;
  }
}

// Main loop
console.log('🤖 AMXSoft Bot pornit...');
console.log(`📡 Telegram: @AMXSoftBot`);
console.log(`🔗 Hermes: ${TRADING_URL}`);
console.log('');

setInterval(poll, 1000);
poll();
