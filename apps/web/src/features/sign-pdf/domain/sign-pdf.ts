import { signPdfTool } from "@easytools/tool-manifest";
import { degrees, EncryptedPDFError, PDFDocument, PDFName, type PDFPage } from "pdf-lib";

import { containsSignature } from "../../pdf-shared/contains-signature";

export interface SignaturePlacement {
  readonly pageNumber: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly angle: number;
}

const { maxFileBytes, maxPages } = signPdfTool.limits;
const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10];
const maxPngBytes = 1024 * 1024;
const maxPngWidth = 1024;
const maxPngHeight = 384;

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
    throw new Error("Cette version du PDF n’est pas compatible avec l’ajout d’une signature.");
  }
  if (containsSignature(document)) {
    throw new Error("Ce PDF contient une signature numérique. Conservez le fichier original.");
  }
  return document;
}

export async function inspectSignPdf(file: File): Promise<number> {
  return (await openPdf(file)).getPageCount();
}

function isValidPng(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 33 || buffer.byteLength > maxPngBytes) return false;
  const view = new DataView(buffer);
  if (!pngHeader.every((byte, index) => byte === view.getUint8(index))) return false;
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return false; // IHDR
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width < 1 || width > maxPngWidth || height < 1 || height > maxPngHeight) return false;
  for (let offset = 33; offset + 12 <= buffer.byteLength; ) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const end = offset + length + 12;
    if (end > buffer.byteLength || type === 0x6163544c || type === 0x6663544c || type === 0x66644154) {
      return false; // Animated images are not part of the signature format.
    }
    if (type === 0x49454e44) return length === 0 && end === buffer.byteLength; // IEND
    offset = end;
  }
  return false;
}

function validatePlacement(page: PDFPage, { x, y, width, height, angle }: SignaturePlacement): void {
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0
    || !Number.isSafeInteger(angle) || angle % 90 !== 0) {
    throw new Error("L’emplacement de la signature est invalide.");
  }
  const quarter = ((angle / 90 % 4) + 4) % 4;
  const cos = [1, 0, -1, 0][quarter];
  const sin = [0, 1, 0, -1][quarter];
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const epsilon = 0.05;
  const minX = Math.max(crop.x, media.x);
  const minY = Math.max(crop.y, media.y);
  const maxX = Math.min(crop.x + crop.width, media.x + media.width);
  const maxY = Math.min(crop.y + crop.height, media.y + media.height);
  for (const [dx, dy] of [[0, 0], [width, 0], [0, height], [width, height]]) {
    const px = x + dx * cos - dy * sin;
    const py = y + dx * sin + dy * cos;
    if (px < minX - epsilon || px > maxX + epsilon || py < minY - epsilon || py > maxY + epsilon) {
      throw new Error("Placez la signature entièrement à l’intérieur de la page.");
    }
  }
}

export async function signPdf(file: File, png: ArrayBuffer, placement: SignaturePlacement): Promise<ArrayBuffer> {
  if (!isValidPng(png)) throw new Error("Impossible de lire l’image de la signature.");
  const document = await openPdf(file);
  if (!Number.isInteger(placement.pageNumber) || placement.pageNumber < 1
    || placement.pageNumber > document.getPageCount()) {
    throw new Error("La page choisie est invalide.");
  }
  const page = document.getPage(placement.pageNumber - 1);
  validatePlacement(page, placement);
  try {
    const image = await document.embedPng(png);
    const { x, y, width, height, angle } = placement;
    page.drawImage(image, { x, y, width, height, rotate: degrees(angle % 360) });
    return new Uint8Array(await document.save({ addDefaultPage: false, updateFieldAppearances: false })).buffer;
  } catch {
    throw new Error("Impossible de créer le PDF avec la signature.");
  }
}
