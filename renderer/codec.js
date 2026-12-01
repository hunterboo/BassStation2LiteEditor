'use strict';
/* Codec Bass Station 2 : lecture / ecriture des parametres dans un dump SysEx (154 octets) + messages MIDI (CC / NRPN).
   Source du format : github.com/francoisgeorgy/BS2-SysEx et BS2-Web (MIT). Les dumps sont modifies "en place" (seuls les bits
   masques des parametres changent) : un patch non modifie est reexporte octet pour octet. */
(function (root) {
  const PARAMS = root.PARAMS;
  const byId = Object.fromEntries(PARAMS.map(p => [p.id, p]));
  const byCC = {}, byNRPN = {}, byLSB = {};
  for (const p of PARAMS) { if (p.type === 'cc') { byCC[p.num] = p; if (p.lsb >= 0) byLSB[p.lsb] = p; } else byNRPN[p.num] = p; }

  const HEAD = [0xF0, 0x00, 0x20, 0x29, 0x00, 0x33];
  const STORED_LEN = 154, NAME_OFF = 137, NAME_LEN = 16;
  const REQUEST_CURRENT = [0xF0, 0x00, 0x20, 0x29, 0x00, 0x33, 0x00, 0x40, 0xF7];

  const lsbShift = m => { let i = 0; while (m && !(m & 1)) { m >>= 1; i++; } return i; };
  const popcnt = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };

  // valeur "brute" (celle des messages CC/NRPN) d'un parametre dans un dump
  function readRaw(p, d) {
    if (!p.sx) return null;
    const { o, m } = p.sx; let v;
    if (m.length === 2) v = ((d[o] & m[0]) << popcnt(m[1])) + ((d[o + 1] & m[1]) >> lsbShift(m[1]));
    else v = (d[o] & m[0]) >> lsbShift(m[0]);
    if (p.sx.f) v = p.sx.f[v ? 1 : 0];
    if (p.sx.sh) v <<= p.sx.sh;
    return v;
  }
  // ecrit la valeur brute v dans d (en place), sans toucher aux bits hors masque
  function writeRaw(p, d, v) {
    if (!p.sx) return false;
    const { o, m } = p.sx; const before = m.length === 2 ? [d[o], d[o + 1]] : [d[o]];
    if (p.sx.f) v = (v === p.sx.f[1]) ? 1 : 0;
    if (p.sx.sh) v >>= p.sx.sh;
    if (m.length === 2) {
      const r = lsbShift(m[1]), n = popcnt(m[1]);
      d[o] = (d[o] & ~m[0]) | ((v >> n) & m[0]);
      d[o + 1] = (d[o + 1] & ~m[1]) | ((v << r) & m[1]);
    } else d[o] = (d[o] & ~m[0]) | ((v << lsbShift(m[0])) & m[0]);
    return before.some((b, i) => b !== d[o + i]);
  }
  function clampRaw(p, v) { v = Math.round(v); return v < p.lo ? p.lo : v > p.hi ? p.hi : v; }
  function labelOf(p, v) { return p.labels ? (p.labels[v - p.lo] !== undefined ? p.labels[v - p.lo] : String(v)) : String(v); }

  function splitSyx(bytes) {
    const out = []; let i = 0;
    while (i < bytes.length) {
      if (bytes[i] === 0xF0) { let j = i + 1; while (j < bytes.length && bytes[j] !== 0xF7) j++; if (j < bytes.length) out.push(Uint8Array.from(bytes.slice(i, j + 1))); i = j + 1; } else i++;
    }
    return out;
  }
  // -> {kind:'stored', n} | {kind:'current', len} | null.   stored = 154 octets, octet 7 = 1, octet 8 = numero 0..127
  function classify(m) {
    if (m.length < 10) return null;
    for (let i = 0; i < HEAD.length; i++) if (m[i] !== HEAD[i]) return null;
    if (m[m.length - 1] !== 0xF7) return null;
    if (m.length === STORED_LEN && m[7] === 0x01 && m[8] < 128) return { kind: 'stored', n: m[8] };
    if (m.length >= STORED_LEN && m[7] === 0x00) return { kind: 'current', len: m.length };
    return null;
  }
  function nameOf(d, off) {
    off = off === undefined ? NAME_OFF : off; let s = '';
    for (let i = 0; i < NAME_LEN; i++) { const c = d[off + i]; s += (c >= 32 && c < 127) ? String.fromCharCode(c) : ' '; }
    return s.replace(/\s+$/, '');
  }
  function setName(d, name) {
    for (let i = 0; i < NAME_LEN; i++) { const c = name.charCodeAt(i); d[NAME_OFF + i] = (i < name.length && c >= 32 && c < 127) ? c : 32; }
  }
  // dump envoye vers le tampon d'edition : memes octets, octets 7 et 8 a 0 (comme BS2-Web)
  function toEditBuffer(d) { const o = Uint8Array.from(d); o[7] = 0; o[8] = 0; return o; }
  function toStored(d, n) { const o = Uint8Array.from(d); o[7] = 1; o[8] = n; return o; }

  // ---- dumps de 156 octets (firmware recent) : 2 octets de plus que les 154 documentes. Leur position n'est pas documentee ;
  // on la deduit en comparant avec des patchs de reference deja connus (banque importee) : on retire 2 octets a la position p
  // qui redonne le plus d'octets identiques. Retourne le score total par position.
  const dropPair = (d, p) => { const o = new Uint8Array(d.length - 2); o.set(d.subarray(0, p)); o.set(d.subarray(p + 2), p); return o; };
  function inferInsert(pairs) {   // pairs : [{dump156, ref154}]
    const tot = {}; let n = 0;
    for (const { dump156, ref154 } of pairs) {
      n++;
      for (let p = 7; p <= 136; p++) {
        const c = dropPair(dump156, p); let s = 0;
        for (let i = 9; i < 153; i++) if (c[i] === ref154[i]) s++;
        tot[p] = (tot[p] || 0) + s;
      }
    }
    let best = -1, bp = -1; for (const [p, s] of Object.entries(tot)) if (s > best) { best = s; bp = +p; }
    return { p: bp, ratio: n ? best / (n * 144) : 0 };
  }

  // ---- messages MIDI d'un parametre (canal 0-15)
  function messages(p, v, ch) {
    ch = ch || 0; const cc = 0xB0 | ch;
    if (p.type === 'nrpn') return [[cc, 99, 0], [cc, 98, p.num], [cc, 6, v]];
    if (p.bits === 8) return [[cc, p.num, v >> 1], [cc, p.lsb, (v & 1) ? 64 : 0]];
    return [[cc, p.num, v]];
  }
  // ---- recepteur : alimente par des messages 3 octets, rend {p, v} des qu'une valeur est connue
  // CC 8 bits : MSB (CC n) puis LSB (CC n+32, 0 ou 64) ; NRPN : CC99 (MSB=0), CC98 (numero), CC6 (valeur)
  function makeReceiver() {
    let nrM = 0, nrL = -1; const msb = {}, bit = {};
    return function (st, d1, d2) {
      if ((st & 0xF0) !== 0xB0) return null;
      if (d1 === 99) { nrM = d2; return null; }
      if (d1 === 98) { nrL = d2; return null; }
      if (d1 === 6) return (nrM === 0 && byNRPN[nrL]) ? { p: byNRPN[nrL], v: d2 } : null;
      const p = byCC[d1];
      if (p) {
        if (p.bits !== 8) return { p, v: d2 };
        msb[p.num] = d2; return { p, v: d2 * 2 + (bit[p.num] || 0) };
      }
      const q = byLSB[d1];
      if (q) { bit[q.num] = d2 >= 64 ? 1 : 0; return msb[q.num] === undefined ? null : { p: q, v: msb[q.num] * 2 + bit[q.num] }; }
      return null;
    };
  }

  // ---- JSON lisible
  function toObj(d) {
    const o = { name: nameOf(d), params: {} };
    for (const p of PARAMS) if (p.sx) o.params[p.id] = readRaw(p, d);
    o.hex = Array.from(d, b => b.toString(16).padStart(2, '0')).join('');
    return o;
  }
  function fromObj(o) {
    const d = Uint8Array.from(o.hex.match(/../g).map(h => parseInt(h, 16)));
    return d;
  }

  const api = { PARAMS, byId, byCC, byNRPN, HEAD, STORED_LEN, NAME_OFF, NAME_LEN, REQUEST_CURRENT, readRaw, writeRaw, clampRaw, labelOf,
    splitSyx, classify, nameOf, setName, toEditBuffer, toStored, dropPair, inferInsert, messages, makeReceiver, toObj, fromObj };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Codec = api;
})(typeof window !== 'undefined' ? window : globalThis);
