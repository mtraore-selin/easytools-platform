# EasyPDF — Tranche 1

## Objectif

Permettre à une personne de fusionner au moins deux PDF dans l’ordre choisi, entièrement dans son navigateur, puis de télécharger un PDF lisible.

## Exigences verrouillées

- Route française : `/fr/outils/fusionner-pdf`.
- Aucun contenu de fichier ne quitte le navigateur.
- Limites : 25 Mo par fichier, 100 Mo cumulés, 200 pages.
- PDF chiffrés, endommagés ou sans signature PDF refusés sans crash.
- Réordonnancement à la souris et au clavier.
- Interface responsive, utilisable au clavier et compatible lecteur d’écran.
- Moteur PDF caché derrière le contrat `PdfMergeEngine`.
- Image Docker compatible AMD64 et ARM64.

## Hors périmètre

- Comptes utilisateurs et historique.
- API ou traitement serveur.
- OCR, compression, signature et conversion Office.
