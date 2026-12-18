# EasyPDF — Tranches 1 et 2

## Objectif

Permettre à une personne de fusionner plusieurs PDF ou de couper un PDF en deux parties contiguës, entièrement dans son navigateur, puis de télécharger des PDF lisibles.

## Exigences verrouillées

- Route française : `/fr/outils/fusionner-pdf`.
- Route de division : `/fr/outils/diviser-pdf`.
- Aucun contenu de fichier ne quitte le navigateur.
- Limites : 25 Mo par fichier, 100 Mo cumulés, 200 pages.
- La division accepte un PDF de 2 à 200 pages et produit exactement deux parties.
- Le point de coupure est un entier compris entre 1 et l’avant-dernière page.
- PDF chiffrés, endommagés ou sans signature PDF refusés sans crash.
- Réordonnancement à la souris et au clavier.
- Interface responsive, utilisable au clavier et compatible lecteur d’écran.
- Moteur PDF caché derrière le contrat `PdfMergeEngine`.
- Moteur de division caché derrière le contrat `PdfSplitEngine` et exécuté dans un Web Worker annulable.
- Image Docker compatible AMD64 et ARM64.

## Hors périmètre

- Comptes utilisateurs et historique.
- API ou traitement serveur.
- OCR, compression, signature et conversion Office.
