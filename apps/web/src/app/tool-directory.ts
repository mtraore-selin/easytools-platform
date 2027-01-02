import {
  adjustImageColorsTool, assembleImagesTool, base64Tool, borderImageTool, businessCardTool, contractTool, currencyTool, unitTool, calculatorTool, vatTool, compareImagesTool, comparePdfTool, compressImageBatchTool, compressImageTool,
  compressPdfTool, cropImageTool, csvToExcelTool, enhanceImageTool, epubToPdfTool, epubToPowerPointTool, epubToWordTool, excelToCsvTool, excelToPdfTool,
  extractPdfImagesTool, extractPdfTextTool, extractPdfTool,
  grayscaleImageTool, heicToJpgTool, htmlToPdfTool, imagesToPdfTool, imageToWebpTool, jpgToPngTool, latexToPdfTool, markdownToPdfTool, markdownToWordTool, mediaTools, mergePdfTool, numberPdfTool, ocrImageTool, ocrPdfTool,
  jsonFormatTool, jwtDecoderTool, localEncryptionTool, orientImageTool, pdfToEpubTool, pdfToExcelTool, pdfToImagesTool, pdfToPowerPointTool, pdfToWordTool,
  pngToJpgTool, powerpointToPdfTool, protectPdfTool, qrCodeTool, qrReaderTool,
  redactPdfTool, removeImageBackgroundTool, removeImageMetadataTool, removePdfTool, reorderPdfTool, resizeImageBatchTool,
  resizeImageTool, rotatePdfTool, signPdfTool,
  splitPdfTool, svgToPngTool, textToAudioTool, tools, txtToPdfTool,
  watermarkImageTool, watermarkPdfTool, webpToPngTool, wordToMarkdownTool, wordToPdfTool, xmlJsonTool, yamlJsonTool, type ToolManifestEntry,
} from "@easytools/tool-manifest";

type Category = ToolManifestEntry["category"];

interface ToolLink {
  readonly tool: ToolManifestEntry;
  readonly label: string;
  readonly shortcut?: string;
}

interface ToolModule {
  readonly name: string;
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly home: { readonly description: string; readonly cta: string; readonly featured: readonly string[] };
  readonly groups: readonly { readonly title: string; readonly items: readonly ToolLink[] }[];
}

export const toolModules: Record<Category, ToolModule> = {
  pdf: {
    name: "EasyPDF",
    path: "/fr/pdf",
    title: "Outils PDF",
    description: "Fusionnez, modifiez, signez et compressez vos documents PDF.",
    home: { description: "Fusionnez, signez et compressez vos PDF.", cta: "Voir les outils PDF", featured: ["merge-pdf", "sign-pdf", "compress-pdf"] },
    groups: [
      { title: "Organiser les pages", items: [
        { tool: mergePdfTool, label: "Fusionner des PDF", shortcut: "Fusionner" },
        { tool: splitPdfTool, label: "Diviser un PDF" },
        { tool: extractPdfTool, label: "Extraire des pages" },
        { tool: removePdfTool, label: "Supprimer des pages" },
        { tool: reorderPdfTool, label: "Réorganiser les pages" },
        { tool: rotatePdfTool, label: "Faire pivoter les pages" },
      ] },
      { title: "Annoter et signer", items: [
        { tool: signPdfTool, label: "Signer un PDF", shortcut: "Signer" },
        { tool: watermarkPdfTool, label: "Ajouter un filigrane" },
        { tool: numberPdfTool, label: "Numéroter les pages" },
      ] },
      { title: "Optimiser et sécuriser", items: [
        { tool: compressPdfTool, label: "Compresser un PDF", shortcut: "Compresser" },
        { tool: protectPdfTool, label: "Protéger par mot de passe" },
        { tool: redactPdfTool, label: "Caviarder un PDF" },
        { tool: comparePdfTool, label: "Comparer deux PDF" },
      ] },
      { title: "Récupérer le contenu", items: [
        { tool: pdfToImagesTool, label: "Convertir les pages PDF en images" },
        { tool: extractPdfImagesTool, label: "Extraire les images d’un PDF" },
        { tool: extractPdfTextTool, label: "Extraire le texte d’un PDF" },
        { tool: ocrPdfTool, label: "Reconnaître le texte d’un scan" },
      ] },
    ],
  },
  image: {
    name: "EasyImage",
    path: "/fr/images",
    title: "Outils image",
    description: "Retouchez ou convertissez vos images directement dans votre navigateur.",
    home: { description: "Retouchez et convertissez vos images.", cta: "Voir les outils image", featured: ["compress-image", "crop-image", "heic-to-jpg"] },
    groups: [
      { title: "Ajuster une image", items: [
        { tool: compressImageTool, label: "Compresser une image" },
        { tool: compressImageBatchTool, label: "Compresser des images par lot" },
        { tool: resizeImageTool, label: "Redimensionner une image" },
        { tool: resizeImageBatchTool, label: "Redimensionner des images par lot" },
        { tool: cropImageTool, label: "Recadrer une image" },
        { tool: removeImageBackgroundTool, label: "Supprimer l’arrière-plan d’une image" },
        { tool: enhanceImageTool, label: "Améliorer une image" },
        { tool: adjustImageColorsTool, label: "Ajuster les couleurs d’une image" },
        { tool: grayscaleImageTool, label: "Convertir une image en noir et blanc" },
        { tool: orientImageTool, label: "Pivoter ou retourner une image" },
        { tool: watermarkImageTool, label: "Ajouter un filigrane à une image" },
        { tool: compareImagesTool, label: "Comparer deux images" },
        { tool: assembleImagesTool, label: "Assembler deux images" },
        { tool: borderImageTool, label: "Ajouter une bordure à une image" },
        { tool: removeImageMetadataTool, label: "Supprimer les métadonnées d’une image" },
      ] },
      { title: "Convertir une image", items: [
        { tool: jpgToPngTool, label: "Convertir un JPG en PNG", shortcut: "JPG en PNG" },
        { tool: pngToJpgTool, label: "Convertir un PNG en JPG", shortcut: "PNG en JPG" },
        { tool: heicToJpgTool, label: "Convertir un HEIC en JPG", shortcut: "HEIC en JPG" },
        { tool: webpToPngTool, label: "Convertir un WebP en PNG" },
        { tool: imageToWebpTool, label: "Convertir un JPG ou PNG en WebP" },
        { tool: svgToPngTool, label: "Convertir un SVG en PNG" },
        { tool: imagesToPdfTool, label: "Convertir des images en PDF" },
        { tool: ocrImageTool, label: "Reconnaître le texte d’une image" },
      ] },
    ],
  },
  convert: {
    name: "EasyConvert",
    path: "/fr/convertir",
    title: "Convertir des documents",
    description: "Transformez vos documents dans le format dont vous avez besoin.",
    home: { description: "Convertissez vos livres numériques et documents.", cta: "Voir les convertisseurs", featured: ["epub-to-pdf", "pdf-to-word", "word-to-pdf"] },
    groups: [
      { title: "Livres numériques", items: [
        { tool: epubToPdfTool, label: "Convertir un EPUB en PDF" },
        { tool: epubToWordTool, label: "Convertir un EPUB en Word" },
        { tool: epubToPowerPointTool, label: "Convertir un EPUB en PowerPoint" },
        { tool: pdfToEpubTool, label: "Convertir un PDF en EPUB" },
      ] },
      { title: "Documents bureautiques", items: [
        { tool: pdfToWordTool, label: "Convertir un PDF en Word" },
        { tool: pdfToExcelTool, label: "Convertir un PDF en Excel" },
        { tool: pdfToPowerPointTool, label: "Convertir un PDF en PowerPoint" },
        { tool: wordToPdfTool, label: "Convertir un Word en PDF" },
        { tool: excelToPdfTool, label: "Convertir un Excel en PDF" },
        { tool: powerpointToPdfTool, label: "Convertir un PowerPoint en PDF" },
        { tool: markdownToPdfTool, label: "Convertir un Markdown en PDF" },
        { tool: markdownToWordTool, label: "Convertir un Markdown en Word" },
        { tool: htmlToPdfTool, label: "Convertir un HTML en PDF" },
        { tool: txtToPdfTool, label: "Convertir un TXT en PDF" },
        { tool: csvToExcelTool, label: "Convertir un CSV en Excel" },
        { tool: excelToCsvTool, label: "Convertir un Excel en CSV" },
        { tool: wordToMarkdownTool, label: "Convertir un Word en Markdown" },
      ] },
    ],
  },
  audio: {
    name: "EasyAudio",
    path: "/fr/audio",
    title: "Audio et vidéo",
    description: "Convertissez vos fichiers audio et vidéo directement dans votre navigateur.",
    home: { description: "Changez de format ou récupérez la piste audio.", cta: "Voir les outils audio et vidéo", featured: ["mp4-en-mp3", "mov-en-mp4", "video-en-gif"] },
    groups: [
      { title: "Convertir en MP3", items: mediaTools.filter(({ output }) => output === "mp3").map((tool) => ({ tool, label: tool.label })) },
      { title: "Convertir une vidéo", items: mediaTools.filter(({ output }) => output !== "mp3").map((tool) => ({ tool, label: tool.label })) },
      { title: "Synthèse vocale", items: [{ tool: textToAudioTool, label: "Convertir du texte en audio" }] },
    ],
  },
  student: {
    name: "EasyStudent",
    path: "/fr/etudes",
    title: "Outils pour les études",
    description: "Effectuez des calculs scientifiques, convertissez des unités et préparez vos documents de cours.",
    home: { description: "Calculez, convertissez des unités et compilez vos documents LaTeX.", cta: "Voir les outils pour les études", featured: ["latex-to-pdf", "unit-converter", "scientific-calculator"] },
    groups: [{ title: "Calculs et mesures", items: [
      { tool: calculatorTool, label: "Calculatrice scientifique" },
      { tool: unitTool, label: "Convertir des unités" },
    ] },
    { title: "Documents de cours", items: [{ tool: latexToPdfTool, label: "Convertir un LaTeX en PDF" }] }],
  },
  dev: {
    name: "EasyDev",
    path: "/fr/developpeurs",
    title: "Outils pour développeurs",
    description: "Convertissez vos données structurées directement dans votre navigateur.",
    home: { description: "Convertissez vos données, inspectez vos JWT et chiffrez vos fichiers.", cta: "Voir les outils développeurs", featured: ["json-format", "jwt-decoder", "local-encryption"] },
    groups: [{ title: "Formats de données", items: [
      { tool: jsonFormatTool, label: "Formater et valider un JSON" },
      { tool: xmlJsonTool, label: "Convertir XML ↔ JSON" },
      { tool: yamlJsonTool, label: "Convertir YAML ↔ JSON" },
      { tool: base64Tool, label: "Encoder ou décoder du Base64" },
      { tool: jwtDecoderTool, label: "Décoder un jeton JWT" },
    ] }, { title: "Protection des données", items: [
      { tool: localEncryptionTool, label: "Chiffrer et déchiffrer des données" },
    ] }],
  },
  business: {
    name: "EasyBusiness",
    path: "/fr/entreprises",
    title: "Outils professionnels",
    description: "Calculez la TVA, convertissez des devises et créez vos QR codes, vos cartes de visite et vos contrats.",
    home: { description: "Convertissez des devises et préparez vos contrats, cartes de visite et QR codes.", cta: "Voir les outils professionnels", featured: ["qr-code", "business-card", "contract"] },
    groups: [{ title: "QR codes", items: [
      { tool: qrCodeTool, label: "Créer un QR code" },
      { tool: qrReaderTool, label: "Lire un QR code" },
    ] }, { title: "Cartes de visite", items: [{ tool: businessCardTool, label: "Créer une carte de visite" }] },
    { title: "Contrats", items: [{ tool: contractTool, label: "Générer un contrat" }] },
    { title: "Calculs", items: [
      { tool: currencyTool, label: "Convertir des devises" },
      { tool: vatTool, label: "Calculer la TVA" },
    ] }],
  },
};

export function getModuleCategory(pathname: string): Category | undefined {
  const category = (Object.keys(toolModules) as Category[]).find((key) => toolModules[key].path === pathname);
  if (category) return category;
  return tools.find((tool) => tool.path === pathname)?.category;
}

export function getToolShortcuts(toolModule: ToolModule) {
  return toolModule.groups.flatMap(({ items }) => items.filter(({ shortcut }) => shortcut));
}
