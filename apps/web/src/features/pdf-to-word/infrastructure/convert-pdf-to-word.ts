import { extractPdfTextPages } from "../../extract-pdf-text/infrastructure/extract-pdf-text";
import { cleanWordText, createWordDocument } from "./word-document";

const previewLimit = 5_000;

export async function convertPdfToWord(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
) {
  const { pages, totalPages } = await extractPdfTextPages(file, signal, onPage);
  signal.throwIfAborted();
  const readablePages = pages.map((page) => cleanWordText(page).trim()).filter(Boolean);
  const preview = readablePages.join("\n\n");
  return {
    blob: readablePages.length ? createWordDocument(readablePages) : null,
    pagesWithText: readablePages.length,
    totalPages,
    preview: preview.slice(0, previewLimit),
    previewTruncated: preview.length > previewLimit,
  };
}
