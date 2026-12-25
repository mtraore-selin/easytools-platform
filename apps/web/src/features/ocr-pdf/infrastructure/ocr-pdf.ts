import { degrees } from "pdf-lib";

import { waitForPdf } from "../../pdf-shared/local-extraction-pdf";
import { openPdfForPageMarks } from "../../pdf-shared/open-pdf-for-page-marks";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { createOcrClient, type OcrLanguage } from "../../ocr-shared/ocr-client";

export interface OcrPdfResult {
  readonly blob: Blob | null;
  readonly recognized: number;
  readonly alreadySearchable: number;
  readonly total: number;
}

export async function ocrPdf(
  file: File,
  language: OcrLanguage,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<OcrPdfResult> {
  signal.throwIfAborted();
  const output = await waitForPdf(openPdfForPageMarks(file, "la reconnaissance de texte"), signal);
  const preview = await openPdfPreview(file, signal, "ocr");
  const canvas = document.createElement("canvas");
  let ocr: ReturnType<typeof createOcrClient> | undefined;
  let recognized = 0;
  let alreadySearchable = 0;
  try {
    if (preview.pageCount !== output.getPageCount()) throw new Error("Impossible de confirmer le nombre de pages.");
    for (let page = 1; page <= preview.pageCount; page++) {
      signal.throwIfAborted();
      onPage(page, preview.pageCount);
      if (await preview.hasText(page, signal)) {
        alreadySearchable++;
        continue;
      }
      ocr ??= createOcrClient(language, "pdf");
      const render = await preview.render(page, canvas, signal, 2600);
      const image = await waitForPdf(new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png")), signal);
      if (!image) throw new Error(`Impossible de préparer la page ${page}.`);
      const { layer: textLayer } = await ocr.recognize(image, signal);
      if (!textLayer) continue;

      const [layer] = await output.embedPdf(textLayer, [0]);
      const [x, y] = render.convertToPdfPoint(0, render.height);
      const [rightX, rightY] = render.convertToPdfPoint(render.width, render.height);
      const [topX, topY] = render.convertToPdfPoint(0, 0);
      output.getPage(page - 1).drawPage(layer, {
        x, y,
        width: Math.hypot(rightX - x, rightY - y),
        height: Math.hypot(topX - x, topY - y),
        rotate: degrees(Math.atan2(rightY - y, rightX - x) * 180 / Math.PI),
      });
      recognized++;
    }

    const bytes = recognized
      ? new Uint8Array(await output.save({ addDefaultPage: false, updateFieldAppearances: false }))
      : null;
    signal.throwIfAborted();
    return {
      blob: bytes && new Blob([bytes], { type: "application/pdf" }),
      recognized, alreadySearchable, total: preview.pageCount,
    };
  } finally {
    ocr?.close();
    preview.close();
    canvas.width = canvas.height = 0;
  }
}
