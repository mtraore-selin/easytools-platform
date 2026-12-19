import { watermarkPdfTool } from "@easytools/tool-manifest";
import { degrees, EncryptedPDFError, PDFDocument, PDFName, type PDFImage, type PDFPage } from "pdf-lib";

import { containsSignature } from "../../pdf-shared/contains-signature";
import { getWatermarkBox, watermarkPositions, type WatermarkPosition } from "./watermark-placement";

export interface WatermarkOptions {
  readonly pages: readonly number[];
  readonly position: WatermarkPosition;
  readonly opacity: number;
}

const { maxFileBytes, maxPages } = watermarkPdfTool.limits;
const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10];
const maxPngBytes = 2 * 1024 * 1024;
const maxPngSide = 1024;

async function openPdf(file: File): Promise<PDFDocument> {
  if (file.size > maxFileBytes) {
    throw new Error(`Le PDF dépasse la limite de ${maxFileBytes / (1024 * 1024)} Mo.`);
  }
  let document: PDFDocument;
  let header: string;
  let count: number;
  try {
    const bytes = await file.arrayBuffer();
    header = new TextDecoder().decode(bytes.slice(0, 8));
    if (!header.startsWith("%PDF-")) throw new Error("En-tête PDF invalide.");
    document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    count = document.getPageCount();
  } catch (error) {
    if (error instanceof EncryptedPDFError || (error instanceof Error
      && error.message.startsWith("Input document to `PDFDocument.load` is encrypted."))) {
      throw new Error("Le PDF est chiffré. Choisissez un PDF non chiffré.");
    }
    throw new Error("Impossible de lire le PDF et de compter ses pages.");
  }
  if (count < 1) throw new Error("Le PDF doit contenir au moins une page.");
  if (count > maxPages) throw new Error(`Ce PDF contient ${count} pages. La limite est de ${maxPages} pages.`);
  const version = document.catalog.lookup(PDFName.of("Version"));
  if (/^%PDF-[2-9]/.test(header) || (version instanceof PDFName && /^[2-9]/.test(version.decodeText()))) {
    throw new Error("Cette version du PDF n’est pas compatible avec l’ajout d’un filigrane.");
  }
  if (containsSignature(document)) {
    throw new Error("Ce PDF contient une signature numérique. Conservez le fichier original.");
  }
  return document;
}

export async function inspectWatermarkPdf(file: File): Promise<number> {
  return (await openPdf(file)).getPageCount();
}

function isValidPng(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 33 || buffer.byteLength > maxPngBytes) return false;
  const view = new DataView(buffer);
  if (!pngHeader.every((byte, index) => byte === view.getUint8(index))) return false;
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return false; // IHDR
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width < 1 || width > maxPngSide || height < 1 || height > maxPngSide) return false;
  for (let offset = 33; offset + 12 <= buffer.byteLength; ) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const end = offset + length + 12;
    if (end > buffer.byteLength || type === 0x6163544c || type === 0x6663544c || type === 0x66644154) {
      return false; // Disallow animated images.
    }
    if (type === 0x49454e44) return length === 0 && end === buffer.byteLength; // IEND
    offset = end;
  }
  return false;
}

function drawWatermark(page: PDFPage, image: PDFImage, position: WatermarkPosition, opacity: number): void {
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const left = Math.max(crop.x, media.x);
  const right = Math.min(crop.x + crop.width, media.x + media.width);
  const bottom = Math.max(crop.y, media.y);
  const top = Math.min(crop.y + crop.height, media.y + media.height);
  if (left >= right || bottom >= top || ![left, right, bottom, top].every(Number.isFinite)) {
    throw new Error("Dimensions de page invalides.");
  }
  const rotation = (page.getRotation().angle % 360 + 360) % 360;
  const swapsAxes = rotation === 90 || rotation === 270;
  const view = swapsAxes ? { width: top - bottom, height: right - left }
    : { width: right - left, height: top - bottom };
  const box = getWatermarkBox(view, image.size(), position);
  const u = box.x * view.width;
  const v = (box.y + box.height) * view.height;
  // Convert the visual lower-left corner to native PDF coordinates before rotation.
  let x: number;
  let y: number;
  switch (rotation) {
    case 0: [x, y] = [left + u, top - v]; break;
    case 90: [x, y] = [left + v, bottom + u]; break;
    case 180: [x, y] = [right - u, bottom + v]; break;
    case 270: [x, y] = [right - v, top - u]; break;
    default: throw new Error("Rotation de page invalide.");
  }
  page.drawImage(image, { x, y, width: box.width * view.width, height: box.height * view.height,
    rotate: degrees(rotation), opacity });
}

export async function applyWatermark(file: File, png: ArrayBuffer, options: WatermarkOptions): Promise<ArrayBuffer> {
  if (!isValidPng(png)) throw new Error("Impossible de lire l’image du filigrane.");
  const document = await openPdf(file);
  if (!Number.isFinite(options.opacity) || options.opacity < .1 || options.opacity > .8
    || !watermarkPositions.includes(options.position)) {
    throw new Error("Les réglages du filigrane sont invalides.");
  }
  const pages = Array.from(new Set(options.pages));
  if (pages.length === 0 || pages.some((page) => !Number.isInteger(page) || page < 1 || page > document.getPageCount())) {
    throw new Error("Choisissez au moins une page valide.");
  }
  try {
    const image = await document.embedPng(png);
    for (const page of pages) drawWatermark(document.getPage(page - 1), image, options.position, options.opacity);
    return new Uint8Array(await document.save({ addDefaultPage: false, updateFieldAppearances: false })).buffer;
  } catch {
    throw new Error("Impossible de créer le PDF avec le filigrane.");
  }
}
