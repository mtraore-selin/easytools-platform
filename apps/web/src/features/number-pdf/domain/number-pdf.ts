import { degrees, rgb, StandardFonts } from "pdf-lib";

import { openPdfForPageMarks } from "../../pdf-shared/open-pdf-for-page-marks";
import { getVisiblePageBox } from "../../pdf-shared/visible-page-box";
import { isValidPageMask, maxPageMasks, pageMaskScale, type PageMask } from "./page-mask";
import { getPageNumberLayout, isValidStartingNumber, pageNumberPositions, type PageNumberPosition } from "./page-number-layout";

export interface PageNumberOptions {
  readonly pages: readonly number[];
  readonly position: PageNumberPosition;
  readonly start: number;
  readonly masks?: readonly PageMask[];
}

export async function applyPageNumbers(file: File, options: PageNumberOptions): Promise<ArrayBuffer> {
  const document = await openPdfForPageMarks(file, "la numérotation des pages");
  const pageCount = document.getPageCount();
  const masks = options.masks ?? [];
  if (!isValidStartingNumber(options.start) || !pageNumberPositions.includes(options.position)) {
    throw new Error("Les réglages de numérotation sont invalides.");
  }
  const pages = Array.from(new Set(options.pages)).sort((first, second) => first - second);
  const isValidPage = (page: number) => Number.isInteger(page) && page >= 1 && page <= pageCount;
  if (!pages.length || !pages.every(isValidPage)) {
    throw new Error("Choisissez au moins une page valide.");
  }
  if (masks.length > maxPageMasks || masks.some(({ bounds, pages }) =>
    !isValidPageMask(bounds) || !pages.length || !pages.every(isValidPage))) {
    throw new Error("Les zones à masquer ou leurs pages sont invalides.");
  }
  try {
    const white = rgb(1, 1, 1);
    for (const { bounds, pages } of masks) {
      for (const pageNumber of new Set(pages)) {
        const page = document.getPage(pageNumber - 1);
        const view = getVisiblePageBox(page);
        const width = view.width / pageMaskScale;
        const height = view.height / pageMaskScale;
        const [x, y] = view.toPdfPoint(bounds.left * width, bounds.bottom * height);
        page.drawRectangle({
          x, y, width: (bounds.right - bounds.left) * width, height: (bounds.bottom - bounds.top) * height,
          rotate: degrees(view.rotation), color: white, borderWidth: 0,
        });
      }
    }
    const font = await document.embedFont(StandardFonts.Helvetica);
    for (const [index, pageNumber] of pages.entries()) {
      const page = document.getPage(pageNumber - 1);
      const view = getVisiblePageBox(page);
      const { size, align, x, y } = getPageNumberLayout(view, options.position);
      const text = String(options.start + index);
      const [pdfX, pdfY] = view.toPdfPoint(x - align * font.widthOfTextAtSize(text, size), y);
      page.drawText(text, { x: pdfX, y: pdfY, font, size, rotate: degrees(view.rotation) });
    }
    return new Uint8Array(await document.save({ addDefaultPage: false, updateFieldAppearances: false })).buffer;
  } catch {
    throw new Error("Impossible de créer le PDF numéroté.");
  }
}
