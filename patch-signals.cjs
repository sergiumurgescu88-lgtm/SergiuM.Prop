const fs = require('fs');
const f = '/root/SergiuM.Prop/server.ts';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('/api/webhooks/gocharting')) { console.log('DEJA PATCH-UIT'); process.exit(0); }
const aImport = "import { WebSocketServer, WebSocket as LiveWS } from 'ws';";
const aRoutes = "app.get('/api/market/quote', (_req, res) => {";
const missing = [];
if (!s.includes(aImport)) missing.push('import ws');
if (!s.includes(aRoutes)) missing.push('market quote route');
if (missing.length) { console.error('ABORT: ' + missing.join(', ')); process.exit(1); }
const block = `
/* ===== GOCHARTING SIGNALS: webhook receiver + store pe disc (partajat intre procese) ===== */
const SIGNALS_DIR = process.cwd() + '/data';
const SIGNALS_FILE = SIGNALS_DIR + '/signals.json';
const SIGNAL_STATUSES = ['Pending', 'Active', 'Hit TP1', 'Hit TP2', 'Closed', 'Expired'];

function loadSignals(): any[] {
  try {
    const rows = JSON.parse(signalsFs.readFileSync(SIGNALS_FILE, 'utf8'));
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function saveSignals(rows: any[]): void {
  signalsFs.mkdirSync(SIGNALS_DIR, { recursive: true });
  const tmp = SIGNALS_FILE + '.tmp';
  signalsFs.writeFileSync(tmp, JSON.stringify(rows.slice(0, 500), null, 2));
  signalsFs.renameSync(tmp, SIGNALS_FILE);
}

app.post('/api/webhooks/gocharting', express.text({ type: '*/*', limit: '64kb' }), (req, res) => {
  const expected = process.env['GOCHARTING_WEBHOOK_TOKEN'];
  const token = String(req.query['token'] ?? req.get('x-webhook-token') ?? '');
  if (!expected || token !== expected) {
    res.status(401).json({ error: 'Invalid webhook token.' });
    return;
  }
  let payload: any = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch {
      res.status(400).json({ error: 'Body is not valid JSON.' });
      return;
    }
  }
  if (!payload || typeof payload !== 'object') {
    res.status(400).json({ error: 'Missing JSON payload.' });
    return;
  }
  const num = (v: any): number => Number(v);
  const direction = String(payload.direction ?? payload.side ?? '').toUpperCase();
  const entryPrice = num(payload.entryPrice ?? payload.entry);
  const stopLoss = num(payload.stopLoss ?? payload.sl);
  const tp1 = num(payload.takeProfit1 ?? payload.tp1);
  if (!['BUY', 'SELL'].includes(direction) || !Number.isFinite(entryPrice) || !Number.isFinite(stopLoss) || !Number.isFinite(tp1)) {
    res.status(400).json({ error: 'Required: direction BUY/SELL, entry, sl, tp1 (numbers).' });
    return;
  }
  const tp2 = num(payload.takeProfit2 ?? payload.tp2);
  const tp3 = num(payload.takeProfit3 ?? payload.tp3);
  const conf = num(payload.confidence);
  const statusRaw = String(payload.status ?? 'Active');
  const row = {
    id: 'GC-' + Date.now().toString(36).toUpperCase(),
    timestamp: new Date().toISOString(),
    symbol: String(payload.symbol ?? 'XAUUSD').toUpperCase(),
    direction,
    entryPrice,
    stopLoss,
    takeProfit1: tp1,
    takeProfit2: Number.isFinite(tp2) ? tp2 : tp1,
    takeProfit3: Number.isFinite(tp3) ? tp3 : tp1,
    confidence: Number.isFinite(conf) ? Math.max(0, Math.min(100, Math.round(conf))) : 75,
    status: SIGNAL_STATUSES.includes(statusRaw) ? statusRaw : 'Active',
  };
  const rows = loadSignals();
  rows.unshift(row);
  saveSignals(rows);
  console.log('[gocharting] signal:', row.id, row.direction, row.symbol, row.entryPrice);
  res.json({ ok: true, id: row.id });
});

app.get('/api/signals', (_req, res) => {
  res.json(loadSignals());
});

`;
s = s.replace(aImport, aImport + "\nimport * as signalsFs from 'node:fs';");
s = s.replace(aRoutes, block + aRoutes);
fs.copyFileSync(f, f + '.bak-signals');
fs.writeFileSync(f, s);
console.log('OK: patch aplicat, backup server.ts.bak-signals');
