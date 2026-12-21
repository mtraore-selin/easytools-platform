import { imageFormats } from "../../image-conversion/domain/image-formats";
import { waitForPdf } from "../../pdf-shared/local-extraction-pdf";
import { parsePageSelection } from "../../remove-pdf/domain/page-selection";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";

export type PageImageFormat = "png" | "jpg";

const maxExportEdge = 2400;
const maxExportBytes = 64 * 1024 * 1024;
const exportSizeError = "L’export dépasse 64 Mo. Sélectionnez moins de pages ou choisissez le format JPG.";

function getPages(selection: string, pageCount: number) {
  if (!pageCount) throw new Error("Ce PDF ne contient aucune page.");
  if (!selection.trim()) return Array.from({ length: pageCount }, (_, index) => index + 1);
  const { pages, error } = parsePageSelection(selection, pageCount, "extract");
  if (error) throw new Error(error);
  return pages;
}

export async function pdfToImages(
  file: File,
  format: PageImageFormat,
  selection: string,
  signal: AbortSignal,
  onPage: (index: number, total: number) => void,
): Promise<{ blob: Blob; name: string; count: number }> {
  const preview = await openPdfPreview(file, signal, "export");
  const canvas = document.createElement("canvas");
  try {
    const pages = getPages(selection, preview.pageCount);
    const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "document";
    const mime = imageFormats[format].mime;
    const entries: Record<string, Uint8Array> = {};
    let outputBytes = 0;
    for (const [index, page] of pages.entries()) {
      signal.throwIfAborted();
      onPage(index + 1, pages.length);
      await preview.render(page, canvas, signal, maxExportEdge);
      const blob = await waitForPdf(new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, mime, format === "jpg" ? .92 : undefined);
      }), signal);
      if (blob?.type !== mime) throw new Error(`Impossible de créer l’image de la page ${page}.`);
      outputBytes += blob.size;
      if (outputBytes > maxExportBytes) throw new Error(exportSizeError);

      const imageName = `page-${String(page).padStart(3, "0")}.${format}`;
      if (pages.length === 1) return { blob, name: `${basename}-${imageName}`, count: 1 };
      entries[imageName] = new Uint8Array(await waitForPdf(blob.arrayBuffer(), signal));
    }

    const { zipSync } = await waitForPdf(import("fflate"), signal);
    // PNG and JPG are already compressed.
    const archive = zipSync(entries, { level: 0 });
    if (archive.byteLength > maxExportBytes) throw new Error(exportSizeError);
    return { blob: new Blob([archive], { type: "application/zip" }), name: `${basename}-pages.zip`, count: pages.length };
  } finally {
    canvas.width = canvas.height = 0;
    preview.close();
  }
}
