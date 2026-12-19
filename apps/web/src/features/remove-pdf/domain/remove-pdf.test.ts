import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { extractPdfPages, inspectPdf, removePdfPages, reorderPdfPages } from "./remove-pdf";

async function createFile(widths: readonly number[]) {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 500]);
  return new File([new Uint8Array(await document.save())], "source.pdf");
}

describe("remove-pdf", () => {
  it("compte les pages et conserve les pages restantes dans leur ordre", async () => {
    const source = await createFile([100, 200, 300, 400, 500]);
    await expect(inspectPdf(source)).resolves.toBe(5);
    const output = await PDFDocument.load(await removePdfPages(source, [4, 2, 2]));
    expect(output.getPages().map((page) => page.getWidth())).toEqual([100, 300, 500]);
  });

  it.each([[], [0], [1.5], [4], [1, 2, 3]].map((pages) => ({ pages })))("refuse les suppressions invalides $pages", async ({ pages }) => {
    await expect(removePdfPages(await createFile([100, 200, 300]), pages)).rejects.toThrow();
  });

  it("refuse les fichiers malformés et les PDF d’une seule page", async () => {
    await expect(inspectPdf(new File(["%PDF-1.7"], "faux.pdf"))).rejects.toThrow(/lire le PDF/);
    await expect(inspectPdf(await createFile([100]))).rejects.toThrow(/au moins deux pages/);
  });

  it("applique les limites avant la suppression", async () => {
    const file = new File([], "trop-lourd.pdf");
    Object.defineProperty(file, "size", { value: 25 * 1024 * 1024 + 1 });
    await expect(inspectPdf(file)).rejects.toThrow("25 Mo");
    await expect(inspectPdf(await createFile(Array(201).fill(100)))).rejects.toThrow("201 pages");
  });

  it("extrait les pages demandées une seule fois dans leur ordre d’origine", async () => {
    const source = await createFile([100, 200, 300, 400, 500]);
    const output = await PDFDocument.load(await extractPdfPages(source, [4, 1, 4, 3]));
    expect(output.getPages().map((page) => page.getWidth())).toEqual([100, 300, 400]);
  });

  it("autorise l’extraction intégrale et celle d’un PDF d’une seule page", async () => {
    const single = await createFile([100]);
    await expect(inspectPdf(single, "extract")).resolves.toBe(1);
    expect((await PDFDocument.load(await extractPdfPages(single, [1]))).getPageCount()).toBe(1);
    expect((await PDFDocument.load(await extractPdfPages(await createFile([100, 200]), [1, 2]))).getPageCount()).toBe(2);
  });

  it.each([[], [0], [1.5], [4]].map((pages) => ({ pages })))("refuse les extractions invalides $pages", async ({ pages }) => {
    await expect(extractPdfPages(await createFile([100, 200, 300]), pages)).rejects.toThrow();
  });

  it("réorganise toutes les pages dans l’ordre demandé", async () => {
    const source = await createFile([100, 200, 300, 400]);
    await expect(inspectPdf(source, "reorder")).resolves.toBe(4);
    const output = await PDFDocument.load(await reorderPdfPages(source, [4, 2, 1, 3]));
    expect(output.getPages().map((page) => page.getWidth())).toEqual([400, 200, 100, 300]);
  });

  it.each([[], [2, 1], [1, 2, 2], [1, 2, 4], [1, 2, 2.5], [1, 2, 0], Array(3)].map((pages) => ({ pages })))(
    "refuse les ordres incomplets, répétés ou hors limites $pages",
    async ({ pages }) => {
      await expect(reorderPdfPages(await createFile([100, 200, 300]), pages)).rejects.toThrow(/chaque page une seule fois/);
    },
  );

  it("réserve la réorganisation aux documents de deux pages ou plus", async () => {
    const source = await createFile([100]);
    await expect(inspectPdf(source, "reorder")).rejects.toThrow(/au moins deux pages/);
    await expect(reorderPdfPages(source, [1])).rejects.toThrow(/au moins deux pages/);
  });
});
