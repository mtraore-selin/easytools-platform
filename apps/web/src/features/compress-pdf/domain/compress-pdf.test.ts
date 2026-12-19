import { EncryptedPDFError, PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { compressPdf } from "./compress-pdf";

async function createFile(document: PDFDocument, useObjectStreams = false): Promise<File> {
  const bytes = await document.save({ useObjectStreams, addDefaultPage: false });
  return new File([new Uint8Array(bytes)], "document.pdf", { type: "application/pdf" });
}

describe("compressPdf", () => {
  it("réduit un PDF non optimisé et préserve l’ordre, les dimensions et le formulaire", async () => {
    const document = await PDFDocument.create();
    document.setTitle("Document de test");
    const sizes = [400, 450, 480];
    for (const width of sizes) document.addPage([width, 600]).drawText(`Page ${width}`);
    const field = document.getForm().createTextField("nom");
    field.addToPage(document.getPage(0));
    field.setText("Camille");
    const file = await createFile(document);

    const result = await compressPdf(file);
    expect(result).not.toBeNull();
    const output = await PDFDocument.load(result!);
    expect(result!.byteLength).toBeLessThan(file.size);
    expect(output.getPages().map((page) => page.getWidth())).toEqual(sizes);
    expect(output.getTitle()).toBe("Document de test");
    expect(output.getForm().getTextField("nom").getText()).toBe("Camille");
  });

  it("garde l’original quand le fichier est déjà optimisé", async () => {
    const document = await PDFDocument.create();
    document.addPage().drawText("Page unique");
    await expect(compressPdf(await createFile(document, true))).resolves.toBeNull();
  });

  it("refuse les documents invalides ou illisibles", async () => {
    await expect(compressPdf(new File(["Texte"], "faux.pdf"))).rejects.toThrow("format PDF");
    await expect(compressPdf(new File(["%PDF-1.7"], "incomplet.pdf"))).rejects.toThrow("compter ses pages");
  });

  it("explique un refus de lecture dû au chiffrement", async () => {
    const load = vi.spyOn(PDFDocument, "load").mockRejectedValueOnce(new EncryptedPDFError());
    try {
      await expect(compressPdf(new File(["%PDF-1.7"], "protege.pdf"))).rejects.toThrow("Le PDF est chiffré.");
    } finally {
      load.mockRestore();
    }
  });

  it("refuse un fichier trop volumineux avant la lecture", async () => {
    const file = new File([], "trop-lourd.pdf");
    Object.defineProperty(file, "size", { value: 25 * 1024 * 1024 + 1 });
    await expect(compressPdf(file)).rejects.toThrow("25 Mo");
  });

  it("refuse une version PDF plus récente que celle produite par le moteur", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    const bytes = new Uint8Array(await (await createFile(document)).arrayBuffer());
    bytes.set(new TextEncoder().encode("%PDF-2.0"));
    await expect(compressPdf(new File([bytes], "v2.pdf"))).rejects.toThrow("version du PDF");
    document.catalog.set(PDFName.of("Version"), PDFName.of("2.0"));
    await expect(compressPdf(await createFile(document))).rejects.toThrow("version du PDF");
  });

  it("refuse un PDF vide ou de plus de 200 pages", async () => {
    const document = await PDFDocument.create();
    await expect(compressPdf(await createFile(document))).rejects.toThrow("aucune page");
    for (let index = 0; index < 349; index++) document.addPage();
    await expect(compressPdf(await createFile(document))).rejects.toThrow(
      "Ce PDF contient 349 pages. La compression accepte jusqu’à 200 pages.",
    );
  });

  it("refuse de réécrire un document portant une signature numérique", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.context.register(document.context.obj({ Type: "Sig" }));
    await expect(compressPdf(await createFile(document))).rejects.toThrow("signature numérique");
  });
});
