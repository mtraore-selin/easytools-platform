import { extractStyledPdf } from "./extract-styled-pdf";
import { createWordDocument } from "./word-document";

const previewLimit = 5_000;

export async function convertPdfToWord(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
) {
  const { pages, totalPages } = await extractStyledPdf(file, signal, onPage);
  signal.throwIfAborted();
  const preview = pages.map(({ lines }) => lines.map(({ runs }) => runs.map(({ text }) => text).join("").trimEnd()).join("\n")).join("\n\n");
  return {
    blob: pages.length ? createWordDocument(pages) : null,
    pagesWithText: pages.length,
    totalPages,
    preview: preview.slice(0, previewLimit),
    previewTruncated: preview.length > previewLimit,
  };
}
