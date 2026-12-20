import type { PDFDocumentProxy, TextContent } from "pdfjs-dist/types/src/display/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { withLocalExtractionPdf, type PdfJs } from "../../pdf-shared/local-extraction-pdf";
import { extractPdfText } from "./extract-pdf-text";

vi.mock("../../pdf-shared/local-extraction-pdf", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../pdf-shared/local-extraction-pdf")>(),
  withLocalExtractionPdf: vi.fn(),
}));

const file = new File(["%PDF-"], "notes.pdf");
const open = vi.mocked(withLocalExtractionPdf);

function item(str: string, hasEOL = false): TextContent["items"][number] {
  return { str, hasEOL, dir: "ltr", transform: [], width: 0, height: 0, fontName: "Helvetica" };
}

function makePage(items: TextContent["items"]) {
  return {
    cleanup: vi.fn(),
    streamTextContent: () => new ReadableStream<Pick<TextContent, "items">>({
      start(controller) {
        controller.enqueue({ items });
        controller.close();
      },
    }),
  };
}

function usePages(pages: ReturnType<typeof makePage>[]) {
  const pdf = { numPages: pages.length, getPage: async (number: number) => pages[number - 1] } as unknown as PDFDocumentProxy;
  open.mockImplementation((_file, signal, extract) => extract(pdf, {} as PdfJs, signal));
}

describe("extractPdfText", () => {
  beforeEach(() => vi.resetAllMocks());

  it("conserve les espaces et les lignes, puis regroupe les pages contenant du texte", async () => {
    const first = makePage([item("Révision "), item("PDF", true), { type: "beginMarkedContentProps", id: "p1" }, item("Suite")]);
    const empty = makePage([item("", true)]);
    const last = makePage([item("Fin")]);
    usePages([first, empty, last]);
    const progress = vi.fn();
    await expect(extractPdfText(file, new AbortController().signal, progress)).resolves.toEqual({
      text: "Révision PDF\nSuite\n\nFin", pagesWithText: 2, totalPages: 3,
    });
    expect(progress.mock.calls).toEqual([[1, 3], [2, 3], [3, 3]]);
    for (const page of [first, empty, last]) expect(page.cleanup).toHaveBeenCalledOnce();
  });

  it("signale un dépassement de la limite et libère la page", async () => {
    const page = makePage([item("x".repeat(2_000_001))]);
    usePages([page]);
    await expect(extractPdfText(file, new AbortController().signal, vi.fn())).rejects.toThrow("2 millions de caractères");
    expect(page.cleanup).toHaveBeenCalledOnce();
  });
});
