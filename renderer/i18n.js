'use strict';
/* Bass Station 2 Editor Lite - textes d'interface FR/EN (ne touche pas aux identifiants de parametres) */
(function (root) {
  const KEY = 'bs2.lang';
  let lang = 'fr';
  try { const s = localStorage.getItem(KEY); lang = (s === 'fr' || s === 'en') ? s : ((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch (e) {}
  const T = {
    fr: {
      title: 'Bass Station 2', sub: 'Editor Lite', langTitle: 'Switch to English',
      midi: 'MIDI', midiIn: 'Entrée MIDI', midiOut: 'Sortie MIDI', channel: 'Canal', midiInit: 'MIDI en cours d\'initialisation…',
      midiNone: 'Aucun port MIDI trouvé', midiDenied: 'Accès MIDI refusé : ', midiOk: (i, o) => `${i} entrée(s), ${o} sortie(s)`,
      follow: 'Suivre le Program Change du synthé', liveSend: 'Envoyer les modifications au synthé en direct', pcOnSelect: 'Envoyer un Program Change au clic sur un patch',
      patches: 'Patchs', btnRequest: 'Demander le patch courant', btnImport: 'Importer .syx', btnExport: 'Exporter la banque (.syx)', btnExportOne: 'Exporter ce patch (.syx)',
      btnSend: 'Envoyer ce patch au synthé', btnSendTitle: 'Envoie le patch dans le tampon d\'édition du synthé (ne l\'écrit pas en mémoire)', btnRevert: 'Annuler les modifications',
      btnRaw: 'Exporter le dernier dump brut', rawHint: 'Dump de 156 octets non décodé : exportez-le pour analyse.',
      search: 'Rechercher…', all: 'Tous', init: '— (patch vide) —',
      modified: 'modifié', patchNo: n => 'Patch ' + n, storeSaved: (n, p) => `${n} patch(s) enregistré(s) — ${p}`, storeFail: e => 'Échec de l\'enregistrement : ' + e, storeBrowser: 'Mode navigateur : pas d\'enregistrement',
      imported: (n, f) => `${n} patch(s) importé(s) depuis ${f}`, importNone: 'Aucun patch Bass Station 2 reconnu dans ce fichier.',
      gotCurrent: n => `Dump courant reçu : « ${n} »`, got156: (n, l) => `Dump courant de ${l} octets reçu (« ${n} ») : format non décodé`,
      requested: 'Demande envoyée au synthé…', sent: 'Patch envoyé dans le tampon d\'édition', noOut: 'Aucune sortie MIDI sélectionnée',
      nameEdit: 'Nom du patch (16 caractères max)', empty: 'Aucun patch. Importez une banque .syx exportée de Novation Components.',
      tabs: { osc: 'Oscillateurs / Mixer', filt: 'Filtre / Enveloppes', lfo: 'LFO', perf: 'Clavier / Molettes', arp: 'Arpégiateur' },
      secs: { 'Osc 1': 'Oscillateur 1', 'Osc 2': 'Oscillateur 2', 'Osc 1+2': 'Osc 1 + 2', 'Sub Osc': 'Sub Osc', 'Mixer': 'Mixer', 'Filter': 'Filtre', 'Mod Env': 'Enveloppe de modulation', 'Amp Env': 'Enveloppe d\'amplitude', 'FX / VCA': 'FX / VCA', 'LFO 1': 'LFO 1', 'LFO 2': 'LFO 2', 'Wheels': 'Molettes', 'Aftertouch': 'Aftertouch', 'Keyboard': 'Clavier', 'Arp': 'Arpégiateur' },
      msgIn: s => 'Reçu : ' + s, msgOut: s => 'Envoyé : ' + s, dblReset: 'Double-clic : valeur par défaut'
    },
    en: {
      title: 'Bass Station 2', sub: 'Editor Lite', langTitle: 'Passer en français',
      midi: 'MIDI', midiIn: 'MIDI input', midiOut: 'MIDI output', channel: 'Channel', midiInit: 'Initialising MIDI…',
      midiNone: 'No MIDI port found', midiDenied: 'MIDI access denied: ', midiOk: (i, o) => `${i} input(s), ${o} output(s)`,
      follow: 'Follow the synth\'s Program Change', liveSend: 'Send changes to the synth live', pcOnSelect: 'Send a Program Change when clicking a patch',
      patches: 'Patches', btnRequest: 'Request current patch', btnImport: 'Import .syx', btnExport: 'Export bank (.syx)', btnExportOne: 'Export this patch (.syx)',
      btnSend: 'Send this patch to the synth', btnSendTitle: 'Sends the patch to the synth\'s edit buffer (does not store it in memory)', btnRevert: 'Discard changes',
      btnRaw: 'Export last raw dump', rawHint: '156-byte dump not decoded: please export it for analysis.',
      search: 'Search…', all: 'All', init: '— (empty patch) —',
      modified: 'modified', patchNo: n => 'Patch ' + n, storeSaved: (n, p) => `${n} patch(es) saved — ${p}`, storeFail: e => 'Save failed: ' + e, storeBrowser: 'Browser mode: nothing is saved',
      imported: (n, f) => `${n} patch(es) imported from ${f}`, importNone: 'No Bass Station 2 patch recognised in this file.',
      gotCurrent: n => `Current dump received: "${n}"`, got156: (n, l) => `${l}-byte current dump received ("${n}"): format not decoded`,
      requested: 'Request sent to the synth…', sent: 'Patch sent to the edit buffer', noOut: 'No MIDI output selected',
      nameEdit: 'Patch name (16 characters max)', empty: 'No patches. Import a .syx bank exported from Novation Components.',
      tabs: { osc: 'Oscillators / Mixer', filt: 'Filter / Envelopes', lfo: 'LFO', perf: 'Keyboard / Wheels', arp: 'Arpeggiator' },
      secs: { 'Osc 1': 'Oscillator 1', 'Osc 2': 'Oscillator 2', 'Osc 1+2': 'Osc 1 + 2', 'Sub Osc': 'Sub Osc', 'Mixer': 'Mixer', 'Filter': 'Filter', 'Mod Env': 'Modulation envelope', 'Amp Env': 'Amplitude envelope', 'FX / VCA': 'FX / VCA', 'LFO 1': 'LFO 1', 'LFO 2': 'LFO 2', 'Wheels': 'Wheels', 'Aftertouch': 'Aftertouch', 'Keyboard': 'Keyboard', 'Arp': 'Arpeggiator' },
      msgIn: s => 'Received: ' + s, msgOut: s => 'Sent: ' + s, dblReset: 'Double-click: default value'
    }
  };
  const listeners = [];
  root.I18N = {
    M: () => T[lang], lang: () => lang, onChange: fn => listeners.push(fn),
    setLang(l) { if (l !== 'fr' && l !== 'en') return; lang = l; try { localStorage.setItem(KEY, l); } catch (e) {} document.documentElement.lang = l; listeners.forEach(f => f()); },
    apply() {
      const M = T[lang];
      document.querySelectorAll('[data-i18n]').forEach(e => { const v = M[e.dataset.i18n]; if (typeof v === 'string') e.textContent = v; });
      document.querySelectorAll('[data-i18n-title]').forEach(e => { const v = M[e.dataset.i18nTitle]; if (typeof v === 'string') e.title = v; });
      document.querySelectorAll('[data-i18n-ph]').forEach(e => { const v = M[e.dataset.i18nPh]; if (typeof v === 'string') e.placeholder = v; });
    }
  };
})(window);
