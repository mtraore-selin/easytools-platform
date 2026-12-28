import { waitForPdf, withLocalExtractionPdf } from "../../pdf-shared/local-extraction-pdf";

const maxCharacters = 2_000_000;

export async function extractPdfText(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<{ text: string; pagesWithText: number; totalPages: number }> {
  const { pages, totalPages } = await extractPdfTextPages(file, signal, onPage);
  return { text: pages.map(({ text }) => text).join("\n\n"), pagesWithText: pages.length, totalPages };
}

export interface PdfTextPage {
  readonly number: number;
  readonly text: string;
}

export async function extractPdfTextPages(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<{ pages: PdfTextPage[]; totalPages: number }> {
  return withLocalExtractionPdf(file, signal, async (pdf, _, operation) => {
    const pages: PdfTextPage[] = [];
    let remaining = maxCharacters;
    for (let number = 1; number <= pdf.numPages; number++) {
      onPage(number, pdf.numPages);
      const page = await waitForPdf(pdf.getPage(number), operation);
      const reader = page.streamTextContent().getReader();
      const fragments: string[] = [];
      try {
        while (true) {
          const { done, value } = await waitForPdf(reader.read(), operation);
          if (done) break;
          for (const item of value.items) {
            if (!("str" in item)) continue;
            remaining -= item.str.length + Number(item.hasEOL);
            if (remaining < 0) throw new Error("Le texte dépasse la limite de 2 millions de caractères.");
            if (item.str) fragments.push(item.str);
            if (item.hasEOL) fragments.push("\n");
          }
        }
      } finally {
        void reader.cancel().catch(() => undefined);
        reader.releaseLock();
        page.cleanup();
      }
      const text = fragments.join("").trim();
      if (text) pages.push({ number, text });
    }
    return { pages, totalPages: pdf.numPages };
  });
}
