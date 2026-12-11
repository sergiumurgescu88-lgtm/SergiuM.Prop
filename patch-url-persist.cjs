const fs = require('fs');
const hook = '/root/SergiuM.Prop/hooks/useDataTable.ts';
const comp = '/root/SergiuM.Prop/components/tables/PositionsTable.tsx';
const h = fs.readFileSync(hook, 'utf8');
const idx = h.indexOf('window.history.replaceState');
if (idx < 0) { console.error('ABORT: replaceState negasit in hook.'); process.exit(1); }
const effectRegion = h.slice(Math.max(0, idx - 1200), idx);
if (!/if \(!persistKey\)/.test(effectRegion)) {
  console.error('ABORT: effect-ul replaceState nu are garda if (!persistKey). Context pentru verificare manuala:');
  console.error(effectRegion.slice(-600));
  process.exit(1);
}
console.log('OK: garda if (!persistKey) confirmata inaintea replaceState');
let s = fs.readFileSync(comp, 'utf8');
const a = "    persistKey: 'pos',\n";
if (!s.includes(a)) {
  if (s.includes('persistKey')) { console.error('ABORT: ancora difera, necesita verificare manuala.'); process.exit(1); }
  console.log('DEJA PATCH-UIT: persistKey absent'); process.exit(0);
}
fs.copyFileSync(comp, comp + '.bak-persist');
s = s.replace(a, '');
fs.writeFileSync(comp, s);
console.log('OK: persistKey eliminat (backup PositionsTable.tsx.bak-persist)');
