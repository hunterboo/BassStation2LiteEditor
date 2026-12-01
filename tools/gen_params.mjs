// Genere renderer/params.js a partir des definitions de BS2-Web (github.com/francoisgeorgy/bs2-web, src/bass-station-2).
// Usage : node tools/gen_params.mjs <dossier bass-station-2 de BS2-Web copie en ESM> > renderer/params.js
import path from 'path';
const dir = path.resolve(process.argv[2]);
const {control} = await import(dir + '/cc.js');
const {nrpn} = await import(dir + '/nrpn.js');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const GROUPS = [   // [regex sur le nom, onglet, section]
  [/^Osc1/, 'osc', 'Osc 1'], [/^Osc2/, 'osc', 'Osc 2'], [/^Osc 1 2 Sync|^Osc Error/, 'osc', 'Osc 1+2'],
  [/^Sub Osc/, 'osc', 'Sub Osc'], [/^Mixer/, 'osc', 'Mixer'],
  [/^Filter/, 'filt', 'Filter'], [/^Mod Env/, 'filt', 'Mod Env'], [/^Amp Env/, 'filt', 'Amp Env'],
  [/^Fx|^VCA/, 'filt', 'FX / VCA'],
  [/^LFO1/, 'lfo', 'LFO 1'], [/^LFO2/, 'lfo', 'LFO 2'],
  [/^Mod Wheel|^Osc Pitch Bend/, 'perf', 'Wheels'], [/^Aftertouch/, 'perf', 'Aftertouch'],
  [/^Velocity|^Portamento|^Sustain|^Paraphonic/, 'perf', 'Keyboard'],
  [/^Arp/, 'arp', 'Arp']
];
const OVERRIDE = {
  'cc107': { lo: 40, hi: 88, labels: v => String(v - 64) },
  'nrpn107': { lo: 0, hi: 1, toggle: true },
  // la table SysEx publiee donne le masque [0x01,0x7C] (6 bits) : faux. Sur la banque reelle l'octet 101 vaut 2 au repos (centre = 64),
  // donc le masque est [0x03,0x7C] (7 bits). Corrige d'apres les donnees (cf. tools/selftest.js).
  'cc72': { mask: [0x03, 0x7C] },
  // dump : 0..31 (32 rythmes), affiches 1..32
  'cc119': { lo: 0, hi: 31, labels: v => String(v + 1) }
};
const out = [];
function add(type, arr) {
  arr.forEach((c, i) => {
    if (!c) return;
    const ov = OVERRIDE[type + i] || {};
    const bits = c.lsb >= 0 ? 8 : 7;
    let lo = Math.min(...c.cc_range), hi = Math.max(...c.cc_range);
    if (ov.lo !== undefined) { lo = ov.lo; hi = ov.hi; }
    const g = GROUPS.find(g => g[0].test(c.name)); if (!g) throw new Error('groupe ? ' + c.name);
    const labels = [];
    for (let v = lo; v <= hi; v++) {
      let h; try { h = ov.labels ? ov.labels(v) : c.human(v); } catch (e) { h = v; }
      labels.push(String(h));
    }
    const trivial = labels.every((l, k) => l === String(lo + k));
    const sx = c.sysex && c.sysex.mask ? { o: c.sysex.offset, m: c.sysex.mask } : null;
    if (sx && ov.mask) sx.m = ov.mask;
    if (sx && c.sysex.f) sx.f = [c.sysex.f(0), c.sysex.f(1)];   // sous-osc octave : bit 0 -> 62, bit 1 -> 63
    const toggle = ov.toggle !== undefined ? ov.toggle : (c.on_off && hi - lo === 1);
    out.push({ id: type + '-' + i + '-' + slug(c.name), type, num: i, lsb: c.lsb, bits, name: c.name, tab: g[1], sec: g[2],
      lo, hi, def: c.init_value, toggle: !!toggle, labels: trivial ? null : labels, sx });
  });
}
add('cc', control); add('nrpn', nrpn);
// Controles hors patch (aucun octet dans le dump) : molette de modulation, volume, pitch bend, aftertouch de canal.
const live = (id, type, num, name, lo, hi, def, spring) => out.push({ id, type, num, lsb: -1, bits: 7, name, tab: 'perf', sec: type === 'cc' && num === 7 ? 'Keyboard' : (type === 'at' ? 'Aftertouch' : 'Wheels'),
  lo, hi, def, toggle: false, labels: null, sx: null, spring: !!spring });
live('cc-1-mod-wheel', 'cc', 1, 'Mod Wheel', 0, 127, 0, false);
live('cc-7-volume', 'cc', 7, 'Volume', 0, 127, 127, false);
live('bend-pitch-bend', 'bend', 0, 'Pitch Bend', -8192, 8191, 0, true);
live('at-channel-aftertouch', 'at', 0, 'Channel Aftertouch', 0, 127, 0, true);
console.log("'use strict';\n/* GENERE par tools/gen_params.mjs a partir de BS2-Web (MIT) - ne pas editer a la main. */\nwindow.PARAMS = " + JSON.stringify(out) + ';');
