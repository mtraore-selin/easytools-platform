import {
  adjustImageColorsTool, assembleImagesTool, borderImageTool, compareImagesTool, comparePdfTool, compressImageBatchTool, compressImageTool,
  compressPdfTool, cropImageTool, enhanceImageTool,
  extractPdfImagesTool, extractPdfTextTool, extractPdfTool,
  grayscaleImageTool, heicToJpgTool, imagesToPdfTool, imageToWebpTool, jpgToPngTool, mergePdfTool, numberPdfTool, ocrImageTool, ocrPdfTool,
  orientImageTool, pdfToImagesTool,
  pngToJpgTool, protectPdfTool,
  redactPdfTool, removeImageBackgroundTool, removeImageMetadataTool, removePdfTool, reorderPdfTool, resizeImageBatchTool,
  resizeImageTool, rotatePdfTool, signPdfTool,
  splitPdfTool, svgToPngTool, tools,
  watermarkImageTool, watermarkPdfTool, webpToPngTool, type ToolManifestEntry,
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
  readonly groups: readonly { readonly title: string; readonly items: readonly ToolLink[] }[];
}

export const toolModules: Record<Category, ToolModule> = {
  pdf: {
    name: "EasyPDF",
    path: "/fr/pdf",
    title: "Outils PDF",
    description: "Fusionnez, modifiez, signez et compressez vos documents PDF.",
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
};

export function getModuleCategory(pathname: string): Category | undefined {
  if (pathname === toolModules.pdf.path) return "pdf";
  if (pathname === toolModules.image.path) return "image";
  return tools.find((tool) => tool.path === pathname)?.category;
}

export function getToolShortcuts(toolModule: ToolModule) {
  return toolModule.groups.flatMap(({ items }) => items.filter(({ shortcut }) => shortcut));
}
