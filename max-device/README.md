# BassStation2_LiteControler (Max for Live)

Device Max for Live qui accompagne l'éditeur : contrôle du Bass Station 2 depuis Live (CC / NRPN, envoi et réception).

**v5**
- Décodeur MIDI (CC, NRPN, CC 8 bits) et envoi vers le synthé.
- Affichage du nom du patch en cours (`N NomDuPatch`, numérotation 0-127) sur Program Change.
- Initialisation des potards depuis l'export `.syx` de la banque : à chaque Program Change, les 72 contrôles reçoivent les valeurs du patch (via `set`, sans renvoi MIDI au synthé).

Les noms et les valeurs sont embarqués dans le device (tables `coll bs2_presets` / `bs2_values`) à partir d'une banque exportée avec Novation Components. Après une modification de la banque, le device doit être régénéré.

Nommage : `NomDuSynthé_LiteControler_version.amxd`.
