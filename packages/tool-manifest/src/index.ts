import { mediaTools } from "./media-tools";

export { mediaTools, type MediaTool } from "./media-tools";

export type ToolExecutionMode = "local" | "server" | "hybrid";

interface ToolManifestBase {
  readonly id: string;
  readonly path: string;
  readonly executionMode: ToolExecutionMode;
  readonly acceptedMimeTypes: readonly string[];
  readonly limits: {
    readonly maxFiles: number;
    readonly maxFileBytes: number;
    readonly maxTotalBytes: number;
  };
  readonly privacy: {
    readonly uploadsFiles: boolean;
    readonly messageKey: string;
  };
}

export type ToolManifestEntry = ToolManifestBase & (
  | { readonly category: "pdf"; readonly limits: ToolManifestBase["limits"] & { readonly maxPages: number } }
  | { readonly category: "image"; readonly limits: ToolManifestBase["limits"] & { readonly maxPixels: number } }
  | { readonly category: "convert"; readonly limits: ToolManifestBase["limits"] & { readonly maxPages?: number } }
  | { readonly category: "audio" }
  | { readonly category: "student" }
  | { readonly category: "dev" }
  | { readonly category: "business" }
);

export const mergePdfTool = {
  id: "merge-pdf",
  category: "pdf",
  path: "/fr/outils/fusionner-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 50,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 100 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.mergePdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const splitPdfTool = {
  id: "split-pdf",
  category: "pdf",
  path: "/fr/outils/diviser-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.splitPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const compressPdfTool = {
  id: "compress-pdf",
  category: "pdf",
  path: "/fr/outils/compresser-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.compressPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const removePdfTool = {
  id: "remove-pdf-pages",
  category: "pdf",
  path: "/fr/outils/supprimer-pages-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.removePdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const extractPdfTool = {
  id: "extract-pdf-pages",
  category: "pdf",
  path: "/fr/outils/extraire-pages-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.extractPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const reorderPdfTool = {
  id: "reorder-pdf-pages",
  category: "pdf",
  path: "/fr/outils/reorganiser-pages-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.reorderPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const rotatePdfTool = {
  id: "rotate-pdf-pages",
  category: "pdf",
  path: "/fr/outils/pivoter-pages-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.rotatePdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const signPdfTool = {
  id: "sign-pdf",
  category: "pdf",
  path: "/fr/outils/signer-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.signPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const watermarkPdfTool = {
  id: "watermark-pdf",
  category: "pdf",
  path: "/fr/outils/ajouter-filigrane-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.watermarkPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const numberPdfTool = {
  id: "number-pdf-pages",
  category: "pdf",
  path: "/fr/outils/numeroter-pages-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.numberPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const extractPdfImagesTool = {
  id: "extract-pdf-images",
  category: "pdf",
  path: "/fr/outils/extraire-images-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.extractPdfImages.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const extractPdfTextTool = {
  id: "extract-pdf-text",
  category: "pdf",
  path: "/fr/outils/extraire-texte-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.extractPdfText.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const comparePdfTool = {
  id: "compare-pdf",
  category: "pdf",
  path: "/fr/outils/comparer-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: { ...removePdfTool.limits, maxFiles: 2, maxTotalBytes: 50 * 1024 * 1024 },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.comparePdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const redactPdfTool = {
  id: "redact-pdf",
  category: "pdf",
  path: "/fr/outils/caviarder-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.redactPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const protectPdfTool = {
  id: "protect-pdf",
  category: "pdf",
  path: "/fr/outils/proteger-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.protectPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const ocrPdfTool = {
  id: "ocr-pdf",
  category: "pdf",
  path: "/fr/outils/ocr-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.ocrPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const jpgToPngTool = {
  id: "jpg-to-png",
  category: "image",
  path: "/fr/outils/jpg-en-png",
  executionMode: "local",
  acceptedMimeTypes: ["image/jpeg"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPixels: 16_000_000,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.jpgToPng.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const pngToJpgTool = {
  id: "png-to-jpg",
  category: "image",
  path: "/fr/outils/png-en-jpg",
  executionMode: "local",
  acceptedMimeTypes: ["image/png"],
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.pngToJpg.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const heicToJpgTool = {
  id: "heic-to-jpg",
  category: "image",
  path: "/fr/outils/heic-en-jpg",
  executionMode: "local",
  acceptedMimeTypes: ["image/heic", "image/heif"],
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.heicToJpg.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const webpToPngTool = {
  id: "webp-to-png",
  category: "image",
  path: "/fr/outils/webp-en-png",
  executionMode: "local",
  acceptedMimeTypes: ["image/webp"],
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.webpToPng.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const svgToPngTool = {
  id: "svg-to-png",
  category: "image",
  path: "/fr/outils/svg-en-png",
  executionMode: "local",
  acceptedMimeTypes: ["image/svg+xml"],
  limits: { ...jpgToPngTool.limits, maxFileBytes: 2 * 1024 * 1024, maxTotalBytes: 2 * 1024 * 1024 },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.svgToPng.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const imagesToPdfTool = {
  id: "images-to-pdf",
  category: "image",
  path: "/fr/outils/images-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  limits: { ...jpgToPngTool.limits, maxFiles: 20, maxTotalBytes: 50 * 1024 * 1024 },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.imagesToPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const pdfToImagesTool = {
  id: "pdf-to-images",
  category: "pdf",
  path: "/fr/outils/pdf-en-images",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: removePdfTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.pdfToImages.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const compressImageTool = {
  id: "compress-image",
  category: "image",
  path: "/fr/outils/compresser-image",
  executionMode: "local",
  acceptedMimeTypes: imagesToPdfTool.acceptedMimeTypes,
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.compressImage.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const resizeImageTool = {
  id: "resize-image",
  category: "image",
  path: "/fr/outils/redimensionner-image",
  executionMode: "local",
  acceptedMimeTypes: compressImageTool.acceptedMimeTypes,
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.resizeImage.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const removeImageBackgroundTool = {
  id: "remove-image-background",
  category: "image",
  path: "/fr/outils/supprimer-arriere-plan",
  executionMode: "local",
  acceptedMimeTypes: compressImageTool.acceptedMimeTypes,
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.removeImageBackground.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const enhanceImageTool = {
  id: "enhance-image",
  category: "image",
  path: "/fr/outils/ameliorer-image",
  executionMode: "local",
  acceptedMimeTypes: compressImageTool.acceptedMimeTypes,
  limits: jpgToPngTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.enhanceImage.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const grayscaleImageTool = {
  id: "grayscale-image",
  category: "image",
  path: "/fr/outils/image-noir-et-blanc",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.grayscaleImage.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const cropImageTool = {
  id: "crop-image",
  category: "image",
  path: "/fr/outils/recadrer-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.cropImage.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const orientImageTool = {
  id: "orient-image",
  category: "image",
  path: "/fr/outils/pivoter-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.orientImage.privacy.local" },
} as const satisfies ToolManifestEntry;

export const imageToWebpTool = {
  id: "image-to-webp",
  category: "image",
  path: "/fr/outils/image-en-webp",
  executionMode: "local",
  acceptedMimeTypes: ["image/jpeg", "image/png"],
  limits: jpgToPngTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.imageToWebp.privacy.local" },
} as const satisfies ToolManifestEntry;

export const watermarkImageTool = {
  id: "watermark-image",
  category: "image",
  path: "/fr/outils/ajouter-filigrane-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.watermarkImage.privacy.local" },
} as const satisfies ToolManifestEntry;

export const compareImagesTool = {
  id: "compare-images",
  category: "image",
  path: "/fr/outils/comparer-images",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: { ...enhanceImageTool.limits, maxFiles: 2, maxTotalBytes: 2 * enhanceImageTool.limits.maxFileBytes },
  privacy: { uploadsFiles: false, messageKey: "tools.compareImages.privacy.local" },
} as const satisfies ToolManifestEntry;

export const adjustImageColorsTool = {
  id: "adjust-image-colors",
  category: "image",
  path: "/fr/outils/ajuster-couleurs-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.adjustImageColors.privacy.local" },
} as const satisfies ToolManifestEntry;

export const assembleImagesTool = {
  id: "assemble-images",
  category: "image",
  path: "/fr/outils/assembler-images",
  executionMode: "local",
  acceptedMimeTypes: compareImagesTool.acceptedMimeTypes,
  limits: compareImagesTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.assembleImages.privacy.local" },
} as const satisfies ToolManifestEntry;

export const borderImageTool = {
  id: "border-image",
  category: "image",
  path: "/fr/outils/ajouter-bordure-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.borderImage.privacy.local" },
} as const satisfies ToolManifestEntry;

export const imageBatchLimits = { ...compressImageTool.limits, maxFiles: 20, maxTotalBytes: 50 * 1024 * 1024 } as const;

export const compressImageBatchTool = {
  id: "compress-image-batch",
  category: "image",
  path: "/fr/outils/compresser-images",
  executionMode: "local",
  acceptedMimeTypes: compressImageTool.acceptedMimeTypes,
  limits: imageBatchLimits,
  privacy: { uploadsFiles: false, messageKey: "tools.compressImageBatch.privacy.local" },
} as const satisfies ToolManifestEntry;

export const resizeImageBatchTool = {
  id: "resize-image-batch",
  category: "image",
  path: "/fr/outils/redimensionner-images",
  executionMode: "local",
  acceptedMimeTypes: resizeImageTool.acceptedMimeTypes,
  limits: imageBatchLimits,
  privacy: { uploadsFiles: false, messageKey: "tools.resizeImageBatch.privacy.local" },
} as const satisfies ToolManifestEntry;

export const removeImageMetadataTool = {
  id: "remove-image-metadata",
  category: "image",
  path: "/fr/outils/supprimer-metadonnees-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.removeImageMetadata.privacy.local" },
} as const satisfies ToolManifestEntry;

export const ocrImageTool = {
  id: "ocr-image",
  category: "image",
  path: "/fr/outils/ocr-image",
  executionMode: "local",
  acceptedMimeTypes: enhanceImageTool.acceptedMimeTypes,
  limits: enhanceImageTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.ocrImage.privacy.local" },
} as const satisfies ToolManifestEntry;

export const epubToPdfTool = {
  id: "epub-to-pdf",
  category: "convert",
  path: "/fr/outils/epub-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/epub+zip"],
  limits: { maxFiles: 1, maxFileBytes: 25 * 1024 * 1024, maxTotalBytes: 25 * 1024 * 1024 },
  privacy: { uploadsFiles: false, messageKey: "tools.epubToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const epubToWordTool = {
  id: "epub-to-word",
  category: "convert",
  path: "/fr/outils/epub-en-word",
  executionMode: "local",
  acceptedMimeTypes: epubToPdfTool.acceptedMimeTypes,
  limits: epubToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.epubToWord.privacy.local" },
} as const satisfies ToolManifestEntry;

export const epubToPowerPointTool = {
  id: "epub-to-powerpoint",
  category: "convert",
  path: "/fr/outils/epub-en-powerpoint",
  executionMode: "local",
  acceptedMimeTypes: epubToPdfTool.acceptedMimeTypes,
  limits: epubToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.epubToPowerPoint.privacy.local" },
} as const satisfies ToolManifestEntry;

export const pdfToEpubTool = {
  id: "pdf-to-epub",
  category: "convert",
  path: "/fr/outils/pdf-en-epub",
  executionMode: "local",
  acceptedMimeTypes: extractPdfTextTool.acceptedMimeTypes,
  limits: extractPdfTextTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.pdfToEpub.privacy.local" },
} as const satisfies ToolManifestEntry;

export const pdfToExcelTool = {
  id: "pdf-to-excel",
  category: "convert",
  path: "/fr/outils/pdf-en-excel",
  executionMode: "local",
  acceptedMimeTypes: extractPdfTextTool.acceptedMimeTypes,
  limits: extractPdfTextTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.pdfToExcel.privacy.local" },
} as const satisfies ToolManifestEntry;

export const pdfToPowerPointTool = {
  id: "pdf-to-powerpoint",
  category: "convert",
  path: "/fr/outils/pdf-en-powerpoint",
  executionMode: "local",
  acceptedMimeTypes: extractPdfTextTool.acceptedMimeTypes,
  limits: extractPdfTextTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.pdfToPowerPoint.privacy.local" },
} as const satisfies ToolManifestEntry;

export const pdfToWordTool = {
  id: "pdf-to-word",
  category: "convert",
  path: "/fr/outils/pdf-en-word",
  executionMode: "local",
  acceptedMimeTypes: extractPdfTextTool.acceptedMimeTypes,
  limits: extractPdfTextTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.pdfToWord.privacy.local" },
} as const satisfies ToolManifestEntry;

export const excelToPdfTool = {
  id: "excel-to-pdf",
  category: "convert",
  path: "/fr/outils/excel-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  limits: epubToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.excelToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const powerpointToPdfTool = {
  id: "powerpoint-to-pdf",
  category: "convert",
  path: "/fr/outils/powerpoint-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  limits: { ...epubToPdfTool.limits, maxPages: 200 },
  privacy: { uploadsFiles: false, messageKey: "tools.powerpointToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const wordToPdfTool = {
  id: "word-to-pdf",
  category: "convert",
  path: "/fr/outils/word-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  limits: epubToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.wordToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

const maxMarkdownBytes = 512 * 1024;
export const markdownToPdfTool = {
  id: "markdown-to-pdf",
  category: "convert",
  path: "/fr/outils/markdown-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["text/markdown", "text/plain"],
  limits: { maxFiles: 1, maxFileBytes: maxMarkdownBytes, maxTotalBytes: maxMarkdownBytes },
  privacy: { uploadsFiles: false, messageKey: "tools.markdownToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const markdownToWordTool = {
  id: "markdown-to-word",
  category: "convert",
  path: "/fr/outils/markdown-en-word",
  executionMode: "local",
  acceptedMimeTypes: markdownToPdfTool.acceptedMimeTypes,
  limits: markdownToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.markdownToWord.privacy.local" },
} as const satisfies ToolManifestEntry;

const maxHtmlBytes = 2 * 1024 * 1024;
export const htmlToPdfTool = {
  id: "html-to-pdf",
  category: "convert",
  path: "/fr/outils/html-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["text/html"],
  limits: { maxFiles: 1, maxFileBytes: maxHtmlBytes, maxTotalBytes: maxHtmlBytes },
  privacy: { uploadsFiles: false, messageKey: "tools.htmlToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const txtToPdfTool = {
  id: "txt-to-pdf",
  category: "convert",
  path: "/fr/outils/txt-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["text/plain"],
  limits: markdownToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.txtToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const latexToPdfTool = {
  id: "latex-to-pdf",
  category: "student",
  path: "/fr/outils/latex-en-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["text/x-tex", "application/x-tex", "text/plain"],
  limits: markdownToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.latexToPdf.privacy.local" },
} as const satisfies ToolManifestEntry;

export const excelToCsvTool = {
  ...excelToPdfTool,
  id: "excel-to-csv",
  path: "/fr/outils/excel-en-csv",
  privacy: { uploadsFiles: false, messageKey: "tools.excelToCsv.privacy.local" },
} as const satisfies ToolManifestEntry;

export const wordToMarkdownTool = {
  ...wordToPdfTool,
  id: "word-to-markdown",
  path: "/fr/outils/word-en-markdown",
  privacy: { uploadsFiles: false, messageKey: "tools.wordToMarkdown.privacy.local" },
} as const satisfies ToolManifestEntry;

export const xmlJsonTool = {
  id: "xml-json",
  category: "dev",
  path: "/fr/outils/xml-json",
  executionMode: "local",
  acceptedMimeTypes: ["application/xml", "application/json"],
  limits: markdownToPdfTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.xmlJson.privacy.local" },
} as const satisfies ToolManifestEntry;

export const yamlJsonTool = {
  ...xmlJsonTool,
  id: "yaml-json",
  path: "/fr/outils/yaml-json",
  acceptedMimeTypes: ["application/yaml", "application/json"],
  privacy: { uploadsFiles: false, messageKey: "tools.yamlJson.privacy.local" },
} as const satisfies ToolManifestEntry;

export const jsonFormatTool = {
  ...xmlJsonTool,
  id: "json-format",
  path: "/fr/outils/formater-json",
  acceptedMimeTypes: ["application/json"],
  limits: { maxFiles: 1, maxFileBytes: 512 * 1024, maxTotalBytes: 512 * 1024 },
  privacy: { uploadsFiles: false, messageKey: "tools.jsonFormat.privacy.local" },
} as const satisfies ToolManifestEntry;

export const textToAudioTool = {
  id: "text-to-audio",
  category: "audio",
  path: "/fr/outils/texte-en-audio",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.textToAudio.privacy.local" },
} as const satisfies ToolManifestEntry;

export const base64Tool = {
  ...xmlJsonTool,
  id: "base64",
  path: "/fr/outils/base64",
  acceptedMimeTypes: ["text/plain"],
  privacy: { uploadsFiles: false, messageKey: "tools.base64.privacy.local" },
} as const satisfies ToolManifestEntry;

export const jwtDecoderTool = {
  id: "jwt-decoder",
  category: "dev",
  path: "/fr/outils/decoder-jwt",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.jwtDecoder.privacy.local" },
} as const satisfies ToolManifestEntry;

export const localEncryptionTool = {
  id: "local-encryption",
  category: "dev",
  path: "/fr/outils/chiffrer-donnees",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 1, maxFileBytes: 10 * 1024 * 1024, maxTotalBytes: 10 * 1024 * 1024 },
  privacy: { uploadsFiles: false, messageKey: "tools.localEncryption.privacy.local" },
} as const satisfies ToolManifestEntry;

const maxCsvBytes = 2 * 1024 * 1024;
export const csvToExcelTool = {
  id: "csv-to-excel",
  category: "convert",
  path: "/fr/outils/csv-en-excel",
  executionMode: "local",
  acceptedMimeTypes: ["text/csv", "text/tab-separated-values", "text/plain"],
  limits: { maxFiles: 1, maxFileBytes: maxCsvBytes, maxTotalBytes: maxCsvBytes },
  privacy: { uploadsFiles: false, messageKey: "tools.csvToExcel.privacy.local" },
} as const satisfies ToolManifestEntry;

export const qrCodeTool = {
  id: "qr-code",
  category: "business",
  path: "/fr/outils/creer-qr-code",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.qrCode.privacy.local" },
} as const satisfies ToolManifestEntry;

export const qrReaderTool = {
  id: "qr-reader",
  category: "business",
  path: "/fr/outils/lire-qr-code",
  executionMode: "local",
  acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  limits: jpgToPngTool.limits,
  privacy: { uploadsFiles: false, messageKey: "tools.qrReader.privacy.local" },
} as const satisfies ToolManifestEntry;

export const businessCardTool = {
  id: "business-card",
  category: "business",
  path: "/fr/outils/creer-carte-visite",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.businessCard.privacy.local" },
} as const satisfies ToolManifestEntry;

export const contractTool = {
  id: "contract",
  category: "business",
  path: "/fr/outils/generer-contrat",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.contract.privacy.local" },
} as const satisfies ToolManifestEntry;

export const currencyTool = {
  id: "currency-converter",
  category: "business",
  path: "/fr/outils/convertir-devises",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.currency.privacy.local" },
} as const satisfies ToolManifestEntry;

export const vatTool = {
  id: "vat-calculator",
  category: "business",
  path: "/fr/outils/calculer-tva",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.vat.privacy.local" },
} as const satisfies ToolManifestEntry;

export const unitTool = {
  id: "unit-converter",
  category: "student",
  path: "/fr/outils/convertir-unites",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.unit.privacy.local" },
} as const satisfies ToolManifestEntry;

export const calculatorTool = {
  id: "scientific-calculator",
  category: "student",
  path: "/fr/outils/calculatrice-scientifique",
  executionMode: "local",
  acceptedMimeTypes: [],
  limits: { maxFiles: 0, maxFileBytes: 0, maxTotalBytes: 0 },
  privacy: { uploadsFiles: false, messageKey: "tools.calculator.privacy.local" },
} as const satisfies ToolManifestEntry;

export const tools = [
  mergePdfTool, splitPdfTool, compressPdfTool, removePdfTool, extractPdfTool,
  reorderPdfTool, rotatePdfTool, signPdfTool, watermarkPdfTool, numberPdfTool, extractPdfImagesTool, extractPdfTextTool,
  comparePdfTool, redactPdfTool, protectPdfTool, ocrPdfTool, jpgToPngTool, pngToJpgTool, heicToJpgTool, webpToPngTool,
  svgToPngTool, imagesToPdfTool, pdfToImagesTool, compressImageTool, resizeImageTool, removeImageBackgroundTool,
  enhanceImageTool, grayscaleImageTool, cropImageTool, orientImageTool, imageToWebpTool, watermarkImageTool, compareImagesTool,
  adjustImageColorsTool, assembleImagesTool, borderImageTool, compressImageBatchTool, resizeImageBatchTool, removeImageMetadataTool, ocrImageTool,
  epubToPdfTool, epubToPowerPointTool, epubToWordTool, excelToPdfTool, pdfToEpubTool, pdfToExcelTool, pdfToPowerPointTool, pdfToWordTool,
  csvToExcelTool, htmlToPdfTool, latexToPdfTool, markdownToPdfTool, markdownToWordTool, powerpointToPdfTool, txtToPdfTool, wordToPdfTool,
  excelToCsvTool, wordToMarkdownTool, xmlJsonTool, yamlJsonTool, jsonFormatTool, textToAudioTool, base64Tool, jwtDecoderTool, localEncryptionTool,
  qrCodeTool, qrReaderTool, businessCardTool, contractTool, currencyTool, vatTool, unitTool, calculatorTool, ...mediaTools,
] as const;

export function getToolCategory(pathname: string): ToolManifestEntry["category"] {
  return tools.find((tool) => tool.path === pathname)?.category ?? "pdf";
}
