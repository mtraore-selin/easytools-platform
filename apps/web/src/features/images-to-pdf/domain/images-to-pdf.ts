import { imagesToPdfTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { readJpegDimensions } from "../../image-conversion/domain/jpeg-dimensions";
import { readPngDimensions } from "../../image-conversion/domain/png-dimensions";
import { readWebpDimensions } from "../../image-conversion/domain/webp-dimensions";

const { maxFileBytes, maxFiles, maxTotalBytes, maxPixels } = imagesToPdfTool.limits;
export const maxImageEdge = 8192;
const formats = [imageFormats.jpg, imageFormats.png, imageFormats.webp];
export const imageAccept = formats.map(({ accept }) => accept).join(",");

export function getSelectionError(files: readonly File[]) {
  if (!files.length) return "Ajoutez au moins une image.";
  if (files.length > maxFiles) return "Vous pouvez ajouter jusqu’à 20 images.";
  for (const file of files) {
    if (!formats.some(({ mime, extension }) => file.type === mime || extension.test(file.name))) {
      return `« ${file.name} » : choisissez un fichier JPG, PNG ou WebP.`;
    }
    if (!file.size) return `« ${file.name} » est vide.`;
    if (file.size > maxFileBytes) return `« ${file.name} » dépasse 25 Mo.`;
  }
  if (files.reduce((total, file) => total + file.size, 0) > maxTotalBytes) return "La sélection dépasse 50 Mo au total.";
}

export function readRasterImage(bytes: Uint8Array) {
  const { mime, width, height } = readRasterHeader(bytes);
  assertImageSize(width, height);
  return mime;
}

function readRasterHeader(bytes: Uint8Array) {
  if (bytes[0] === 255 && bytes[1] === 216) {
    return { mime: imageFormats.jpg.mime, ...readJpegDimensions(bytes) };
  }
  if (bytes[0] === 137 && bytes[1] === 80) {
    return { mime: imageFormats.png.mime, ...readPngDimensions(bytes) };
  }
  if (bytes[0] === 82 && bytes[1] === 73) {
    return { mime: imageFormats.webp.mime, ...readWebpDimensions(bytes, bytes.length) };
  }
  throw new Error("Impossible de lire l’image. Choisissez un fichier JPG, PNG ou WebP valide.");
}

export function assertImageSize(width: number, height: number) {
  if (width > maxImageEdge || height > maxImageEdge || width * height > maxPixels) {
    throw new Error("L’image dépasse 16 millions de pixels ou 8 192 pixels sur un côté.");
  }
}

const a4 = { short: 595.28, long: 841.89 };
const margin = 24;

export function getImagePageLayout(width: number, height: number) {
  const landscape = width > height;
  const pageWidth = landscape ? a4.long : a4.short;
  const pageHeight = landscape ? a4.short : a4.long;
  const scale = Math.min((pageWidth - 2 * margin) / width, (pageHeight - 2 * margin) / height);
  const drawWidth = width * scale;
  const drawHeight = height * scale;
  return {
    pageWidth, pageHeight,
    image: { x: (pageWidth - drawWidth) / 2, y: (pageHeight - drawHeight) / 2, width: drawWidth, height: drawHeight },
  };
}
