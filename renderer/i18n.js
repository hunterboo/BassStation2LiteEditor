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
      patches: 'Patchs', btnImport: 'Importer .syx', btnExport: 'Exporter la banque (.syx)',
      btnSend: 'Envoyer ce patch au synthé', btnSendTitle: 'Envoie le patch dans le tampon d\'édition du synthé (ne l\'écrit pas en mémoire)', btnRevert: 'Annuler les modifications',
      btnFetch: 'Récupérer tous les patchs du synthé', btnFetchTitle: 'Lit les 128 patchs directement depuis le Bass Station 2 (Program Change + demande de dump)', btnFetchStop: 'Arrêter la récupération',
      fetchConfirm: 'Récupérer les 128 patchs du synthé ?\n\nLe synthé passera successivement sur chaque patch : les modifications non sauvegardées du patch en cours seront perdues, et il restera sur le patch 127.',
      fetchProgress: (n, ok) => `Récupération… patch ${n}/128 (${ok} reçu(s))`, fetchDone: (ok, ko) => `Récupération terminée : ${ok} patch(s) reçu(s)` + (ko ? `, ${ko} sans réponse` : ''),
      fetchStopped: ok => `Récupération interrompue : ${ok} patch(s) reçu(s)`, fetchNoSynth: 'Sélectionnez l\'entrée ET la sortie MIDI du synthé.',
      fetchLayout: (p, r) => `Dumps de 156 octets : 2 octets supplémentaires repérés à l'offset ${p} (concordance ${Math.round(r * 100)} %), patchs convertis.`,
      fetchNoRef: 'Dumps de 156 octets reçus mais format inconnu : importez d\'abord une banque .syx (référence) ou exportez le dump brut.',
      btnSendCur: 'Envoyer le patch courant', btnStore: 'Enregistrer les patchs modifiés', btnStoreTitle: 'Écrit dans la mémoire du synthé tous les patchs modifiés (sauvegarde automatique avant, vérification après)',
      storeNone: 'Aucun patch modifié.', storeNoSynth: 'Sélectionnez l\'entrée ET la sortie MIDI du synthé.',
      storeConfirm: (n, l) => `Écrire ${n} patch(s) modifié(s) dans la mémoire du synthé ?\n\n${l}\n\nLes patchs actuels du synthé seront ÉCRASÉS (une copie est sauvegardée automatiquement avant).`,
      storeProgress: (i, n) => `Écriture… ${i}/${n}`, storeVerify: (i, n) => `Vérification… ${i}/${n}`,
      storeDone: (ok, ko, bad, path) => `Enregistrement : ${ok} patch(s) écrit(s) et vérifié(s)` + (ko ? `, ${ko} non vérifié(s) : ${bad}` : '') + (path ? ` — sauvegarde : ${path}` : ''),
      storeCount: n => ` (${n})`,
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
      patches: 'Patches', btnImport: 'Import .syx', btnExport: 'Export bank (.syx)',
      btnSend: 'Send this patch to the synth', btnSendTitle: 'Sends the patch to the synth\'s edit buffer (does not store it in memory)', btnRevert: 'Discard changes',
      btnFetch: 'Get all patches from the synth', btnFetchTitle: 'Reads the 128 patches straight from the Bass Station 2 (Program Change + dump request)', btnFetchStop: 'Stop retrieval',
      fetchConfirm: 'Retrieve the 128 patches from the synth?\n\nThe synth will step through every patch: unsaved changes to the current patch will be lost, and it will end on patch 127.',
      fetchProgress: (n, ok) => `Retrieving… patch ${n}/128 (${ok} received)`, fetchDone: (ok, ko) => `Retrieval done: ${ok} patch(es) received` + (ko ? `, ${ko} without reply` : ''),
      fetchStopped: ok => `Retrieval stopped: ${ok} patch(es) received`, fetchNoSynth: 'Select the synth\'s MIDI input AND output.',
      fetchLayout: (p, r) => `156-byte dumps: 2 extra bytes found at offset ${p} (${Math.round(r * 100)}% match), patches converted.`,
      fetchNoRef: 'Got 156-byte dumps but the format is unknown: import a .syx bank first (reference) or export the raw dump.',
      btnSendCur: 'Send current patch', btnStore: 'Store modified patches', btnStoreTitle: 'Writes every modified patch into the synth\'s memory (automatic backup first, verification afterwards)',
      storeNone: 'No modified patch.', storeNoSynth: 'Select the synth\'s MIDI input AND output.',
      storeConfirm: (n, l) => `Write ${n} modified patch(es) into the synth's memory?\n\n${l}\n\nThe synth's current patches will be OVERWRITTEN (a copy is saved automatically first).`,
      storeProgress: (i, n) => `Writing… ${i}/${n}`, storeVerify: (i, n) => `Verifying… ${i}/${n}`,
      storeDone: (ok, ko, bad, path) => `Store: ${ok} patch(es) written and verified` + (ko ? `, ${ko} not verified: ${bad}` : '') + (path ? ` — backup: ${path}` : ''),
      storeCount: n => ` (${n})`,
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
