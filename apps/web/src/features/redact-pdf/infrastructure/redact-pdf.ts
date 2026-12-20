import { isValidPageMask, maxPageMasks, type PageMask } from "../../number-pdf/domain/page-mask";
import { waitForPdf } from "../../pdf-shared/local-extraction-pdf";
import type { PdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { getRedactionPixels } from "../domain/redaction-pixels";

const maxOutputBytes = 64 * 1024 * 1024;
const maxExportEdge = 1800;

export async function redactPdf(
  preview: PdfPreview,
  masks: readonly PageMask[],
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<Blob> {
  signal.throwIfAborted();
  if (!masks.length || masks.length > maxPageMasks || masks.some(({ bounds, pages }) =>
    !isValidPageMask(bounds) || !pages.length
    || pages.some((page) => !Number.isInteger(page) || page < 1 || page > preview.pageCount))) {
    throw new Error("Choisissez au moins une zone valide à caviarder.");
  }
  const { PDFDocument } = await waitForPdf(import("pdf-lib"), signal);
  const output = await PDFDocument.create({ updateMetadata: false });
  const source = document.createElement("canvas");
  const destination = document.createElement("canvas");
  const context = destination.getContext("2d", { alpha: false });
  if (!context) throw new Error("Impossible de créer les pages dans ce navigateur.");
  let encodedSize = 0;
  try {
    for (let page = 1; page <= preview.pageCount; page++) {
      signal.throwIfAborted();
      onPage(page, preview.pageCount);
      const render = await preview.render(page, source, signal, maxExportEdge);
      signal.throwIfAborted();
      destination.width = render.width;
      destination.height = render.height;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, render.width, render.height);
      context.drawImage(source, 0, 0);
      context.fillStyle = "#000";
      for (const mask of masks) {
        if (!mask.pages.includes(page)) continue;
        const { left, top, width, height } = getRedactionPixels(mask.bounds, render.width, render.height);
        context.fillRect(left, top, width, height);
      }

      // The new PDF receives only the flattened pixels, never the source PDF or a separate mask object.
      const png = await waitForPdf(new Promise<Blob | null>((resolve) => destination.toBlob(resolve, "image/png")), signal);
      if (!png) throw new Error(`Impossible de créer l’image de la page ${page}.`);
      encodedSize += png.size;
      if (encodedSize > maxOutputBytes) throw new Error("La copie caviardée dépasse la limite de 64 Mo.");
      const image = await output.embedPng(await png.arrayBuffer());
      await image.embed();
      const [x, y] = render.convertToPdfPoint(0, 0);
      const [rightX, rightY] = render.convertToPdfPoint(render.width, 0);
      const [bottomX, bottomY] = render.convertToPdfPoint(0, render.height);
      const width = Math.hypot(rightX - x, rightY - y);
      const height = Math.hypot(bottomX - x, bottomY - y);
      output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }
    const bytes = new Uint8Array(await output.save({ addDefaultPage: false, updateFieldAppearances: false }));
    signal.throwIfAborted();
    if (bytes.length > maxOutputBytes) throw new Error("La copie caviardée dépasse la limite de 64 Mo.");
    return new Blob([bytes], { type: "application/pdf" });
  } finally {
    source.width = source.height = destination.width = destination.height = 0;
  }
}
