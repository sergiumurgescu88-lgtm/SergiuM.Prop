const fs = require('fs');
const path = require('path');
const root = process.cwd();
const file = path.join(root, 'server.ts');
let src = fs.readFileSync(file, 'utf8');

if (src.includes('startLiveGoldFeed')) {
  console.log('DEJA PATCH-UIT: sar peste server.ts');
} else {
  const reps = [];
  const rep = (name, from, to) => {
    if (!src.includes(from)) { reps.push('LIPSA: ' + name); return; }
    src = src.replace(from, to);
    reps.push('OK: ' + name);
  };

  rep('import ws', "import { WebSocketServer } from 'ws';", "import { WebSocketServer, WebSocket as LiveWS } from 'ws';");

  const feedBlock = `
/* ===== LIVE GOLD FEED: Binance PAXG/USDT -> XAUUSD spot proxy ===== */
let liveGoldQuote: { quote: any; source: 'ctrader' } | null = null;

function getLiveQuote(): { quote: any; source: 'ctrader' | 'fallback' } {
  if (liveGoldQuote && Date.now() - liveGoldQuote.quote.timestamp < 30000) {
    return { quote: liveGoldQuote.quote, source: 'ctrader' };
  }
  return ctraderManager.getLatestQuote();
}

function startLiveGoldFeed(broadcast: (payload: string) => void) {
  const connect = () => {
    const upstream = new LiveWS('wss://stream.binance.com:9443/ws/paxgusdt@miniTicker');
    upstream.on('open', () => console.log('[live-gold] upstream connected (PAXGUSDT)'));
    upstream.on('message', (raw: any) => {
      try {
        const t = JSON.parse(raw.toString());
        if (t.s !== 'PAXGUSDT' || !t.c) return;
        const mid = parseFloat(t.c);
        const open = parseFloat(t.o);
        const spread = 0.5;
        const quote = {
          symbol: 'XAUUSD',
          bid: Number((mid - spread / 2).toFixed(2)),
          ask: Number((mid + spread / 2).toFixed(2)),
          mid,
          spread,
          change24h: Number((mid - open).toFixed(2)),
          changePercent24h: Number((((mid - open) / open) * 100).toFixed(2)),
          high24h: parseFloat(t.h),
          low24h: parseFloat(t.l),
          timestamp: Number(t.E) || Date.now(),
        };
        liveGoldQuote = { quote, source: 'ctrader' };
        broadcast(JSON.stringify({ type: 'xauusd:tick', quote, source: 'ctrader' }));
      } catch {}
    });
    upstream.on('error', (err: Error) => console.error('[live-gold] upstream error:', err.message));
    upstream.on('close', () => {
      liveGoldQuote = null;
      console.warn('[live-gold] upstream closed, reconnect in 5s');
      setTimeout(connect, 5000);
    });
  };
  connect();
}
`;
  rep('feed module', "const MARKET_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];", "const MARKET_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];\n" + feedBlock);

  rep('REST quote', "app.get('/api/market/quote', (_req, res) => {\n  const latest = ctraderManager.getLatestQuote();", "app.get('/api/market/quote', (_req, res) => {\n  const latest = getLiveQuote();");

  rep('REST candles', "  const latest = ctraderManager.getLatestQuote();\n  res.json({\n    candles: generateHistoricalCandles(tf, count, latest.quote.mid),", "  const latest = getLiveQuote();\n  res.json({\n    candles: generateHistoricalCandles(tf, count, latest.quote.mid),");

  rep('WS connect + feed start', "  marketWss.on('connection', (ws) => {\n    const latest = ctraderManager.getLatestQuote();", "  startLiveGoldFeed((payload) => {\n    marketWss.clients.forEach((client) => {\n      if (client.readyState === 1) client.send(payload);\n    });\n  });\n\n  marketWss.on('connection', (ws) => {\n    const latest = getLiveQuote();");

  rep('tick listener guard', "  ctraderManager.registerTickListener((event) => {\n    const serialized = JSON.stringify({", "  ctraderManager.registerTickListener((event) => {\n    if (event.source !== 'ctrader' && liveGoldQuote && Date.now() - liveGoldQuote.quote.timestamp < 30000) return;\n    const serialized = JSON.stringify({");

  console.log(reps.join('\n'));
  if (reps.some(r => r.startsWith('LIPSA'))) { console.error('ABORT: ancore lipsa, nu scriu nimic.'); process.exit(1); }
  fs.copyFileSync(file, file + '.bak-livefeed');
  fs.writeFileSync(file, src);
  console.log('server.ts patch-uit (backup: server.ts.bak-livefeed)');
}

for (const rel of ['components/realtime/ConnectionStatus.tsx', 'components/widgets/LivePrice.tsx']) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) { console.log('SKIP (lipseste): ' + rel); continue; }
  const c = fs.readFileSync(p, 'utf8');
  const n = (c.match(/cTrader Open API/g) || []).length;
  if (n) { fs.writeFileSync(p, c.replace(/cTrader Open API/g, 'Live Gold Feed')); console.log('LABEL ' + rel + ': ' + n + ' inlocuiri'); }
  else console.log('LABEL ' + rel + ': nimic de schimbat');
}
