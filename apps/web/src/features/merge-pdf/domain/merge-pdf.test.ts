import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { PdfLibMergeEngine } from "../infrastructure/PdfLibMergeEngine";
import {
  MERGE_LIMITS,
  createOutputName,
  validateSelection,
} from "./merge-pdf";

async function pdfFile(name: string, pages = 1): Promise<File> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) document.addPage();
  const bytes = await document.save();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], name, { type: "application/pdf" });
}

describe("validateSelection", () => {
  it("demande au moins deux PDF", async () => {
    const result = await validateSelection([await pdfFile("seul.pdf")]);
    expect(result.errors).toContain("Ajoutez au moins deux fichiers PDF.");
  });

  it("refuse un fichier qui n'a pas la signature PDF", async () => {
    const fake = new File(["pas un pdf"], "faux.pdf", { type: "application/pdf" });
    const result = await validateSelection([fake, await pdfFile("valide.pdf")]);
    expect(result.errors[0]).toMatch(/faux\.pdf.*PDF valide/i);
  });

  it("refuse un fichier qui imite la signature mais reste illisible", async () => {
    const broken = new File(["%PDF-document incomplet"], "casse.pdf", {
      type: "application/pdf",
    });
    const result = await validateSelection([broken, await pdfFile("valide.pdf")]);
    expect(result.errors[0]).toMatch(/chiffré, endommagé ou non pris en charge/i);
  });

  it("accepte une sélection valide et compte ses pages", async () => {
    const result = await validateSelection([
      await pdfFile("premier.pdf", 2),
      await pdfFile("second.pdf", 3),
    ]);
    expect(result).toEqual({ errors: [], pageCount: 5 });
  });

  it("expose les limites produit", () => {
    expect(MERGE_LIMITS).toEqual({
      maxFiles: 50,
      maxFileBytes: 25 * 1024 * 1024,
      maxTotalBytes: 100 * 1024 * 1024,
      maxPages: 200,
    });
  });

  it("refuse immédiatement plus de 50 fichiers", async () => {
    const file = await pdfFile("petit.pdf");
    const result = await validateSelection(Array.from({ length: 51 }, () => file));
    expect(result).toEqual({
      errors: ["La sélection dépasse la limite de 50 fichiers."],
      pageCount: 0,
    });
  });

  it("refuse les fichiers et sélections trop volumineux", async () => {
    const first = await pdfFile("gros-a.pdf");
    const second = await pdfFile("gros-b.pdf");
    Object.defineProperty(first, "size", { value: 60 * 1024 * 1024 });
    Object.defineProperty(second, "size", { value: 60 * 1024 * 1024 });

    const result = await validateSelection([first, second]);
    expect(result.errors).toContain("La sélection dépasse la limite cumulée de 100 Mo.");
    expect(result.errors).toContain("gros-a.pdf dépasse la limite de 25 Mo.");
  });

  it("refuse une sélection de plus de 200 pages", async () => {
    const result = await validateSelection([
      await pdfFile("long.pdf", 200),
      await pdfFile("suite.pdf", 1),
    ]);
    expect(result.errors).toContain("La sélection contient 201 pages ; la limite est de 200.");
  });
});

describe("PdfLibMergeEngine", () => {
  it("fusionne les documents dans l'ordre reçu", async () => {
    const first = await pdfFile("deux-pages.pdf", 2);
    const second = await pdfFile("une-page.pdf", 1);
    const output = await new PdfLibMergeEngine().merge([first, second]);
    const merged = await PDFDocument.load(await output.arrayBuffer());

    expect(merged.getPageCount()).toBe(3);
    expect(output.type).toBe("application/pdf");
  });

  it("publie sa progression", async () => {
    const progress: number[] = [];
    await new PdfLibMergeEngine().merge([
      await pdfFile("a.pdf"),
      await pdfFile("b.pdf"),
    ], {
      onProgress: ({ completedDocuments }) => progress.push(completedDocuments),
    });
    expect(progress).toEqual([1, 2]);
  });

  it("respecte une annulation avant le traitement", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      new PdfLibMergeEngine().merge([await pdfFile("a.pdf")], {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("createOutputName", () => {
  it("produit un nom sûr et explicite", () => {
    expect(createOutputName(new Date("2026-12-18T10:20:30Z"))).toBe(
      "easypdf-fusion-20261218-102030.pdf",
    );
  });
});
