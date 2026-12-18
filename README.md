# EasyTools

EasyTools est une plateforme d’outils quotidiens gratuits. EasyPDF fusionne et divise des PDF directement dans le navigateur : aucun fichier n’est téléversé.

## Prérequis

- Node.js 24
- Corepack
- Docker 25+ pour l’image de production

## Développement

```bash
corepack pnpm install
corepack pnpm dev
```

Ouvrir l’un des outils :

- Fusionner : <http://localhost:3000/fr/outils/fusionner-pdf>
- Diviser : <http://localhost:3000/fr/outils/diviser-pdf>

## Vérification

```bash
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test:coverage
corepack pnpm build
corepack pnpm test:e2e
```

## Conteneur

```bash
docker compose up --build
```

Le healthcheck est exposé sur `/api/health`. L’image utilise le build standalone de Next.js et fonctionne sur AMD64 et ARM64.

## Structure

- `apps/web` : application Next.js et fonctionnalités EasyPDF.
- `packages/tool-manifest` : catalogue partagé des outils et de leurs contraintes.
- `docs/adr` : décisions d’architecture.
- `gan-harness` : spécification et critères d’évaluation de la tranche active.
