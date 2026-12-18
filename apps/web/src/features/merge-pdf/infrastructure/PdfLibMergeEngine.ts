import { PDFDocument } from "pdf-lib";

import type { PdfMergeEngine } from "../domain/PdfMergeEngine";

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException("Fusion annulée", "AbortError");
}

export class PdfLibMergeEngine implements PdfMergeEngine {
  async merge(
    files: readonly File[],
    options?: Parameters<PdfMergeEngine["merge"]>[1],
  ): Promise<Blob> {
    const output = await PDFDocument.create();

    for (const [index, file] of files.entries()) {
      throwIfAborted(options?.signal);
      const source = await PDFDocument.load(await file.arrayBuffer());
      const pages = await output.copyPages(source, source.getPageIndices());
      for (const page of pages) output.addPage(page);
      options?.onProgress?.({
        completedDocuments: index + 1,
        totalDocuments: files.length,
      });
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }

    throwIfAborted(options?.signal);
    const bytes = await output.save();
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    return new Blob([buffer], { type: "application/pdf" });
  }
}
