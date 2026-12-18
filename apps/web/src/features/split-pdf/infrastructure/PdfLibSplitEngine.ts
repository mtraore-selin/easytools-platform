import { PDFDocument } from "pdf-lib";

import type {
  PdfSplitEngine,
  SplitPdfResult,
} from "../domain/PdfSplitEngine";
import { validateSplitPoint } from "../domain/split-pdf";

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("Division annulée", "AbortError");
  }
}

async function toPdfBlob(document: PDFDocument): Promise<Blob> {
  const bytes = await document.save();
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new Blob([buffer], { type: "application/pdf" });
}

export class PdfLibSplitEngine implements PdfSplitEngine {
  async split(
    file: File,
    splitAfterPage: number,
    options?: Parameters<PdfSplitEngine["split"]>[2],
  ): Promise<SplitPdfResult> {
    throwIfAborted(options?.signal);
    const source = await PDFDocument.load(await file.arrayBuffer());
    const pointErrors = validateSplitPoint(splitAfterPage, source.getPageCount());
    if (pointErrors.length > 0) throw new RangeError(pointErrors[0]);

    const firstDocument = await PDFDocument.create();
    const firstIndices = Array.from({ length: splitAfterPage }, (_, index) => index);
    const firstPages = await firstDocument.copyPages(source, firstIndices);
    for (const page of firstPages) firstDocument.addPage(page);
    throwIfAborted(options?.signal);
    const firstPart = await toPdfBlob(firstDocument);
    options?.onProgress?.({ completedParts: 1, totalParts: 2 });

    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    throwIfAborted(options?.signal);
    const secondDocument = await PDFDocument.create();
    const secondIndices = Array.from(
      { length: source.getPageCount() - splitAfterPage },
      (_, index) => index + splitAfterPage,
    );
    const secondPages = await secondDocument.copyPages(source, secondIndices);
    for (const page of secondPages) secondDocument.addPage(page);
    throwIfAborted(options?.signal);
    const secondPart = await toPdfBlob(secondDocument);
    options?.onProgress?.({ completedParts: 2, totalParts: 2 });

    return [firstPart, secondPart];
  }
}
