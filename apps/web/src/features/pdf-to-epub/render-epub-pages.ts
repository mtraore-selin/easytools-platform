import { waitForPdf } from "../pdf-shared/local-extraction-pdf";
import { openPdfPreview } from "../sign-pdf/infrastructure/pdf-preview";
import type { FixedEpubPage } from "./epub-book";

export async function renderEpubPages(file: File, signal: AbortSignal, onPage: (page: number, total: number) => void) {
  const source = await openPdfPreview(file, signal, "epub");
  const canvas = document.createElement("canvas");
  const pages: FixedEpubPage[] = [];
  let size = 0;
  let textCharacters = 0;
  let textFragments = 0;
  try {
    for (let number = 1; number <= source.pageCount; number++) {
      signal.throwIfAborted();
      onPage(number, source.pageCount);
      const { width, height, text } = await source.render(number, canvas, signal, 2300);
      textCharacters += text.reduce((count, item) => count + item.text.length, 0);
      textFragments += text.length;
      if (textCharacters > 2_000_000 || textFragments > 180_000) {
        throw new Error("Le texte est trop volumineux. Divisez le PDF en plusieurs fichiers.");
      }
      const image = await waitForPdf(new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png")), signal);
      if (image?.type !== "image/png") throw new Error(`Impossible de préparer la page ${number}.`);
      size += image.size;
      if (size > 64 * 1024 * 1024) throw new Error("Les images dépassent 64 Mo. Divisez le PDF en plusieurs fichiers.");
      pages.push({ number, width, height, image, text });
    }
    if (!pages.length) throw new Error("Ce PDF ne contient aucune page.");
    return pages;
  } finally {
    canvas.width = canvas.height = 0;
    source.close();
  }
}
