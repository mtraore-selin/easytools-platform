import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { PdfLibSplitEngine } from "../infrastructure/PdfLibSplitEngine";
import {
  SPLIT_LIMITS,
  validateSplitFile,
  validateSplitPoint,
} from "./split-pdf";

async function pdfFile(name: string, widths: readonly number[]): Promise<File> {
  const document = await PDFDocument.create();
  for (const width of widths) document.addPage([width, 800]);
  const bytes = await document.save();
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new File([buffer], name, { type: "application/pdf" });
}

describe("validateSplitFile", () => {
  it("accepte un PDF de 2 à 200 pages et retourne son nombre de pages", async () => {
    await expect(validateSplitFile(await pdfFile("valide.pdf", [400, 500, 600])))
      .resolves.toEqual({ errors: [], pageCount: 3 });
  });

  it("refuse un fichier sans signature PDF", async () => {
    const file = new File(["pas un pdf"], "faux.pdf", { type: "application/pdf" });
    const result = await validateSplitFile(file);
    expect(result.errors[0]).toMatch(/faux\.pdf.*PDF valide/i);
  });

  it("refuse un PDF illisible même s'il imite la signature", async () => {
    const file = new File(["%PDF-document incomplet"], "casse.pdf", {
      type: "application/pdf",
    });
    const result = await validateSplitFile(file);
    expect(result.errors[0]).toMatch(/chiffré, endommagé ou non pris en charge/i);
  });

  it("refuse un fichier de plus de 25 Mio sans tenter de le charger", async () => {
    const file = await pdfFile("gros.pdf", [400, 500]);
    Object.defineProperty(file, "size", { value: 25 * 1024 * 1024 + 1 });
    await expect(validateSplitFile(file)).resolves.toEqual({
      errors: ["gros.pdf dépasse la limite de 25 Mo."],
      pageCount: 0,
    });
  });

  it("refuse un PDF qui ne peut pas produire deux parties", async () => {
    const result = await validateSplitFile(await pdfFile("court.pdf", [400]));
    expect(result.errors).toContain("Le PDF doit contenir au moins 2 pages.");
  });

  it("refuse un PDF de plus de 200 pages", async () => {
    const result = await validateSplitFile(
      await pdfFile("long.pdf", Array.from({ length: 201 }, () => 400)),
    );
    expect(result.errors).toContain("Le PDF contient 201 pages ; la limite est de 200.");
  });

  it("expose les limites produit", () => {
    expect(SPLIT_LIMITS).toEqual({
      maxFileBytes: 25 * 1024 * 1024,
      maxPages: 200,
      minPages: 2,
    });
  });
});

describe("validateSplitPoint", () => {
  it("accepte une coupure 1-based strictement avant la dernière page", () => {
    expect(validateSplitPoint(2, 3)).toEqual([]);
  });

  it.each([0, 3, 4, 1.5])("refuse le point de coupure %s pour 3 pages", (point) => {
    expect(validateSplitPoint(point, 3)).toEqual([
      "Choisissez une page de coupure entière entre 1 et 2.",
    ]);
  });
});

describe("PdfLibSplitEngine", () => {
  it("coupe après N pages et conserve exactement l'ordre des pages", async () => {
    const file = await pdfFile("source.pdf", [400, 500, 600]);
    const [first, second] = await new PdfLibSplitEngine().split(file, 2);
    const firstDocument = await PDFDocument.load(await first.arrayBuffer());
    const secondDocument = await PDFDocument.load(await second.arrayBuffer());

    expect(first.type).toBe("application/pdf");
    expect(second.type).toBe("application/pdf");
    expect(firstDocument.getPages().map((page) => page.getWidth())).toEqual([400, 500]);
    expect(secondDocument.getPages().map((page) => page.getWidth())).toEqual([600]);
  });

  it("publie la progression des deux parties", async () => {
    const completedParts: number[] = [];
    await new PdfLibSplitEngine().split(await pdfFile("source.pdf", [400, 500]), 1, {
      onProgress: (progress) => completedParts.push(progress.completedParts),
    });
    expect(completedParts).toEqual([1, 2]);
  });

  it("respecte une annulation avant le traitement", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      new PdfLibSplitEngine().split(await pdfFile("source.pdf", [400, 500]), 1, {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("refuse aussi un point invalide au niveau du moteur", async () => {
    await expect(
      new PdfLibSplitEngine().split(await pdfFile("source.pdf", [400, 500]), 2),
    ).rejects.toThrow("Choisissez une page de coupure entière entre 1 et 1.");
  });
});
