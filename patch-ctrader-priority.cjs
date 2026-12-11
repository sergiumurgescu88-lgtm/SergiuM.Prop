const fs = require('fs');
const f = '/root/SergiuM.Prop/server.ts';
let s = fs.readFileSync(f, 'utf8');
if (s.includes("getStatus().source === 'ctrader'")) { console.log('DEJA PATCH-UIT'); process.exit(0); }
const a1 = "function getLiveQuote(): { quote: any; source: 'ctrader' | 'fallback' } {\n  if (liveGoldQuote";
const r1 = "function getLiveQuote(): { quote: any; source: 'ctrader' | 'fallback' } {\n  if (ctraderManager.getStatus().source === 'ctrader') {\n    return ctraderManager.getLatestQuote();\n  }\n  if (liveGoldQuote";
const a2 = "        if (t.s !== 'PAXGUSDT' || !t.c) return;";
const r2 = a2 + "\n        if (ctraderManager.getStatus().source === 'ctrader') return;";
const missing = [];
if (!s.includes(a1)) missing.push('anchor getLiveQuote');
if (!s.includes(a2)) missing.push('anchor PAXG guard');
if (missing.length) { console.error('ABORT: ' + missing.join(', ')); process.exit(1); }
fs.copyFileSync(f, f + '.bak-ctrader');
s = s.replace(a1, r1).replace(a2, r2);
fs.writeFileSync(f, s);
console.log('OK: 2 ancore inlocuite, backup server.ts.bak-ctrader');
