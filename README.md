# Bass Station 2 Editor Lite

Éditeur de patchs et contrôleur MIDI pour le **Novation Bass Station 2** (Electron, Windows/macOS/Linux). Même architecture que *Mininova Editor Lite*.

## Fonctions (v0.3)
- Tous les contrôles MIDI documentés : CC 7 bits, CC 8 bits (MSB/LSB), NRPN — ~86 paramètres, envoyés **en direct** au synthé.
- Réception des mouvements de potards du synthé (CC / NRPN) et du Program Change (« suivre le patch »).
- **Récupération de la banque directement depuis le synthé** (Program Change + demande de dump pour les 128 patchs ; les dumps de 156 octets sont convertis d’après une banque de référence déjà importée).
- Import / export SysEx (banque complète de Novation Components, patch seul), liste des 128 patchs avec recherche.
- Édition du nom (16 caractères), annulation des modifications, **Envoyer le patch courant** (tampon d'édition du synthé) et **Enregistrer les patchs modifiés** (écriture en mémoire du synthé, avec sauvegarde automatique dans `backups/` puis vérification par relecture).
- Sauvegarde automatique en JSON lisible (`%APPDATA%/Bass Station 2 Lite Tools/BassStation2Patchs.json` (dossier unique ; les anciens fichiers de `BassStation2Proto` sont migrés au premier lancement)).
- Interface FR / EN.

## Lancer / tester
```
npm install
npm start
npm test -- <banque.syx>   # vérifie le codec : décodage, aller-retour octet pour octet
```
Build Windows : `python3 build_win.py` ou workflow GitHub *Build & release (Windows)*.

## Notes techniques
- Table des paramètres générée par `tools/gen_params.mjs` depuis [BS2-Web](https://github.com/francoisgeorgy/bs2-web) et [BS2-SysEx](https://github.com/francoisgeorgy/BS2-SysEx) (MIT, François Georgy), corrigée d'après les données réelles : le masque publié pour *Osc1 Mod Env PW Mod* (octet 101) est faux (`0x03` et non `0x01`).
- Les octets/bits non documentés d'un dump sont conservés : un patch non modifié est réexporté identique.
- Dump « courant » de 156 octets (observé sur le firmware du synthé) : seul le nom est lu ; le bouton *Exporter le dernier dump brut* permet de le fournir pour analyse.
- Non testé sur le matériel : envoi SysEx vers le tampon d'édition (octets 7 et 8 à 0, comme BS2-Web).

Licence MIT.
