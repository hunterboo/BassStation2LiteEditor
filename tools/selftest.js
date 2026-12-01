// Verifie le codec sur une banque .syx : decodage, aller-retour octet pour octet, plages.
global.window = global; require('../renderer/params.js'); const C = require('../renderer/codec.js');
const fs = require('fs'); const f = process.argv[2]; const msgs = C.splitSyx(fs.readFileSync(f));
let bad = 0, n = 0;
for (const m of msgs) {
  const c = C.classify(m); if (!c) { console.log('non classe', m.length); bad++; continue; }
  const d = Uint8Array.from(m);
  for (const p of C.PARAMS) {
    if (!p.sx) continue; const v = C.readRaw(p, d);
    if (v < p.lo || v > p.hi) { console.log('hors plage', c.n, p.id, v, p.lo, p.hi); bad++; }
    C.writeRaw(p, d, v);
  }
  if (Buffer.compare(Buffer.from(d), Buffer.from(m))) { console.log('aller-retour different, patch', c.n); bad++; }
  // ecriture d'une autre valeur puis relecture
  for (const p of C.PARAMS) { if (!p.sx) continue; const e = Uint8Array.from(m); for (const t of [p.lo, p.hi, Math.round((p.lo + p.hi) / 2) & ~(p.sx.sh ? 1 : 0)]) { C.writeRaw(p, e, t); const r = C.readRaw(p, e); if (r !== t) { console.log('relecture', p.id, t, r); bad++; } } }
  n++;
}
console.log(n, 'patchs,', bad, 'anomalies');
