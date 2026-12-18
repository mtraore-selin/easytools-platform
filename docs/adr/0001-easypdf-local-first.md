# ADR 0001 — EasyPDF local-first sur un monolithe modulaire

- Statut : accepté
- Date : 2026-12-18

## Contexte

EasyTools doit fournir gratuitement des outils documentaires sans budget d’hébergement initial. Les fichiers PDF sont confidentiels et peuvent être volumineux ou malformés.

## Décision

- Les opérations compatibles sont exécutées dans le navigateur par défaut.
- Le produit est organisé en monorepo et en modules métier indépendants des moteurs PDF.
- Le futur traitement serveur sera un monolithe modulaire déployé en processus Web, API et Worker.
- PostgreSQL sera la source de vérité, Valkey la file de travail et une API S3 le stockage des artefacts.
- Le profil de déploiement initial ciblera Docker Compose sur Oracle Cloud Always Free ARM64.
- Chaque outil publie ses formats, limites, garanties et mode de confidentialité dans un Tool Manifest partagé.

## Conséquences

- La fusion PDF peut être livrée sans serveur et sans transfert de fichier.
- Les gros documents nécessiteront plus tard un moteur de repli serveur.
- Les moteurs PDF restent remplaçables derrière des interfaces applicatives.
- Les images doivent être compatibles `linux/amd64` et `linux/arm64`.
