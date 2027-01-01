# EasyTools

EasyTools est une plateforme d’outils quotidiens gratuits. EasyPDF fusionne, divise et compresse des PDF directement dans le navigateur, sans téléversement.

## Prérequis

- Node.js 24
- Corepack
- Docker 25+ pour l’image de production

## Développement

```bash
corepack pnpm install
corepack pnpm dev
```

Ouvrir [l’accueil EasyTools](http://localhost:3000), le [catalogue PDF](http://localhost:3000/fr/pdf), le [catalogue image](http://localhost:3000/fr/images) ou le [catalogue EasyConvert](http://localhost:3000/fr/convertir).

- Fusionner : <http://localhost:3000/fr/outils/fusionner-pdf>
- Diviser : <http://localhost:3000/fr/outils/diviser-pdf>
- Compresser : <http://localhost:3000/fr/outils/compresser-pdf>
- Supprimer des pages : <http://localhost:3000/fr/outils/supprimer-pages-pdf>
- Extraire des pages : <http://localhost:3000/fr/outils/extraire-pages-pdf>
- Réorganiser les pages : <http://localhost:3000/fr/outils/reorganiser-pages-pdf>
- Faire pivoter : <http://localhost:3000/fr/outils/pivoter-pages-pdf>
- Ajouter une signature visuelle : <http://localhost:3000/fr/outils/signer-pdf>
- Ajouter un filigrane : <http://localhost:3000/fr/outils/ajouter-filigrane-pdf>
- Numéroter les pages : <http://localhost:3000/fr/outils/numeroter-pages-pdf>
- Extraire les images d’un PDF : <http://localhost:3000/fr/outils/extraire-images-pdf>
- Convertir les pages PDF en images : <http://localhost:3000/fr/outils/pdf-en-images>
- Extraire le texte d’un PDF : <http://localhost:3000/fr/outils/extraire-texte-pdf>
- Comparer deux PDF : <http://localhost:3000/fr/outils/comparer-pdf>
- Caviarder un PDF : <http://localhost:3000/fr/outils/caviarder-pdf>
- Protéger un PDF par mot de passe : <http://localhost:3000/fr/outils/proteger-pdf>
- Rendre un PDF scanné consultable : <http://localhost:3000/fr/outils/ocr-pdf>

La compression standard optimise la structure du PDF et conserve les images telles quelles. Le mode fort réduit aussi le poids des JPEG compatibles, avec une possible perte de netteté. Les deux modes s’exécutent dans le navigateur. Pour un fichier d’archivage, conservez l’original afin de préserver son profil de conformité.

La protection par mot de passe utilise qpdf WebAssembly. [Notices de licence](apps/web/public/licenses/qpdf-wasm-0.1.0.txt)

### EasyImage

- Convertir un JPG en PNG : <http://localhost:3000/fr/outils/jpg-en-png>
- Convertir un PNG en JPG : <http://localhost:3000/fr/outils/png-en-jpg>
- Convertir un HEIC en JPG : <http://localhost:3000/fr/outils/heic-en-jpg>
- Convertir un WebP en PNG : <http://localhost:3000/fr/outils/webp-en-png>
- Convertir un SVG en PNG : <http://localhost:3000/fr/outils/svg-en-png>
- Convertir des images en PDF : <http://localhost:3000/fr/outils/images-en-pdf>
- Compresser une image : <http://localhost:3000/fr/outils/compresser-image>
- Compresser des images par lot : <http://localhost:3000/fr/outils/compresser-images>
- Redimensionner une image : <http://localhost:3000/fr/outils/redimensionner-image>
- Redimensionner des images par lot : <http://localhost:3000/fr/outils/redimensionner-images>
- Recadrer une image : <http://localhost:3000/fr/outils/recadrer-image>
- Supprimer l’arrière-plan : <http://localhost:3000/fr/outils/supprimer-arriere-plan>
- Améliorer une image : <http://localhost:3000/fr/outils/ameliorer-image>
- Convertir une image en noir et blanc : <http://localhost:3000/fr/outils/image-noir-et-blanc>
- Pivoter ou retourner une image : <http://localhost:3000/fr/outils/pivoter-image>
- Ajouter un filigrane à une image : <http://localhost:3000/fr/outils/ajouter-filigrane-image>
- Comparer deux images : <http://localhost:3000/fr/outils/comparer-images>
- Ajuster les couleurs d’une image : <http://localhost:3000/fr/outils/ajuster-couleurs-image>
- Assembler deux images : <http://localhost:3000/fr/outils/assembler-images>
- Ajouter une bordure à une image : <http://localhost:3000/fr/outils/ajouter-bordure-image>
- Supprimer les métadonnées d’une image : <http://localhost:3000/fr/outils/supprimer-metadonnees-image>
- Reconnaître le texte d’une image : <http://localhost:3000/fr/outils/ocr-image>
- Convertir un JPG ou PNG en WebP : <http://localhost:3000/fr/outils/image-en-webp>

La conversion HEIC utilise libheif-js dans un worker local. [Notices de licence](apps/web/public/licenses/libheif-js-1.23.7.txt)

Les exports de pages PDF en ZIP utilisent fflate. [Licence MIT](apps/web/public/licenses/fflate-0.8.4.txt)

Le détourage utilise le [modèle U²-NetP distribué par rembg](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) avec ONNX Runtime Web 1.31.1. Le modèle et le moteur sont servis par l’application au premier détourage. [Licence U²-Net](apps/web/public/licenses/u2netp.txt) · [Licence ONNX Runtime](apps/web/public/licenses/onnxruntime-web.txt) · [Notices tierces](apps/web/public/licenses/onnxruntime-third-party.txt)

### EasyConvert

- EPUB en PDF : <http://localhost:3000/fr/outils/epub-en-pdf>. Le navigateur prépare une mise en page A4 simplifiée, puis permet de l’enregistrer en PDF depuis la fenêtre d’impression.
- EPUB en Word : <http://localhost:3000/fr/outils/epub-en-word>. Téléchargez les chapitres, les titres et les illustrations compatibles dans un DOCX modifiable. La mise en page est adaptée à Word.
- EPUB en PowerPoint : <http://localhost:3000/fr/outils/epub-en-powerpoint>. Parcourez les diapositives 16:9 et téléchargez un PPTX au texte modifiable généré localement avec [PptxGenJS](apps/web/public/licenses/pptxgenjs-4.0.1.txt).
- PDF en Word : <http://localhost:3000/fr/outils/pdf-en-word>. Le mode par défaut reconstruit du texte modifiable avec ses principaux styles. Les tableaux et les formules complexes peuvent différer. Le mode Pages en images conserve le rendu visuel.
- PDF en Excel : <http://localhost:3000/fr/outils/pdf-en-excel>. Vérifiez les tableaux à colonnes régulières dans un aperçu, puis téléchargez un classeur XLSX qui contient une feuille par tableau détecté.
- PDF en EPUB : <http://localhost:3000/fr/outils/pdf-en-epub>. Conservez l’apparence des pages et leur texte sélectionnable dans un EPUB à mise en page fixe, ou choisissez le texte adaptable. L’aperçu et le sommaire reprennent les numéros des pages d’origine.
- PDF en PowerPoint : <http://localhost:3000/fr/outils/pdf-en-powerpoint>. Exportez une diapositive 16:9 par page, avec des zones de texte modifiables ou avec le rendu de la page en image.
- Word en PDF : <http://localhost:3000/fr/outils/word-en-pdf>. Prévisualisez un DOCX puis enregistrez-le en PDF depuis la fenêtre d’impression. Le rendu se fait dans le navigateur avec [docx-preview](apps/web/public/licenses/docx-preview-0.4.1.txt) et [JSZip](apps/web/public/licenses/jszip-3.10.2.txt).
- Excel en PDF : <http://localhost:3000/fr/outils/excel-en-pdf>. Sélectionnez les feuilles XLSX à imprimer et vérifiez les cellules dans l’aperçu. Chaque feuille sélectionnée commence sur une nouvelle page. Les formules utilisent les résultats enregistrés.
- PowerPoint en PDF : <http://localhost:3000/fr/outils/powerpoint-en-pdf>. Parcourez les diapositives visibles et enregistrez leur rendu statique en PDF, avec une diapositive par page et aux proportions du PPTX. Le rendu local utilise [PPTXjs](apps/web/public/licenses/pptxjs-2.0.0.txt).
- Markdown en PDF : <http://localhost:3000/fr/outils/markdown-en-pdf>. Importez un fichier UTF-8 ou collez du Markdown, prévisualisez les titres, tableaux et blocs de code, puis enregistrez le PDF depuis la fenêtre d’impression. Le rendu local utilise [markdown-it](apps/web/public/licenses/markdown-it-15.2.2.txt).
- Markdown en Word : <http://localhost:3000/fr/outils/markdown-en-word>. Importez ou collez du Markdown, vérifiez l’aperçu et téléchargez un DOCX dont le texte et les tableaux sont modifiables. Les images référencées sont remplacées par leur texte alternatif.
- HTML en PDF : <http://localhost:3000/fr/outils/html-en-pdf>. Importez un fichier UTF-8 ou collez du HTML. Le rendu local utilise les styles intégrés et les images encodées dans le document. Enregistrez le PDF depuis la fenêtre d’impression.
- TXT en PDF : <http://localhost:3000/fr/outils/txt-en-pdf>. Importez un fichier texte UTF-8 ou collez du texte brut, vérifiez l’aperçu et enregistrez un PDF A4 au texte sélectionnable depuis la fenêtre d’impression.
- CSV en Excel : <http://localhost:3000/fr/outils/csv-en-excel>. Vérifiez le séparateur et l’aperçu des colonnes, puis téléchargez un classeur XLSX. Le parseur local [Papa Parse](apps/web/public/licenses/papaparse-5.7.2.txt) prend en charge les cellules entre guillemets, y compris les retours à la ligne.

### Conversions supplémentaires

- [EasyAudio](http://localhost:3000/fr/audio) propose MP4 → MP3, MOV/AVI/WebM → MP4, WAV → MP3, l’extraction audio en MP3 et vidéo → GIF. Les fichiers d’entrée sont limités à 50 Mo. Les GIF utilisent les 15 premières secondes.
- [Texte en audio](http://localhost:3000/fr/outils/texte-en-audio) génère un WAV en français ou en anglais, jusqu’à 5 000 caractères.
- [LaTeX en PDF](http://localhost:3000/fr/outils/latex-en-pdf) compile un fichier .tex autonome avec PDFLaTeX et les paquets de TeX Live Basic.
- [Excel en CSV](http://localhost:3000/fr/outils/excel-en-csv) exporte une feuille visible par fichier, avec un séparateur virgule ou point-virgule et les valeurs enregistrées des formules.
- [Word en Markdown](http://localhost:3000/fr/outils/word-en-markdown) exporte le texte et la structure d’un DOCX. Le résultat peut être retouché avant le téléchargement.
- [EasyDev](http://localhost:3000/fr/developpeurs) propose XML ↔ JSON, YAML ↔ JSON, Base64, l’inspection de JWT et le chiffrement local de texte ou de fichiers jusqu’à 10 Mo.

Le format binaire `.easycrypt` commence par `ETC1` (AES‑256‑GCM, version 1), un octet de mode (0 pour une phrase UTF‑8 avec PBKDF2‑HMAC‑SHA‑256 à 600 000 itérations, 1 pour une clé de 32 octets), 16 octets de sel puis 12 octets d’IV. Cet en-tête est authentifié comme données associées. Il précède le contenu chiffré et son tag de 16 octets. Le contenu avant chiffrement commence par la longueur du nom de fichier sur deux octets en ordre réseau (zéro pour du texte), le nom UTF‑8, puis les données. Le secret reste en mémoire pendant l’utilisation de l’outil et doit être conservé séparément du fichier.

Les fichiers et le texte sont traités dans le navigateur. Au premier lancement de `dev` ou `build`, les fichiers épinglés de TeX Live Basic et les modèles vocaux Piper sont téléchargés et vérifiés. Les moteurs sont servis par l’application et chargés à la demande. [Sources FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) · [Sources TeXlyre BusyTeX](https://github.com/TeXlyre/texlyre-busytex-build)

La synthèse vocale utilise Piper avec ONNX Runtime. Le navigateur charge uniquement le modèle de la langue choisie (environ 63 Mo), ainsi que le phonémiseur. [Phonémiseur Piper WASM et sources de compilation](https://github.com/diffusionstudio/piper-wasm) · [Voix française SIWIS](https://huggingface.co/rhasspy/piper-voices/blob/8d2c956a41f53fda9e69322732b123196795ab29/fr/fr_FR/siwis/medium/MODEL_CARD) · [Voix anglaise LJSpeech](https://huggingface.co/rhasspy/piper-voices/blob/8d2c956a41f53fda9e69322732b123196795ab29/en/en_US/ljspeech/medium/MODEL_CARD) · [Licence eSpeak NG](apps/web/public/licenses/espeak-ng-1.0.2.txt)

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
