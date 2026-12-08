'use strict';
/* Bass Station 2 Editor Lite - editeur de patchs + controleur MIDI (CC / NRPN) */
const $ = s => document.querySelector(s);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; };
const APP_VERSION = '0.5.2';
const { PARAMS } = Codec;
const TAB_ORDER = ['osc', 'filt', 'lfo', 'perf', 'arp'];
const SEC_ORDER = ['Osc 1', 'Osc 2', 'Osc 1+2', 'Sub Osc', 'Mixer', 'Filter', 'Amp Env', 'Mod Env', 'FX / VCA', 'LFO 1', 'LFO 2', 'Keyboard', 'Wheels', 'Aftertouch', 'Arp'];
const hex2 = b => b.toString(16).padStart(2, '0').toUpperCase();
const key3 = n => String(n).padStart(3, '0');

// ---------------------------------------------------------------- etat
const store = { patches: {}, orig: {}, current: null };   // patches[n] = Uint8Array(154)
const live = {};                         // valeurs des parametres hors dump (ex. Sustain)
let sel = 0, tab = 'osc', filter = '';
let midi = { access: null, inp: null, out: null };
const rx = Codec.makeReceiver();
let pendingDump = null, fetching = false, abortFetch = false, fastSink = null;
let bufSel = null, syncTimer = null;     // bufSel : patch que le tampon d'edition du synthe est cense contenir
const lastSent = {};                      // anti-boucle : horodatage du dernier envoi par parametre
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitDump = ms => new Promise(res => { const f = v => { clearTimeout(t); res(v); }; const t = setTimeout(() => { if (pendingDump === f) { pendingDump = null; res(null); } }, ms); pendingDump = f; });

const rawOf = k => k === 'CUR' ? (store.current && store.current.raw) : store.patches[k];
const isMod = k => { const a = rawOf(k), o = store.orig[k]; if (!a) return false; if (!o) return false; return Buffer_ne(a, o); };
function Buffer_ne(a, b) { if (a.length !== b.length) return true; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true; return false; }
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode.apply(null, u8.subarray(i, i + 4096)); return btoa(s); };

// ---------------------------------------------------------------- stockage JSON
function storeJson() {
  const patches = {};
  for (const n of Object.keys(store.patches).map(Number).sort((a, b) => a - b)) patches[key3(n)] = Codec.toObj(store.patches[n]);
  return JSON.stringify({ version: 1, app: 'BassStation2EditorLite ' + APP_VERSION, count: Object.keys(patches).length, patches }, null, 2);
}
function loadStoreJson(text) {
  const j = JSON.parse(text); let n = 0;
  for (const [k, v] of Object.entries(j.patches || {})) {
    const d = Codec.fromObj(v); if (d.length !== Codec.STORED_LEN) continue;
    const i = parseInt(k, 10); store.patches[i] = d; store.orig[i] = Uint8Array.from(d); n++;
  }
  return n;
}
async function persist() {
  const M = I18N.M();
  if (!window.api) { $('#storeState').textContent = M.storeBrowser; return; }
  const r = await window.api.writeStore(storeJson());
  $('#storeState').textContent = r.ok ? M.storeSaved(Object.keys(store.patches).length, r.path) : M.storeFail(r.error);
}
let saveTimer = null; const persistSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 1200); };

// ---------------------------------------------------------------- MIDI
const chan = () => +$('#midiCh').value - 1;
function sendBytes(bytes, label) {
  if (!midi.out) { $('#lastOut').textContent = I18N.M().noOut; return false; }
  midi.out.send(bytes);
  if (label) $('#lastOut').textContent = I18N.M().msgOut(label);
  return true;
}
// ---- Edition directe : le tampon d'edition du synthe (patch en cours) suit les modifications de l'editeur.
// Si le tampon contient un autre patch que celui qu'on edite, on y envoie d'abord le patch complet ; ensuite chaque
// modification part en CC/NRPN. Rien n'est ecrit dans les memoires du synthe (voir « Enregistrer les patchs modifies »).
function liveSync(k) {
  const r = rawOf(k); if (!r || !midi.out) return false;
  midi.out.send(Codec.toEditBuffer(r)); bufSel = k;
  $('#lastOut').textContent = I18N.M().liveBuffer(k === 'CUR' ? Codec.nameOf(r) : Codec.nameOf(r) || String(k)); return true;
}
function sendParam(p, v) {
  if (!$('#live').checked) return;
  if (!midi.out) { $('#lastOut').textContent = I18N.M().noOut; return; }
  if (bufSel !== sel) { if (rawOf(sel)) { liveSync(sel); return; } }
  for (const m of Codec.messages(p, v, chan())) midi.out.send(m);
  lastSent[p.id] = Date.now();
  $('#lastOut').textContent = I18N.M().msgOut(`${p.name} = ${Codec.labelOf(p, v)} (${p.type === 'nrpn' ? 'NRPN ' + p.num : p.type === 'cc' ? 'CC ' + p.num : p.type})`);
}
function onMidi(ev) {
  const d = ev.data, M = I18N.M();
  if (d[0] === 0xF0) { handleSysex(d); return; }
  const st = d[0] & 0xF0;
  if (st === 0xC0 && (d[0] & 0x0F) === chan()) {
    $('#lastIn').textContent = M.msgIn('Program Change ' + d[1]);
    bufSel = d[1];
    if ($('#follow').checked) select(d[1], true);
  } else if (st === 0xB0 && (d[0] & 0x0F) === chan()) {
    const r = rx(d[0], d[1], d[2]);
    if (r && !$('#syncIn').checked) return;
    if (r) { applyIncoming(r.p, r.v); $('#lastIn').textContent = M.msgIn(`${r.p.name} = ${Codec.labelOf(r.p, Codec.clampRaw(r.p, r.v))}`); }
  }
}
// Un CC/NRPN du synthe (potard tourne sur la facade) met a jour l'affichage comme une edition utilisateur, SANS renvoi MIDI
// (ecriture directe dans le patch, sans passer par setValue). Il s'applique au patch que le tampon du synthe est cense contenir.
// Les messages recus juste apres un envoi du meme parametre sont ignores (echo eventuel).
function applyIncoming(p, v) {
  if (Date.now() - (lastSent[p.id] || 0) < 300) return;
  v = Codec.clampRaw(p, v);
  const key = (bufSel !== null && rawOf(bufSel)) ? bufSel : sel, raw = rawOf(key);
  if (p.sx && raw) { if (Codec.writeRaw(p, raw, v)) { if (key === sel) refreshMeta(); else buildList(); persistSoon(); } } else live[p.id] = v;
  if (key === sel && refs[p.id]) refs[p.id].set(v, true);
}
function handleSysex(d) {
  const M = I18N.M(), c = Codec.classify(d);
  if (!c) return;
  if (fastSink && c.kind === 'stored') { fastSink(c.n, Uint8Array.from(d)); return; }
  if (pendingDump && (c.kind === 'current' || c.kind === 'stored')) { const f = pendingDump; pendingDump = null; f(Uint8Array.from(d)); return; }
  if (c.kind === 'stored') { store.patches[c.n] = Uint8Array.from(d); store.orig[c.n] = Uint8Array.from(d); buildList(); persistSoon(); $('#lastIn').textContent = M.msgIn('SysEx patch ' + c.n); if (sel === c.n) render(); return; }
  if (d.length === Codec.STORED_LEN) {
    store.current = { raw: Uint8Array.from(d) }; store.orig.CUR = Uint8Array.from(d); bufSel = 'CUR'; $('#lastIn').textContent = M.gotCurrent(Codec.nameOf(d)); select('CUR'); return;
  }
}
function bindPorts() {
  const a = midi.access; if (!a) return; const M = I18N.M();
  const fill = (sel_, ports, keep) => {
    const cur = keep || sel_.value; sel_.innerHTML = '';
    for (const p of ports) { const o = el('option', '', p.name); o.value = p.id; sel_.appendChild(o); }
    if (ports.length) { const m = [...sel_.options].find(o => o.value === cur) || [...sel_.options].find(o => /bass\s*station/i.test(o.text)) || sel_.options[0]; sel_.value = m.value; }
  };
  const ins = [...a.inputs.values()], outs = [...a.outputs.values()];
  fill($('#midiIn'), ins); fill($('#midiOut'), outs);
  $('#midiState').textContent = (ins.length || outs.length) ? M.midiOk(ins.length, outs.length) : M.midiNone;
  pickPorts();
}
function pickPorts() {
  const a = midi.access; if (!a) return;
  if (midi.inp) midi.inp.onmidimessage = null;
  midi.inp = a.inputs.get($('#midiIn').value) || null; midi.out = a.outputs.get($('#midiOut').value) || null;
  if (midi.inp) midi.inp.onmidimessage = onMidi;
}
async function initMidi() {
  try {
    midi.access = await navigator.requestMIDIAccess({ sysex: true });
    midi.access.onstatechange = bindPorts; bindPorts();
  } catch (e) { $('#midiState').textContent = I18N.M().midiDenied + e.message; }
}

// ---------------------------------------------------------------- recuperation de toute la banque depuis le synthe
async function fetchBank() {
  const M = I18N.M(), st = $('#storeState');
  if (fetching) { abortFetch = true; return; }
  if (!midi.inp || !midi.out) { $('#lastIn').textContent = M.fetchNoSynth; return; }
  if (!confirm(M.fetchConfirm)) return;
  fetching = true; abortFetch = false; $('#btnFetch').textContent = M.btnFetchStop;
  const got = {}; let ok = 0, ko = 0;
  const before = {}; for (const k of Object.keys(store.orig)) before[k] = store.orig[k];   // reference : banque deja connue
  // Mode rapide (comme Novation Components) : une requete 0x41 par patch, envoyees d'affilee ; le synthe repond en flux (~6 ms par patch)
  let last = Date.now(); fastSink = (n, d) => { got[n] = d; last = Date.now(); };
  try {
    for (let round = 0; round < 3 && !abortFetch; round++) {
      const miss = []; for (let n = 0; n < 128; n++) if (!got[n]) miss.push(n);
      if (!miss.length) break;
      $('#lastIn').textContent = M.fetchModeFast + ' — ' + M.fetchProgress(128 - miss.length, 128 - miss.length);
      last = Date.now();
      for (let i = 0; i < miss.length; i++) { midi.out.send(Codec.requestStored(miss[i])); if (i % 8 === 7) await sleep(4); }
      const t0 = Date.now();
      while (!abortFetch && Object.keys(got).length < 128 && Date.now() - last < 1200 && Date.now() - t0 < 8000) await sleep(40);
    }
  } finally { fastSink = null; }
  ok = Object.keys(got).length; const fastOk = ok;
  for (let n = 0; n < 128 && !abortFetch; n++) {
    if (got[n]) continue;
    $('#lastIn').textContent = M.fetchModeSlow + ' — ' + M.fetchProgress(n, ok);
    let d = null;
    for (let tries = 0; tries < 2 && !d && !abortFetch; tries++) {
      midi.out.send([0xC0 | chan(), n]); await sleep(120);
      midi.out.send(Codec.REQUEST_CURRENT); d = await waitDump(1500);
    }
    if (d) { got[n] = d; ok++; } else ko++;
  }
  fetching = false; $('#btnFetch').textContent = M.btnFetch;
  const lens = new Set(Object.values(got).map(d => d.length));
  const lenTxt = Object.entries(Object.values(got).reduce((a, d) => (a[d.length] = (a[d.length] || 0) + 1, a), {})).map(([l, c]) => `${c}×${l}`).join(', ');
  let msg = (abortFetch ? M.fetchStopped(ok) : M.fetchDone(ok, ko)) + ` (${fastOk === 128 ? M.fetchModeFast : fastOk ? M.fetchModeFast + ' ' + fastOk + ' + ' + M.fetchModeSlow : M.fetchModeSlow})` + (lenTxt ? ` [${lenTxt} o]` : '');
  const hdr = {}; for (const d of Object.values(got)) { const h = d[7] + '/' + d[8]; hdr[h] = (hdr[h] || 0) + 1; }
  const hdrTxt = Object.keys(hdr).length > 3 ? '…' : Object.keys(hdr).join(' ');
  let same = 0, cmp = 0; for (const [n, d] of Object.entries(got)) if (d.length === Codec.STORED_LEN && before[n]) { cmp++; let eq = true; for (let i = 9; i < 153 && eq; i++) if (d[i] !== before[n][i]) eq = false; if (eq) same++; }
  if (cmp) msg += ` ${same}/${cmp} = ref.`;
  msg += ` {7/8: ${hdrTxt}}`;
  for (const [n, d] of Object.entries(got)) if (d.length === Codec.STORED_LEN) { const x = Codec.toStored(d, +n); store.patches[n] = x; store.orig[n] = Uint8Array.from(x); delete got[n]; }
  const odd = Object.keys(got).length; if (odd) msg += ` (${odd} ${M.fetchBadLen})`;
  $('#lastIn').textContent = msg; buildList(); persistSoon(); render();
}

// ---------------------------------------------------------------- enregistrement des patchs modifies dans la memoire du synthe
const modifiedList = () => Object.keys(store.patches).map(Number).filter(n => isMod(n)).sort((a, b) => a - b);
function updateStoreBtn() { const n = modifiedList().length, b = $('#btnStore'); if (!b) return; b.textContent = I18N.M().btnStore + (n ? I18N.M().storeCount(n) : ''); b.disabled = !n; }
async function storeModified() {
  const M = I18N.M(), mods = modifiedList();
  if (!mods.length) { $('#lastOut').textContent = M.storeNone; return; }
  if (!midi.inp || !midi.out) { $('#lastOut').textContent = M.storeNoSynth; return; }
  const list = mods.slice(0, 15).map(n => n + ' ' + patchName(n)).join(', ') + (mods.length > 15 ? ' …' : '');
  if (!confirm(M.storeConfirm(mods.length, list))) return;
  // 1) sauvegarde automatique des versions precedentes (celles du synthe) dans le dossier de donnees
  let bakPath = '';
  if (window.api && window.api.writeBackup) {
    const parts = mods.map(n => Codec.toStored(store.orig[n], n)); const out = new Uint8Array(parts.length * Codec.STORED_LEN); parts.forEach((p, i) => out.set(p, i * Codec.STORED_LEN));
    const d = new Date(), pad = x => String(x).padStart(2, '0');
    const r = await window.api.writeBackup(`BS2_avant-store_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.syx`, out);
    if (!r.ok) { $('#lastOut').textContent = M.storeFail(r.error); return; } bakPath = r.path;
  }
  fetching = true; $('#btnStore').disabled = true;
  // 2) ecriture : dump "memorise" (octet 7 = 1, octet 8 = numero) pour chaque patch
  for (let i = 0; i < mods.length; i++) { $('#lastOut').textContent = M.storeProgress(i + 1, mods.length); midi.out.send(Codec.toStored(store.patches[mods[i]], mods[i])); await sleep(300); }
  // 3) verification : relecture de chaque patch (PC + demande de dump) et comparaison
  let ok = 0; const bad = [];
  for (let i = 0; i < mods.length; i++) {
    const n = mods[i]; $('#lastOut').textContent = M.storeVerify(i + 1, mods.length);
    let d = null; for (let t = 0; t < 2 && !d; t++) { midi.out.send([0xC0 | chan(), n]); await sleep(150); midi.out.send(Codec.REQUEST_CURRENT); d = await waitDump(1500); }
    let same = !!d && d.length === Codec.STORED_LEN; if (same) for (let k = 9; k < 153; k++) if (d[k] !== store.patches[n][k]) { same = false; break; }
    if (same) { store.orig[n] = Uint8Array.from(store.patches[n]); ok++; } else bad.push(n);
  }
  fetching = false; $('#lastOut').textContent = M.storeDone(ok, bad.length, bad.join(', '), bakPath);
  persistSoon(); buildList(); render();
}

// ---------------------------------------------------------------- liste des patchs
function patchName(k) { const r = rawOf(k); return r ? Codec.nameOf(r) : ''; }
function buildList() {
  updateStoreBtn();
  const ul = $('#list'); ul.innerHTML = ''; const f = filter.toLowerCase();
  const keys = ['CUR', ...Array.from({ length: 128 }, (_, i) => i)];
  for (const k of keys) {
    if (k === 'CUR' && !store.current) continue;
    const nm = patchName(k);
    if (f && !(nm.toLowerCase().includes(f) || String(k) === f)) continue;
    const li = el('li', (k === sel ? 'sel ' : '') + (nm ? '' : 'empty ') + (isMod(k) ? 'mod' : ''));
    li.appendChild(el('b', '', k === 'CUR' ? '▶' : String(k))); li.appendChild(el('span', '', nm || '—'));
    if (isMod(k)) li.appendChild(el('i', '', ' ●'));
    li.onclick = () => select(k, false, true);
    ul.appendChild(li);
  }
}
function select(k, fromSynth, userClick) {
  sel = k; buildList(); render();
  const li = $('#list li.sel'); if (li) li.scrollIntoView({ block: 'nearest' });
  if (userClick && $('#live').checked && typeof k === 'number' && midi.out) { sendBytes([0xC0 | chan(), k], 'Program Change ' + k); bufSel = k; }
}
function refreshMeta() {
  const raw = rawOf(sel), M = I18N.M();
  $('#pnum').textContent = sel === 'CUR' ? '▶' : M.patchNo(sel);
  const pn = $('#pname'); if (document.activeElement !== pn) pn.value = raw ? Codec.nameOf(raw) : '';
  pn.disabled = !raw; $('#pmod').textContent = isMod(sel) ? '● ' + M.modified : '';
  $('#btnRevert').disabled = !isMod(sel);
  buildList();
}

// ---------------------------------------------------------------- panneau de controles
const refs = {};
function valueOf(p) {
  const raw = rawOf(sel);
  if (p.sx && raw) return Codec.readRaw(p, raw);
  return live[p.id] !== undefined ? live[p.id] : p.def;
}
function setValue(p, v) {
  v = Codec.clampRaw(p, v);
  const raw = rawOf(sel);
  if (p.sx) { if (!raw) return; Codec.writeRaw(p, raw, v); refreshMeta(); persistSoon(); } else live[p.id] = v;
  sendParam(p, v);
}
function control(p) {
  const M = I18N.M(), box = el('div', 'ctl');
  const n = el('div', 'n', p.name); box.appendChild(n);
  const range = p.hi - p.lo;
  const strLabels = p.labels && p.labels.some(l => isNaN(+l));
  if (p.toggle) {
    box.className = 'ctl sw'; const b = el('button', 'tg', ''); box.appendChild(b);
    const set = (v, fromMidi) => { b.classList.toggle('on', v === p.hi); b.textContent = v === p.hi ? 'ON' : 'OFF'; b._v = v; };
    b.onclick = () => { const v = b._v === p.hi ? p.lo : p.hi; set(v); setValue(p, v); };
    refs[p.id] = { set, box }; return box;
  }
  if (range < 8 || (strLabels && range < 40)) {
    box.className = 'ctl sw'; const s = document.createElement('select');
    for (let v = p.lo; v <= p.hi; v++) { const o = el('option', '', Codec.labelOf(p, v)); o.value = v; s.appendChild(o); }
    s.onchange = () => setValue(p, +s.value); box.appendChild(s);
    refs[p.id] = { set: v => { s.value = v; }, box }; return box;
  }
  const r = document.createElement('input'); r.type = 'range'; r.min = p.lo; r.max = p.hi; r.step = 1; r.title = M.dblReset;
  const val = el('div', 'v', '');
  r.oninput = () => { val.textContent = Codec.labelOf(p, +r.value); setValue(p, +r.value); };
  r.ondblclick = () => { r.value = p.def; r.oninput(); };
  if (p.spring) r.onchange = () => { r.value = p.def; r.oninput(); };   // pitch bend / aftertouch : retour au repos au relachement
  box.appendChild(r); box.appendChild(val);
  refs[p.id] = { set: (v, fromMidi) => { r.value = v; val.textContent = Codec.labelOf(p, v); if (fromMidi) { box.classList.add('rx'); clearTimeout(box._t); box._t = setTimeout(() => box.classList.remove('rx'), 400); } }, box };
  return box;
}
function render() {
  const M = I18N.M(), panel = $('#panel'), tabs = $('#tabs');
  tabs.innerHTML = '';
  for (const t of TAB_ORDER) { const b = el('button', t === tab ? 'act' : '', M.tabs[t]); b.onclick = () => { tab = t; render(); }; tabs.appendChild(b); }
  panel.innerHTML = ''; for (const k of Object.keys(refs)) delete refs[k];
  const secs = {};
  for (const p of PARAMS) if (p.tab === tab) (secs[p.sec] = secs[p.sec] || []).push(p);
  const raw = rawOf(sel);
  if (!raw && tab !== 'arp' && !PARAMS.some(p => !p.sx && p.tab === tab)) panel.appendChild(el('div', 'hint', M.empty));
  const order = Object.keys(secs).sort((a, b) => SEC_ORDER.indexOf(a) - SEC_ORDER.indexOf(b));
  for (const s of order) { const list = secs[s];
    const sec = el('div', 'sec'); sec.appendChild(el('h3', '', M.secs[s] || s));
    for (const p of list) { const c = control(p); sec.appendChild(c); refs[p.id].set(valueOf(p)); }
    panel.appendChild(sec);
  }
  refreshMeta();
}

// ---------------------------------------------------------------- actions
function addMessages(msgs) { let n = 0; for (const m of msgs) { const c = Codec.classify(m); if (c && c.kind === 'stored') { store.patches[c.n] = Uint8Array.from(m); store.orig[c.n] = Uint8Array.from(m); n++; } } return n; }
const download = (name, bytes) => { if (window.api) return window.api.saveSyx(name, bytes, I18N.lang()); const a = el('a'); a.href = URL.createObjectURL(new Blob([bytes])); a.download = name; a.click(); };
function wire() {
  $('#btnImport').onclick = async () => {
    const M = I18N.M(); const r = window.api ? await window.api.openSyx(I18N.lang()) : null; if (!r || !r.ok) return;
    const n = addMessages(Codec.splitSyx(new Uint8Array(r.data)));
    $('#lastIn').textContent = n ? M.imported(n, r.name) : M.importNone;
    if (n) { persist(); if (!rawOf(sel)) sel = Math.min(...Object.keys(store.patches).map(Number)); render(); }
  };
  $('#btnExport').onclick = () => {
    const parts = Object.keys(store.patches).map(Number).sort((a, b) => a - b).map(n => Codec.toStored(store.patches[n], n));
    const out = new Uint8Array(parts.length * Codec.STORED_LEN); parts.forEach((p, i) => out.set(p, i * Codec.STORED_LEN)); download('BassStation2_bank.syx', out);
  };
  $('#btnFetch').onclick = fetchBank; $('#btnStore').onclick = storeModified;
  $('#btnRevert').onclick = () => { const o = store.orig[sel]; if (o) { rawOf(sel).set(o); persistSoon(); render(); if ($('#live').checked) liveSync(sel); } };
  $('#pname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('#pname').onblur = () => refreshMeta();
  $('#pname').oninput = e => { const r = rawOf(sel); if (r) { Codec.setName(r, e.target.value.slice(0, 16)); persistSoon(); buildList(); $('#pmod').textContent = isMod(sel) ? '● ' + I18N.M().modified : ''; } };
  $('#search').oninput = e => { filter = e.target.value.trim(); buildList(); };
  $('#midiIn').onchange = $('#midiOut').onchange = pickPorts;
  const ch = $('#midiCh'); for (let i = 1; i <= 16; i++) ch.appendChild(Object.assign(el('option', '', String(i)), { value: i }));
  try { ch.value = localStorage.getItem('bs2.ch') || 1; } catch (e) {} ch.onchange = () => { try { localStorage.setItem('bs2.ch', ch.value); } catch (e) {} };
  $('#langToggle').onclick = () => I18N.setLang(I18N.lang() === 'fr' ? 'en' : 'fr');
  I18N.onChange(() => { I18N.apply(); updateStoreBtn(); $('#langToggle').textContent = I18N.lang() === 'fr' ? 'EN' : 'FR'; render(); bindPorts(); });
}
(async function main() {
  wire(); I18N.apply(); $('#langToggle').textContent = I18N.lang() === 'fr' ? 'EN' : 'FR';
  if (window.api) { const r = await window.api.readStore(); if (r.ok) { try { loadStoreJson(r.text); } catch (e) { console.error(e); } } }
  const first = Object.keys(store.patches).map(Number).sort((a, b) => a - b)[0]; if (first !== undefined) sel = first;
  $('#foot').textContent = 'Bass Station 2 Editor Lite v' + APP_VERSION;
  buildList(); render(); initMidi();
})();
