const fs = require('fs');
const f = '/root/SergiuM.Prop/components/tables/SignalsTable.tsx';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('liveSignals')) { console.log('DEJA PATCH-UIT'); process.exit(0); }
const a1 = "import { useMemo, useState } from 'react';";
const a2 = "  const [dateFrom, setDateFrom] = useState('');";
const a3 = "    data: INITIAL_SIGNALS,";
const mockRe = /const INITIAL_SIGNALS: SignalTableRow\[\] = \[[\s\S]*?\];\n\nexport function SignalsTable\(\) \{/;
const missing = [];
if (!s.includes(a1)) missing.push('import react');
if (!s.includes(a2)) missing.push('state dateFrom');
if (!s.includes(a3)) missing.push('data INITIAL_SIGNALS');
if (!mockRe.test(s)) missing.push('bloc mock INITIAL_SIGNALS');
if (missing.length) { console.error('ABORT: ' + missing.join(', ')); process.exit(1); }
const effect = a2 + "\n  const [liveSignals, setLiveSignals] = useState<SignalTableRow[]>([]);\n\n  useEffect(() => {\n    let cancelled = false;\n    const loadSignals = async () => {\n      try {\n        const res = await fetch('/api/signals', { cache: 'no-store' });\n        if (!res.ok) return;\n        const rows = (await res.json()) as SignalTableRow[];\n        if (!cancelled && Array.isArray(rows)) setLiveSignals(rows);\n      } catch {\n        // retea indisponibila: pastram ultimele randuri\n      }\n    };\n    void loadSignals();\n    const timer = setInterval(loadSignals, 10000);\n    return () => {\n      cancelled = true;\n      clearInterval(timer);\n    };\n  }, []);";
s = s.replace(a1, "import { useEffect, useMemo, useState } from 'react';");
s = s.replace(a2, effect);
s = s.replace(a3, "    data: liveSignals,");
s = s.replace(mockRe, 'export function SignalsTable() {');
fs.copyFileSync(f, f + '.bak-signals-ui');
fs.writeFileSync(f, s);
console.log('OK: 4 ancore aplicate, backup SignalsTable.tsx.bak-signals-ui');
