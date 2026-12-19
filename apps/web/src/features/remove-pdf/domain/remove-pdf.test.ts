import { degrees, PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { extractPdfPages, inspectPdf, removePdfPages, reorderPdfPages, rotatePdfPages } from "./remove-pdf";

async function createFile(widths: readonly number[]) {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 500]);
  return new File([new Uint8Array(await document.save())], "source.pdf");
}

describe("remove-pdf", () => {
  it("refuse de réécrire un PDF 2.0 avec le moteur de rotation", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    const bytes = new Uint8Array(await document.save());
    bytes.set(new TextEncoder().encode("%PDF-2.0"));
    await expect(inspectPdf(new File([bytes], "v2.pdf"), "rotate")).rejects.toThrow("version du PDF");
    document.catalog.set(PDFName.of("Version"), PDFName.of("2.0"));
    const file = new File([new Uint8Array(await document.save())], "catalogue-v2.pdf");
    await expect(rotatePdfPages(file, [90])).rejects.toThrow("version du PDF");
  });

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

  it("applique les rotations relatives sans changer l’ordre ni les dimensions", async () => {
    const document = await PDFDocument.create();
    const first = document.addPage([100, 500]);
    first.setRotation(degrees(270));
    document.addPage([200, 500]);
    const last = document.addPage([300, 500]);
    last.setRotation(degrees(180));
    document.setTitle("Document de test");
    const field = document.getForm().createTextField("nom");
    field.setText("Camille");
    field.addToPage(first);
    const source = new File([new Uint8Array(await document.save())], "source.pdf");

    const output = await PDFDocument.load(await rotatePdfPages(source, [90, 270, 0]));
    expect(output.getPages().map((page) => page.getRotation().angle)).toEqual([0, 270, 180]);
    expect(output.getPages().map((page) => page.getSize())).toEqual([
      { width: 100, height: 500 }, { width: 200, height: 500 }, { width: 300, height: 500 },
    ]);
    expect(output.getTitle()).toBe("Document de test");
    expect(output.getForm().getTextField("nom").getText()).toBe("Camille");
  });

  it("accepte un PDF d’une seule page en rotation", async () => {
    const source = await createFile([100]);
    await expect(inspectPdf(source, "rotate")).resolves.toBe(1);
    const output = await PDFDocument.load(await rotatePdfPages(source, [180]));
    expect(output.getPage(0).getRotation().angle).toBe(180);
  });

  it.each([[], [0], [0, 0, 0], [0, -90], [0, 360], [0, 90.5], Array(2)].map((rotations) => ({ rotations })))(
    "refuse les rotations incomplètes ou invalides $rotations", async ({ rotations }) => {
      await expect(rotatePdfPages(await createFile([100, 200]), rotations)).rejects.toThrow(/rotation valide/);
    },
  );

  it("refuse de réécrire un document portant une signature numérique", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.context.register(document.context.obj({ Type: "Sig" }));
    const source = new File([new Uint8Array(await document.save())], "signe.pdf");
    await expect(rotatePdfPages(source, [90])).rejects.toThrow("signature numérique");
  });
});
