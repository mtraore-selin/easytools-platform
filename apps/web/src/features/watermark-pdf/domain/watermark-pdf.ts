import { degrees, type PDFImage, type PDFPage } from "pdf-lib";

import { openPdfForPageMarks } from "../../pdf-shared/open-pdf-for-page-marks";
import { getVisiblePageBox } from "../../pdf-shared/visible-page-box";
import { getWatermarkBox, watermarkPositions, type WatermarkPosition } from "./watermark-placement";

export interface WatermarkOptions {
  readonly pages: readonly number[];
  readonly position: WatermarkPosition;
  readonly opacity: number;
}

const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10];
const maxPngBytes = 2 * 1024 * 1024;
const maxPngSide = 1024;

export async function inspectWatermarkPdf(file: File): Promise<number> {
  return (await openPdfForPageMarks(file)).getPageCount();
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
  const view = getVisiblePageBox(page);
  const box = getWatermarkBox(view, image.size(), position);
  const [x, y] = view.toPdfPoint(box.x * view.width, (box.y + box.height) * view.height);
  page.drawImage(image, { x, y, width: box.width * view.width, height: box.height * view.height,
    rotate: degrees(view.rotation), opacity });
}

export async function applyWatermark(file: File, png: ArrayBuffer, options: WatermarkOptions): Promise<ArrayBuffer> {
  if (!isValidPng(png)) throw new Error("Impossible de lire l’image du filigrane.");
  const document = await openPdfForPageMarks(file);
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
