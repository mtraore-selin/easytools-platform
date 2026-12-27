import type { PDFDocumentProxy, TextItem } from "pdfjs-dist/types/src/display/api";
import { afterEach, expect, it, vi } from "vitest";

import { withLocalExtractionPdf, type PdfJs } from "../../pdf-shared/local-extraction-pdf";
import { extractStyledPdf } from "./extract-styled-pdf";

vi.mock("../../pdf-shared/local-extraction-pdf", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../pdf-shared/local-extraction-pdf")>(),
  withLocalExtractionPdf: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("reconstruit une ligne modifiable avec couleur, gras, indice et alignement à la tabulation", async () => {
  const viewport = { width: 100, height: 100, scale: 1, transform: [1, 0, 0, -1, 0, 100] };
  const item = (str: string, x: number, y: number, size: number, width: number): TextItem => ({
    str, transform: [size, 0, 0, size, x, y], dir: "ltr", width, height: size, fontName: "font", hasEOL: false,
  });
  const page = {
    getTextContent: async () => ({
      items: [item("Q", 10, 70, 10, 8), item("r", 18, 68, 7, 4), item("Valeur", 60, 70, 10, 35)],
      styles: { font: { ascent: .8, fontFamily: "sans-serif" } },
    }),
    getViewport: () => viewport,
    commonObjs: { has: () => true, get: () => ({ name: "ABCDEF+DejaVuSans-Bold" }) },
    render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
    cleanup: vi.fn(),
  };
  const blank = { getTextContent: async () => ({ items: [] }), cleanup: vi.fn() };
  const pdf = { numPages: 2, getPage: async (number: number) => [page, blank][number - 1] } as unknown as PDFDocumentProxy;
  const pdfjs = { Util: { transform: (_a: number[], b: number[]) => [b[0], b[1], b[2], b[3], b[4], 100 - b[5]] } } as unknown as PdfJs;
  vi.mocked(withLocalExtractionPdf).mockImplementation((_file, signal, extract) => extract(pdf, pdfjs, signal));

  const pixels = new Uint8ClampedArray(200 * 200 * 4).fill(255);
  for (let y = 46; y < 59; y++) {
    for (let x = 20; x < 191; x += 2) pixels.set([12, 118, 110, 255], (y * 200 + x) * 4);
  }
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    getImageData: () => ({ width: 200, height: 200, data: pixels }),
  } as unknown as CanvasRenderingContext2D);

  const file = new File(["%PDF-"], "notes.pdf");
  const progress = vi.fn();
  const result = await extractStyledPdf(file, new AbortController().signal, progress);
  expect(result.totalPages).toBe(2);
  expect(result.pages).toHaveLength(1);
  expect(result.pages[0].lines).toMatchObject([{
    x: 10, tabs: [60],
    runs: [
      { text: "Q", font: "Arial", color: "0C766E", bold: true, size: 10 },
      { text: "r", script: "subscript" },
      { text: "\t" },
      { text: "Valeur" },
    ],
  }]);
  expect(progress.mock.calls).toEqual([[1, 2], [2, 2]]);
  expect(page.cleanup).toHaveBeenCalledOnce();
  expect(blank.cleanup).toHaveBeenCalledOnce();
});

it("exporte des colonnes tracées séparément sans rendre la page et indique sa position dans le PDF", async () => {
  const { convertPdfToExcel } = await import("../../pdf-to-excel/convert-pdf-to-excel");
  const viewport = { width: 400, height: 600, scale: 1, transform: [1, 0, 0, 1, 0, 0] };
  const cell = (str: string, x: number, y: number, width: number) => ({
    str, transform: [12, 0, 0, 12, x, y], fontName: "font", width,
  });
  const page = {
    getTextContent: async () => ({
      items: [
        cell("Montant", 220, 100, 80), cell("1250,25", 255, 120, 45),
        cell("15,5", 276, 140, 24), cell("Rubrique", 35, 100, 54),
        cell("Poires", 35, 120, 36), cell("Confiture", 35, 140, 52),
      ],
      styles: {},
    }),
    getViewport: () => viewport,
    render: vi.fn(),
    cleanup: vi.fn(),
  };
  const blank = { getTextContent: async () => ({ items: [] }), cleanup: vi.fn() };
  const pdf = { numPages: 2, getPage: async (number: number) => number === 1 ? blank : page } as unknown as PDFDocumentProxy;
  const pdfjs = { Util: { transform: (_a: number[], b: number[]) => b } } as unknown as PdfJs;
  vi.mocked(withLocalExtractionPdf).mockImplementation((_file, signal, extract) => extract(pdf, pdfjs, signal));
  const result = await convertPdfToExcel(new File(["%PDF-"], "notes.pdf"), new AbortController().signal, vi.fn());

  expect(result.tables).toEqual([{
    name: "Page 2 - Tableau 1", rows: [["Rubrique", "Montant"], ["Poires", "1250,25"], ["Confiture", "15,5"]],
  }]);
  expect(result.pagesWithText).toBe(1);
  expect(result.blob?.size).toBeGreaterThan(0);
  expect(page.render).not.toHaveBeenCalled();
  expect(page.cleanup).toHaveBeenCalledOnce();
});
