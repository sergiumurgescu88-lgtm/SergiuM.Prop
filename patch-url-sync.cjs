const fs = require('fs');
const f = '/root/SergiuM.Prop/hooks/useDataTable.ts';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('URL_SYNC_DISABLED')) { console.log('DEJA PATCH-UIT'); process.exit(0); }
const a = "    window.history.replaceState(null, '', nextUrl);";
const count = s.split(a).length - 1;
if (count !== 1) { console.error('ABORT: ancora gasita de ' + count + ' ori (asteptat exact 1). Nu scriu nimic.'); process.exit(1); }
fs.copyFileSync(f, f + '.bak-urlsync');
s = s.replace(a, "    // URL_SYNC_DISABLED: pastram URL curat, fara parametri de tabel\n    void nextUrl;");
fs.writeFileSync(f, s);
console.log('OK: scrierea in URL dezactivata (backup useDataTable.ts.bak-urlsync)');
